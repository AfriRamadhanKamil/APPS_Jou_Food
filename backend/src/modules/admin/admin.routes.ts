import { Router } from "express";
import { z } from "zod";
import { authenticate, authorizeRoles } from "../../middlewares/auth";
import { validateBody, validateQuery } from "../../middlewares/validate";
import { paginationQuerySchema, buildPaginationMeta } from "../../utils/pagination";
import { prisma } from "../../config/db";
import { sendSuccess } from "../../utils/response";
import { serializeBigIntAndDecimal } from "../../utils/serializer";
import { badRequest, forbidden } from "../../utils/errors";
import { validateFraudReportTransaction, decideAppealTransaction } from "../../repositories/moderation.repository";

export function createAdminRouter() {
  const router = Router();
  router.use(authenticate, authorizeRoles("ADMIN", "SUPER_ADMIN"));

  router.get("/dashboard", async (_req, res, next) => {
    try {
      const [merchantsActive, merchantsWaiting, customersVerified, fraudWaiting, appealsWaiting, complaintsNew, refundLate] =
        await Promise.all([
          prisma.merchant.count({ where: { statusToko: "AKTIF", deletedAt: null } }),
          prisma.merchant.count({ where: { statusToko: "MENUNGGU_VERIFIKASI", deletedAt: null } }),
          prisma.user.count({ where: { isVerified: true, deletedAt: null } }),
          prisma.fraudReport.count({ where: { statusValidasi: "MENUNGGU", deletedAt: null } }),
          prisma.appeal.count({ where: { status: "MENUNGGU", deletedAt: null } }),
          prisma.orderComplaint.count({ where: { status: "BARU", deletedAt: null } }),
          prisma.order.count({ where: { refundStatus: "MENUNGGU_REFUND", refundDeadlineAt: { lte: new Date() } } })
        ]);
      sendSuccess(res, 200, "Dashboard admin", {
        toko_aktif: merchantsActive,
        toko_menunggu_verifikasi: merchantsWaiting,
        pelanggan_terverifikasi: customersVerified,
        fraud_menunggu: fraudWaiting,
        banding_menunggu: appealsWaiting,
        keluhan_baru: complaintsNew,
        refund_terlambat_24h: refundLate
      });
    } catch (error) { next(error); }
  });

  router.get("/merchants", validateQuery(paginationQuerySchema.extend({
    status_toko: z.enum(["MENUNGGU_VERIFIKASI", "AKTIF", "DITOLAK", "DITANGGUHKAN"]).optional(),
    search: z.string().optional()
  }).strict()), async (req, res, next) => {
    try {
      const page = Number(req.query.page);
      const limit = Number(req.query.limit);
      const where: any = {
        deletedAt: null,
        ...(req.query.status_toko ? { statusToko: req.query.status_toko } : {}),
        ...(req.query.search ? { namaToko: { contains: String(req.query.search) } } : {})
      };
      const [rows, total] = await Promise.all([
        prisma.merchant.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: "desc" } }),
        prisma.merchant.count({ where })
      ]);
      sendSuccess(res, 200, "Daftar toko", serializeBigIntAndDecimal(rows),
        buildPaginationMeta(page, limit, total));
    } catch (error) { next(error); }
  });

  router.patch("/merchants/:id/status", validateBody(z.object({
    status_toko: z.enum(["AKTIF", "DITOLAK", "DITANGGUHKAN"]),
    alasan_status_toko: z.string().max(255).optional(),
    qris_mode: z.enum(["DINAMIS_KONVERSI", "STATIS_MANUAL"]).optional()
  }).strict()), async (req, res, next) => {
    try {
      if (["DITOLAK", "DITANGGUHKAN"].includes(req.body.status_toko) && !req.body.alasan_status_toko) {
        throw badRequest("Alasan status wajib diisi");
      }
      const before = await prisma.merchant.findUnique({ where: { id: BigInt(String(req.params.id)) } });
      if (!before) throw forbidden("Toko tidak ditemukan");
      await prisma.$transaction(async (tx) => {
        await tx.merchant.update({
          where: { id: before.id },
          data: {
            statusToko: req.body.status_toko,
            alasanStatusToko: req.body.alasan_status_toko,
            ...(req.body.qris_mode ? { qrisMode: req.body.qris_mode } : {})
          }
        });
        await tx.auditLog.create({
          data: {
            adminId: req.auth!.id,
            aksi: "UPDATE_MERCHANT_STATUS",
            targetTipe: "merchant",
            targetId: before.id,
            dataSebelum: { statusToko: before.statusToko },
            dataSesudah: { statusToko: req.body.status_toko }
          }
        });
      });
      sendSuccess(res, 200, "Status toko diperbarui", {});
    } catch (error) { next(error); }
  });

  router.get("/customers", validateQuery(paginationQuerySchema.extend({
    status_akun: z.enum(["AKTIF", "COOLDOWN", "DIBLOKIR", "DITANGGUHKAN"]).optional(),
    search: z.string().optional()
  }).strict()), async (req, res, next) => {
    try {
      const page = Number(req.query.page);
      const limit = Number(req.query.limit);
      const where: any = {
        deletedAt: null,
        ...(req.query.status_akun ? { statusAkun: req.query.status_akun } : {}),
        ...(req.query.search ? { OR: [
          { nama: { contains: String(req.query.search) } },
          { email: { contains: String(req.query.search) } },
          { noWa: { contains: String(req.query.search) } }
        ] } : {})
      };
      const [rows, total] = await Promise.all([
        prisma.user.findMany({
          where,
          skip: (page - 1) * limit,
          take: limit,
          select: {
            id: true, nama: true, email: true, noWa: true, isVerified: true,
            statusAkun: true, jumlahOrderSelesai: true, jumlahLaporanValid: true, createdAt: true
          }
        }),
        prisma.user.count({ where })
      ]);
      sendSuccess(res, 200, "Daftar pelanggan", serializeBigIntAndDecimal(rows),
        buildPaginationMeta(page, limit, total));
    } catch (error) { next(error); }
  });

  router.patch("/fraud-reports/:id", validateBody(z.object({
    status_validasi: z.enum(["VALID", "DITOLAK"]),
    validation_note: z.string().max(255).optional()
  }).strict()), async (req, res, next) => {
    try {
      await validateFraudReportTransaction(
        BigInt(String(req.params.id)), req.auth!.id,
        req.body.status_validasi, req.body.validation_note
      );
      sendSuccess(res, 200, "Laporan fraud diputuskan", {});
    } catch (error) { next(error); }
  });

  router.get("/fraud-reports", validateQuery(paginationQuerySchema.extend({
    status_validasi: z.enum(["MENUNGGU", "VALID", "DITOLAK"]).optional()
  }).strict()), async (req, res, next) => {
    try {
      const page = Number(req.query.page);
      const limit = Number(req.query.limit);
      const where: any = {
        deletedAt: null,
        ...(req.query.status_validasi ? { statusValidasi: req.query.status_validasi } : {})
      };
      const [rows, total] = await Promise.all([
        prisma.fraudReport.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: "desc" } }),
        prisma.fraudReport.count({ where })
      ]);
      sendSuccess(res, 200, "Laporan fraud", serializeBigIntAndDecimal(rows),
        buildPaginationMeta(page, limit, total));
    } catch (error) { next(error); }
  });

  router.patch("/appeals/:id", validateBody(z.object({
    status: z.enum(["DITERIMA", "DITOLAK"]),
    decision_note: z.string().optional()
  }).strict()), async (req, res, next) => {
    try {
      await decideAppealTransaction(BigInt(String(req.params.id)), req.auth!.id, req.body.status, req.body.decision_note ?? "");
      sendSuccess(res, 200, "Banding diputuskan", {});
    } catch (error) { next(error); }
  });

  router.patch("/settings", authenticate, authorizeRoles("SUPER_ADMIN"),
    validateBody(z.object({
      kunci: z.string().min(1).max(80),
      nilai: z.string().min(1).max(255)
    }).strict()), async (req, res, next) => {
      try {
        const before = await prisma.systemSetting.findUnique({ where: { kunci: req.body.kunci } });
        if (!before) throw badRequest("Setting tidak ditemukan");
        await prisma.$transaction(async (tx) => {
          await tx.systemSetting.update({
            where: { kunci: req.body.kunci },
            data: { nilai: req.body.nilai, updatedByAdminId: req.auth!.id }
          });
          await tx.auditLog.create({
            data: {
              adminId: req.auth!.id,
              aksi: "UPDATE_SYSTEM_SETTING",
              targetTipe: "system_setting",
              targetId: before.id,
              dataSebelum: { nilai: before.nilai },
              dataSesudah: { nilai: req.body.nilai }
            }
          });
        });
        sendSuccess(res, 200, "Setting diperbarui", {});
      } catch (error) { next(error); }
    });

  router.get("/settings", async (_req, res, next) => {
    try {
      const rows = await prisma.systemSetting.findMany({ orderBy: { kunci: "asc" } });
      sendSuccess(res, 200, "Pengaturan sistem", serializeBigIntAndDecimal(rows));
    } catch (error) { next(error); }
  });

  router.get("/audit-logs", validateQuery(paginationQuerySchema.strict()), async (req, res, next) => {
    try {
      const page = Number(req.query.page);
      const limit = Number(req.query.limit);
      const [rows, total] = await Promise.all([
        prisma.auditLog.findMany({ skip: (page - 1) * limit, take: limit, orderBy: { createdAt: "desc" } }),
        prisma.auditLog.count()
      ]);
      sendSuccess(res, 200, "Audit log", serializeBigIntAndDecimal(rows),
        buildPaginationMeta(page, limit, total));
    } catch (error) { next(error); }
  });

  return router;
}
