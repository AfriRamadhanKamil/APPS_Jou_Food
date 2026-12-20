import { Router } from "express";
import { z } from "zod";
import { authenticate, authorizeRoles, requireVerifiedAccount, requireActiveMerchant } from "../../middlewares/auth";
import { validateBody, validateQuery } from "../../middlewares/validate";
import { prisma } from "../../config/db";
import { sendSuccess } from "../../utils/response";
import { paginationQuerySchema, buildPaginationMeta } from "../../utils/pagination";
import { serializeBigIntAndDecimal } from "../../utils/serializer";
import { badRequest, forbidden, conflict } from "../../utils/errors";
import { replaceShippingRanges } from "../../repositories/merchantQuery.repository";
import { acceptOrderTransaction, emergencyCancelProcessingOrderTransaction, completeOrFailOrderTransaction, confirmRefundTransaction } from "../../repositories/orderTransition.repository";
import { createFraudReportTransaction } from "../../repositories/moderation.repository";
import { uploadMemory } from "../../middlewares/upload";
import { StorageService } from "../../services/storage.service";
import { decodeQrFromImageBuffer, validateStaticQris } from "../../services/qris.service";

export function createMerchantRouter() {
  const router = Router();
  const storage = new StorageService();
  router.use(authenticate, authorizeRoles("MERCHANT"), requireVerifiedAccount);

  router.get("/me", async (req, res, next) => {
    try {
      const row = await prisma.merchant.findUnique({
        where: { id: req.auth!.id },
        select: {
          id: true, namaToko: true, alamat: true, lat: true, lng: true, noWa: true,
          email: true, isVerified: true, statusToko: true, alasanStatusToko: true,
          isOpenManual: true, autoScheduleEnabled: true, jamBuka: true, jamTutup: true,
          maxRadiusKm: true, ongkirMode: true, tarifKelipatan: true,
          qrisIsValid: true, qrisMode: true, qrisImageUrl: true, createdAt: true
        }
      });
      sendSuccess(res, 200, "Profil toko", serializeBigIntAndDecimal(row));
    } catch (error) { next(error); }
  });

  router.patch("/me", validateBody(z.object({
    nama_toko: z.string().min(2).max(120).optional(),
    alamat: z.string().min(5).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional()
  }).strict()), async (req, res, next) => {
    try {
      const data = {
        ...(req.body.nama_toko ? { namaToko: req.body.nama_toko } : {}),
        ...(req.body.alamat ? { alamat: req.body.alamat } : {}),
        ...(req.body.lat !== undefined ? { lat: req.body.lat } : {}),
        ...(req.body.lng !== undefined ? { lng: req.body.lng } : {})
      };
      const row = await prisma.merchant.update({ where: { id: req.auth!.id }, data });
      sendSuccess(res, 200, "Profil toko diperbarui", serializeBigIntAndDecimal(row));
    } catch (error) { next(error); }
  });

  router.patch("/me/availability", validateBody(z.object({
    is_open_manual: z.boolean(),
    auto_schedule_enabled: z.boolean().optional(),
    jam_buka: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
    jam_tutup: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional()
  }).strict()), async (req, res, next) => {
    try {
      const row = await prisma.merchant.update({
        where: { id: req.auth!.id },
        data: {
          isOpenManual: req.body.is_open_manual,
          autoScheduleEnabled: req.body.auto_schedule_enabled,
          jamBuka: req.body.jam_buka,
          jamTutup: req.body.jam_tutup
        }
      });
      sendSuccess(res, 200, "Jam operasional diperbarui", serializeBigIntAndDecimal(row));
    } catch (error) { next(error); }
  });

  router.put("/me/qris", uploadMemory.single("file"), async (req, res, next) => {
    try {
      if (!req.file) throw badRequest("File QRIS wajib diunggah");
      const raw = await decodeQrFromImageBuffer(req.file.buffer);
      validateStaticQris(raw);
      const stored = await storage.processAndSave(req.file.buffer, "qris");
      await prisma.merchant.update({
        where: { id: req.auth!.id },
        data: {
          qrisImageUrl: stored.url,
          qrisRawString: raw,
          qrisIsValid: true
        }
      });
      sendSuccess(res, 200, "QRIS statis berhasil divalidasi", { url: stored.url });
    } catch (error) { next(error); }
  });

  router.delete("/me/qris", async (req, res, next) => {
    try {
      await prisma.merchant.update({
        where: { id: req.auth!.id },
        data: { qrisImageUrl: null, qrisRawString: null, qrisIsValid: false }
      });
      sendSuccess(res, 200, "QRIS dihapus", {});
    } catch (error) { next(error); }
  });

  router.put("/me/shipping-rates", validateBody(z.object({
    max_radius_km: z.number().int().min(10).max(15),
    ongkir_mode: z.enum(["GRATIS_ONGKIR", "RENTANG_JARAK", "KELIPATAN_5KM"]),
    tarif_kelipatan: z.number().int().min(0).default(0),
    ranges: z.array(z.object({
      min_km: z.number().min(0),
      max_km: z.number().min(0),
      tarif_ongkir: z.number().int().min(0)
    }).strict()).default([])
  }).strict()), async (req, res, next) => {
    try {
      await prisma.merchant.update({
        where: { id: req.auth!.id },
        data: {
          maxRadiusKm: req.body.max_radius_km,
          ongkirMode: req.body.ongkir_mode,
          tarifKelipatan: BigInt(req.body.tarif_kelipatan)
        }
      });
      if (req.body.ongkir_mode === "RENTANG_JARAK") {
        await replaceShippingRanges(req.auth!.id, req.body.ranges.map((range: any) => ({
          minKm: range.min_km,
          maxKm: range.max_km,
          tarifOngkir: BigInt(range.tarif_ongkir)
        })));
      }
      sendSuccess(res, 200, "Pengaturan ongkir diperbarui", {});
    } catch (error) { next(error); }
  });

  const menuSchema = z.object({
    nama: z.string().trim().min(2).max(120),
    category_id: z.coerce.number().int().positive(),
    harga: z.coerce.number().int().min(0),
    deskripsi: z.string().optional(),
    foto_url: z.string().max(255).optional(),
    is_stok_unlimited: z.boolean(),
    stok_awal: z.coerce.number().int().min(0).default(0),
    stok_harian: z.coerce.number().int().min(0).default(0),
    is_active: z.boolean().default(true),
    toppings: z.array(z.object({
      nama_topping: z.string().min(1).max(80),
      harga_tambahan: z.number().int().min(0)
    }).strict()).default([])
  }).strict();

  router.get("/me/menus", validateQuery(paginationQuerySchema.extend({
    category_id: z.coerce.number().int().positive().optional(),
    is_active: z.enum(["true", "false"]).optional(),
    search: z.string().optional()
  }).strict()), async (req, res, next) => {
    try {
      const page = Number(req.query.page);
      const limit = Number(req.query.limit);
      const where: any = {
        merchantId: req.auth!.id,
        deletedAt: null,
        ...(req.query.category_id ? { categoryId: BigInt(String(req.query.category_id)) } : {}),
        ...(req.query.is_active ? { isActive: req.query.is_active === "true" } : {}),
        ...(req.query.search ? { nama: { contains: String(req.query.search) } } : {})
      };
      const [rows, total] = await Promise.all([
        prisma.menu.findMany({
          where,
          skip: (page - 1) * limit,
          take: limit,
          include: { category: true, toppings: { where: { deletedAt: null } } }
        }),
        prisma.menu.count({ where })
      ]);
      sendSuccess(res, 200, "Daftar menu toko", serializeBigIntAndDecimal(rows),
        buildPaginationMeta(page, limit, total));
    } catch (error) { next(error); }
  });

  router.post("/me/menus", validateBody(menuSchema), async (req, res, next) => {
    try {
      const menu = await prisma.$transaction(async (tx) => {
        const created = await tx.menu.create({
          data: {
            merchantId: req.auth!.id,
            categoryId: BigInt(req.body.category_id),
            nama: req.body.nama,
            harga: BigInt(req.body.harga),
            deskripsi: req.body.deskripsi,
            fotoUrl: req.body.foto_url,
            isStokUnlimited: req.body.is_stok_unlimited,
            stokAwal: req.body.stok_awal,
            stokHarian: req.body.stok_harian,
            isActive: req.body.is_active
          }
        });
        if (req.body.toppings.length) {
          await tx.menuTopping.createMany({
            data: req.body.toppings.map((topping: any) => ({
              menuId: created.id,
              namaTopping: topping.nama_topping,
              hargaTambahan: BigInt(topping.harga_tambahan)
            }))
          });
        }
        return created;
      });
      sendSuccess(res, 201, "Menu dibuat", serializeBigIntAndDecimal(menu));
    } catch (error) { next(error); }
  });

  router.patch("/me/menus/:id/stock", validateBody(z.object({
    stok_harian: z.number().int().min(0).optional(),
    stok_awal: z.number().int().min(0).optional(),
    is_stok_unlimited: z.boolean().optional(),
    is_active: z.boolean().optional()
  }).strict()), async (req, res, next) => {
    try {
      const menu = await prisma.menu.findFirst({
        where: { id: BigInt(String(req.params.id)), merchantId: req.auth!.id, deletedAt: null }
      });
      if (!menu) throw forbidden("Menu tidak ditemukan atau bukan milik toko");
      const updated = await prisma.menu.update({
        where: { id: menu.id },
        data: {
          ...(req.body.stok_harian !== undefined ? { stokHarian: req.body.stok_harian } : {}),
          ...(req.body.stok_awal !== undefined ? { stokAwal: req.body.stok_awal } : {}),
          ...(req.body.is_stok_unlimited !== undefined ? { isStokUnlimited: req.body.is_stok_unlimited } : {}),
          ...(req.body.is_active !== undefined ? { isActive: req.body.is_active } : {})
        }
      });
      sendSuccess(res, 200, "Stok diperbarui", serializeBigIntAndDecimal(updated));
    } catch (error) { next(error); }
  });

  router.delete("/me/menus/:id", async (req, res, next) => {
    try {
      const menu = await prisma.menu.findFirst({
        where: { id: BigInt(String(req.params.id)), merchantId: req.auth!.id, deletedAt: null }
      });
      if (!menu) throw forbidden("Menu tidak ditemukan atau bukan milik toko");
      await prisma.menu.update({ where: { id: menu.id }, data: { deletedAt: new Date() } });
      sendSuccess(res, 200, "Menu dihapus", {});
    } catch (error) { next(error); }
  });

  router.use(requireActiveMerchant);
  router.get("/me/orders", validateQuery(paginationQuerySchema.strict()), async (req, res, next) => {
    try {
      const page = Number(req.query.page);
      const limit = Number(req.query.limit);
      const [rows, total] = await Promise.all([
        prisma.order.findMany({
          where: { merchantId: req.auth!.id, deletedAt: null },
          skip: (page - 1) * limit, take: limit, orderBy: { createdAt: "desc" },
          include: { items: { include: { toppings: true } }, user: { select: { jumlahOrderSelesai: true, jumlahLaporanValid: true, noWa: true } } }
        }),
        prisma.order.count({ where: { merchantId: req.auth!.id, deletedAt: null } })
      ]);
      sendSuccess(res, 200, "Pesanan toko", serializeBigIntAndDecimal(rows),
        buildPaginationMeta(page, limit, total));
    } catch (error) { next(error); }
  });

  router.post("/me/orders/:id/accept", validateBody(z.object({ estimasi_menit: z.number().int().min(1).max(240) }).strict()),
    async (req, res, next) => {
      try {
        await acceptOrderTransaction(BigInt(String(req.params.id)), req.auth!.id, req.body.estimasi_menit);
        sendSuccess(res, 200, "Pesanan diproses", {});
      } catch (error) { next(error); }
    });

  router.post("/me/orders/:id/emergency-cancel", validateBody(z.object({ alasan: z.string().min(5).max(255) }).strict()),
    async (req, res, next) => {
      try {
        await emergencyCancelProcessingOrderTransaction(BigInt(String(req.params.id)), req.auth!.id);
        sendSuccess(res, 200, "Pesanan dibatalkan darurat", {});
      } catch (error) { next(error); }
    });

  router.post("/me/orders/:id/complete", async (req, res, next) => {
    try {
      await completeOrFailOrderTransaction(BigInt(String(req.params.id)), "SELESAI");
      sendSuccess(res, 200, "Pesanan selesai", {});
    } catch (error) { next(error); }
  });

  router.post("/me/orders/:id/refund-confirm", validateBody(z.object({
    refund_proof_url: z.string().max(255).optional()
  }).strict()), async (req, res, next) => {
    try {
      await confirmRefundTransaction(BigInt(String(req.params.id)), req.body.refund_proof_url ?? "");
      sendSuccess(res, 200, "Refund dikonfirmasi", {});
    } catch (error) { next(error); }
  });

  router.post("/fraud-reports", authenticate, authorizeRoles("MERCHANT"),
    validateBody(z.object({
      order_id: z.coerce.number().int().positive(),
      alasan: z.enum(["GAGAL_AMBIL", "TIDAK_ADA_DI_LOKASI", "KLAIM_BAYAR_PALSU", "ORDER_FIKTIF"]),
      catatan: z.string().min(5)
    }).strict()), async (req, res, next) => {
      try {
        await createFraudReportTransaction(BigInt(req.body.order_id), req.auth!.id, req.body.alasan, req.body.catatan);
        sendSuccess(res, 201, "Laporan fraud dibuat", {});
      } catch (error) { next(error); }
    });

  return router;
}
