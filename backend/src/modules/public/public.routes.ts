import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/db";
import { validateQuery } from "../../middlewares/validate";
import { paginationQuerySchema, buildPaginationMeta } from "../../utils/pagination";
import { sendSuccess } from "../../utils/response";
import { notFound } from "../../utils/errors";
import { isMerchantOpenNow } from "../../utils/storeSchedule";
import { serializeBigIntAndDecimal } from "../../utils/serializer";

export function createPublicRouter() {
  const router = Router();

  router.get("/categories", async (_req, res, next) => {
    try {
      const rows = await prisma.category.findMany({
        where: { isActive: true, deletedAt: null },
        orderBy: [{ urutan: "asc" }, { nama: "asc" }],
        select: { id: true, nama: true, slug: true, urutan: true }
      });
      sendSuccess(res, 200, "Kategori berhasil diambil", serializeBigIntAndDecimal(rows));
    } catch (error) { next(error); }
  });

  const menuQuery = paginationQuerySchema.extend({
    lat: z.coerce.number().optional(),
    lng: z.coerce.number().optional(),
    search: z.string().trim().optional(),
    category_id: z.coerce.number().int().positive().optional(),
    sort_by: z.enum(["distance", "price"]).optional(),
    order: z.enum(["asc", "desc"]).default("asc")
  }).strict();

  router.get("/menus", validateQuery(menuQuery), async (req, res, next) => {
    try {
      const page = Number(req.query.page);
      const limit = Number(req.query.limit);
      const lat = req.query.lat === undefined ? undefined : Number(req.query.lat);
      const lng = req.query.lng === undefined ? undefined : Number(req.query.lng);
      const search = typeof req.query.search === "string" ? req.query.search : undefined;
      const categoryId = req.query.category_id === undefined ? undefined : BigInt(String(req.query.category_id));
      const where = {
        isActive: true,
        deletedAt: null,
        ...(categoryId ? { categoryId } : {}),
        ...(search ? { nama: { contains: search } } : {}),
        merchant: { statusToko: "AKTIF" as const, deletedAt: null }
      };
      const [rows, total] = await Promise.all([
        prisma.menu.findMany({
          where,
          skip: (page - 1) * limit,
          take: limit,
          select: {
            id: true, nama: true, harga: true, fotoUrl: true, stokHarian: true,
            isStokUnlimited: true, category: { select: { id: true, nama: true } },
            merchant: { select: {
              id: true, namaToko: true, lat: true, lng: true, maxRadiusKm: true,
              statusToko: true, isOpenManual: true, autoScheduleEnabled: true,
              jamBuka: true, jamTutup: true
            } }
          }
        }),
        prisma.menu.count({ where })
      ]);
      const data = rows.map((row) => {
        let jarakKm: number | null = null;
        if (lat !== undefined && lng !== undefined) {
          const rad = Math.PI / 180;
          const dLat = (Number(row.merchant.lat) - lat) * rad;
          const dLng = (Number(row.merchant.lng) - lng) * rad;
          const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat * rad) * Math.cos(Number(row.merchant.lat) * rad) *
            Math.sin(dLng / 2) ** 2;
          jarakKm = Math.ceil(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
        }
        const serialized = serializeBigIntAndDecimal(row) as Record<string, unknown>;
        return {
          ...serialized,
          jarak_km: jarakKm,
          is_habis: !row.isStokUnlimited && row.stokHarian === 0,
          is_toko_buka: isMerchantOpenNow(row.merchant),
          is_in_delivery_radius: jarakKm !== null ? jarakKm <= row.merchant.maxRadiusKm : null
        };
      });
      sendSuccess(res, 200, "Menu berhasil diambil", data,
        buildPaginationMeta(page, limit, total));
    } catch (error) { next(error); }
  });

  router.get("/menus/:id", async (req, res, next) => {
    try {
      const row = await prisma.menu.findFirst({
        where: { id: BigInt(String(req.params.id)), isActive: true, deletedAt: null, merchant: { statusToko: "AKTIF" } },
        select: {
          id: true, nama: true, harga: true, deskripsi: true, fotoUrl: true,
          stokHarian: true, isStokUnlimited: true,
          category: { select: { id: true, nama: true } },
          toppings: { where: { isActive: true, deletedAt: null }, select: { id: true, namaTopping: true, hargaTambahan: true } },
          merchant: { select: {
            id: true, namaToko: true, lat: true, lng: true, ongkirMode: true,
            qrisIsValid: true, statusToko: true, isOpenManual: true,
            autoScheduleEnabled: true, jamBuka: true, jamTutup: true
          } }
        }
      });
      if (!row) throw notFound("Menu tidak ditemukan");
      sendSuccess(res, 200, "Detail menu", serializeBigIntAndDecimal(row));
    } catch (error) { next(error); }
  });

  router.get("/merchants/:id", async (req, res, next) => {
    try {
      const merchant = await prisma.merchant.findFirst({
        where: { id: BigInt(String(req.params.id)), statusToko: "AKTIF", deletedAt: null },
        select: {
          id: true, namaToko: true, alamat: true, lat: true, lng: true,
          noWa: true, qrisIsValid: true, maxRadiusKm: true,
          isOpenManual: true, autoScheduleEnabled: true, jamBuka: true, jamTutup: true,
          menus: { where: { isActive: true, deletedAt: null }, select: {
            id: true, nama: true, harga: true, fotoUrl: true, isStokUnlimited: true, stokHarian: true
          } }
        }
      });
      if (!merchant) throw notFound("Toko tidak ditemukan");
      sendSuccess(res, 200, "Detail toko", serializeBigIntAndDecimal(merchant));
    } catch (error) { next(error); }
  });

  return router;
}
