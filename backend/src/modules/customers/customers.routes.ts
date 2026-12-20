import { Router } from "express";
import { z } from "zod";
import { authenticate, authorizeRoles } from "../../middlewares/auth";
import { validateBody, validateQuery } from "../../middlewares/validate";
import { prisma } from "../../config/db";
import { sendSuccess } from "../../utils/response";
import { paginationQuerySchema, buildPaginationMeta } from "../../utils/pagination";
import { serializeBigIntAndDecimal } from "../../utils/serializer";
import { badRequest, forbidden, conflict } from "../../utils/errors";

export function createCustomersRouter() {
  const router = Router();
  router.use(authenticate, authorizeRoles("CUSTOMER"));

  router.get("/me", async (req, res, next) => {
    try {
      const profile = await prisma.user.findUnique({
        where: { id: req.auth!.id },
        select: {
          id: true, nama: true, email: true, noWa: true, isVerified: true,
          statusAkun: true, cooldownUntil: true, jumlahOrderSelesai: true,
          jumlahLaporanValid: true, createdAt: true
        }
      });
      sendSuccess(res, 200, "Profil pelanggan", serializeBigIntAndDecimal(profile));
    } catch (error) { next(error); }
  });

  router.patch("/me", validateBody(z.object({
    nama: z.string().trim().min(2).max(100).optional(),
    email: z.string().trim().email().toLowerCase().optional()
  }).refine((value) => value.nama || value.email, { message: "Nama atau email wajib diisi" }).strict()),
  async (req, res, next) => {
    try {
      if (req.body.email) {
        const duplicate = await prisma.user.findFirst({
          where: { email: req.body.email, id: { not: req.auth!.id }, deletedAt: null },
          select: { id: true }
        });
        if (duplicate) throw conflict("Email sudah digunakan");
      }
      const profile = await prisma.user.update({
        where: { id: req.auth!.id },
        data: req.body,
        select: { id: true, nama: true, email: true, noWa: true, isVerified: true, statusAkun: true }
      });
      sendSuccess(res, 200, "Profil diperbarui", serializeBigIntAndDecimal(profile));
    } catch (error) { next(error); }
  });

  const listSchema = paginationQuerySchema.strict();
  router.post("/complaints", validateBody(z.object({
    order_id: z.coerce.number().int().positive(),
    kategori: z.enum(["REFUND_BELUM_DITERIMA", "BAYAR_TIDAK_DIAKUI", "PESANAN_TIDAK_SESUAI", "LAINNYA"]),
    pesan: z.string().trim().min(5)
  }).strict()), async (req, res, next) => {
    try {
      const order = await prisma.order.findFirst({
        where: { id: BigInt(req.body.order_id), userId: req.auth!.id },
        select: { id: true, finalizedAt: true, createdAt: true }
      });
      if (!order) throw forbidden("Pesanan bukan milik Anda");
      const base = order.finalizedAt ?? order.createdAt;
      if (Date.now() - base.getTime() > 7 * 24 * 60 * 60_000) {
        throw badRequest("Keluhan hanya berlaku maksimal 7 hari");
      }
      const complaint = await prisma.orderComplaint.create({
        data: {
          orderId: order.id, userId: req.auth!.id,
          kategori: req.body.kategori, pesan: req.body.pesan
        }
      });
      sendSuccess(res, 201, "Keluhan dibuat", serializeBigIntAndDecimal(complaint));
    } catch (error) { next(error); }
  });
  router.get("/complaints", validateQuery(listSchema), async (req, res, next) => {
    try {
      const page = Number(req.query.page);
      const limit = Number(req.query.limit);
      const [rows, total] = await Promise.all([
        prisma.orderComplaint.findMany({
          where: { userId: req.auth!.id, deletedAt: null },
          skip: (page - 1) * limit, take: limit, orderBy: { createdAt: "desc" }
        }),
        prisma.orderComplaint.count({ where: { userId: req.auth!.id, deletedAt: null } })
      ]);
      sendSuccess(res, 200, "Keluhan pelanggan", serializeBigIntAndDecimal(rows),
        buildPaginationMeta(page, limit, total));
    } catch (error) { next(error); }
  });

  router.post("/appeals", validateBody(z.object({ pesan: z.string().trim().min(5) }).strict()),
    async (req, res, next) => {
      try {
        const user = await prisma.user.findUnique({ where: { id: req.auth!.id }, select: { statusAkun: true } });
        if (!user || user.statusAkun !== "DIBLOKIR") throw forbidden("Banding hanya untuk akun DIBLOKIR");
        const dueAt = new Date(Date.now() + 3 * 24 * 60 * 60_000);
        const appeal = await prisma.appeal.create({
          data: { userId: req.auth!.id, pesan: req.body.pesan, dueAt }
        });
        sendSuccess(res, 201, "Banding diajukan", serializeBigIntAndDecimal(appeal));
      } catch (error) { next(error); }
    });
  router.get("/appeals", validateQuery(listSchema), async (req, res, next) => {
    try {
      const page = Number(req.query.page);
      const limit = Number(req.query.limit);
      const [rows, total] = await Promise.all([
        prisma.appeal.findMany({
          where: { userId: req.auth!.id, deletedAt: null },
          skip: (page - 1) * limit, take: limit, orderBy: { createdAt: "desc" }
        }),
        prisma.appeal.count({ where: { userId: req.auth!.id, deletedAt: null } })
      ]);
      sendSuccess(res, 200, "Banding pelanggan", serializeBigIntAndDecimal(rows),
        buildPaginationMeta(page, limit, total));
    } catch (error) { next(error); }
  });

  return router;
}
