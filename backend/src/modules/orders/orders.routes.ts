import { Router } from "express";
import { z } from "zod";
import { authenticate, authorizeRoles, requireVerifiedAccount, requireActiveCustomer } from "../../middlewares/auth";
import { validateBody, validateQuery } from "../../middlewares/validate";
import { paginationQuerySchema, buildPaginationMeta } from "../../utils/pagination";
import { sendSuccess } from "../../utils/response";
import { prisma } from "../../config/db";
import { serializeBigIntAndDecimal } from "../../utils/serializer";
import { forbidden, badRequest } from "../../utils/errors";
import { createOrderTransaction, CreateOrderInput } from "../../repositories/orderCreate.repository";
import { customerCancelOrderTransaction, completeOrFailOrderTransaction } from "../../repositories/orderTransition.repository";

const cartSchema = z.object({
  merchant_id: z.coerce.number().int().positive(),
  tipe_layanan: z.enum(["DELIVERY", "PICKUP"]),
  metode_bayar: z.enum(["COD", "QRIS"]).optional(),
  lat_kirim: z.number().min(-90).max(90).optional(),
  lng_kirim: z.number().min(-180).max(180).optional(),
  alamat_kirim: z.string().max(500).optional(),
  patokan_kirim: z.string().max(255).optional(),
  catatan: z.string().max(200).optional(),
  items: z.array(z.object({
    menu_id: z.coerce.number().int().positive(),
    qty: z.coerce.number().int().min(1),
    topping_ids: z.array(z.coerce.number().int().positive()).default([])
  }).strict()).min(1)
}).strict();

export function createOrdersRouter() {
  const router = Router();
  router.use(authenticate, authorizeRoles("CUSTOMER"), requireVerifiedAccount, requireActiveCustomer);

  router.post("/preview", validateBody(cartSchema), async (req, res, next) => {
    try {
      sendSuccess(res, 200, "Preview keranjang", {
        merchant_id: req.body.merchant_id,
        tipe_layanan: req.body.tipe_layanan,
        items: req.body.items
      });
    } catch (error) { next(error); }
  });

  router.post("/", validateBody(cartSchema), async (req, res, next) => {
    try {
      const key = req.header("Idempotency-Key");
      if (!key || key.length > 64) throw badRequest("Header Idempotency-Key wajib diisi");
      const input: CreateOrderInput = {
        userId: req.auth!.id,
        merchantId: BigInt(req.body.merchant_id),
        tipeLayanan: req.body.tipe_layanan,
        metodeBayar: req.body.metode_bayar ?? "COD",
        latKirim: req.body.lat_kirim,
        lngKirim: req.body.lng_kirim,
        alamatKirim: req.body.alamat_kirim,
        patokanKirim: req.body.patokan_kirim,
        catatan: req.body.catatan,
        idempotencyKey: key,
        items: req.body.items.map((item: any) => ({
          menuId: BigInt(item.menu_id),
          qty: item.qty,
          toppingIds: item.topping_ids.map((id: number) => BigInt(id))
        }))
      };
      const order = await createOrderTransaction(input);
      sendSuccess(res, 201, "Pesanan dibuat", serializeBigIntAndDecimal(order));
    } catch (error) { next(error); }
  });

  const listSchema = paginationQuerySchema.extend({
    bucket: z.enum(["active", "history"]).optional(),
    status: z.string().optional()
  }).strict();
  router.get("/", validateQuery(listSchema), async (req, res, next) => {
    try {
      const page = Number(req.query.page);
      const limit = Number(req.query.limit);
      const bucket = req.query.bucket;
      const status = typeof req.query.status === "string" ? req.query.status : undefined;
      const where: any = {
        userId: req.auth!.id,
        deletedAt: null,
        ...(status ? { status } : {}),
        ...(bucket === "active" ? { status: { in: ["DRAFT_TIMER_30S", "MENUNGGU_BAYAR_QRIS", "MENUNGGU_KONFIRMASI", "DIPROSES", "DIANTAR", "SIAP_DIAMBIL"] } } : {}),
        ...(bucket === "history" ? { status: { in: ["SELESAI", "DITOLAK", "DIBATALKAN", "GAGAL_DIAMBIL"] } } : {})
      };
      const [rows, total] = await Promise.all([
        prisma.order.findMany({
          where,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: { createdAt: "desc" },
          select: {
            id: true, fakturCode: true, status: true, totalBayar: true,
            metodeBayar: true, tipeLayanan: true, createdAt: true,
            merchant: { select: { id: true, namaToko: true, alamat: true, noWa: true } },
            items: { select: { id: true, namaMenuSnapshot: true, qty: true, subtotalItem: true } }
          }
        }),
        prisma.order.count({ where })
      ]);
      sendSuccess(res, 200, "Daftar pesanan", serializeBigIntAndDecimal(rows),
        buildPaginationMeta(page, limit, total));
    } catch (error) { next(error); }
  });

  router.get("/:id", async (req, res, next) => {
    try {
      const order = await prisma.order.findFirst({
        where: { id: BigInt(String(req.params.id)), deletedAt: null },
        include: {
          items: { include: { toppings: true } },
          statusLogs: { orderBy: { createdAt: "asc" } },
          merchant: { select: { id: true, namaToko: true, alamat: true, noWa: true } }
        }
      });
      if (!order) throw forbidden("Pesanan tidak ditemukan");
      if (order.userId !== req.auth!.id) throw forbidden("Pesanan bukan milik Anda");
      sendSuccess(res, 200, "Detail pesanan", serializeBigIntAndDecimal(order));
    } catch (error) { next(error); }
  });

  router.post("/:id/cancel", async (req, res, next) => {
    try {
      await customerCancelOrderTransaction(BigInt(String(req.params.id)), req.auth!.id);
      sendSuccess(res, 200, "Pesanan dibatalkan", {});
    } catch (error) { next(error); }
  });

  router.post("/:id/complete", async (req, res, next) => {
    try {
      const order = await prisma.order.findFirst({
        where: { id: BigInt(String(req.params.id)), userId: req.auth!.id },
        select: { id: true, status: true }
      });
      if (!order || !["DIANTAR", "SIAP_DIAMBIL"].includes(order.status)) throw badRequest("Pesanan belum dapat diselesaikan");
      await completeOrFailOrderTransaction(order.id, "SELESAI");
      sendSuccess(res, 200, "Pesanan selesai", {});
    } catch (error) { next(error); }
  });

  router.post("/:id/refund-dispute", async (req, res, next) => {
    try {
      const order = await prisma.order.findFirst({
        where: { id: BigInt(String(req.params.id)), userId: req.auth!.id },
        select: { id: true, refundStatus: true }
      });

      router.post("/:id/payment-claim", validateBody(z.object({
        bukti_bayar_url: z.string().max(255).optional()
      }).strict()), async (req, res, next) => {
        try {
          const order = await prisma.order.findFirst({
            where: { id: BigInt(String(req.params.id)), userId: req.auth!.id, status: "MENUNGGU_BAYAR_QRIS" },
            include: { merchant: { select: { qrisMode: true } } }
          });
          if (!order) throw badRequest("Pesanan QRIS tidak valid untuk klaim bayar");
          if (order.expiresAt && order.expiresAt <= new Date()) throw badRequest("Waktu pembayaran telah habis");
          if (order.merchant.qrisMode === "STATIS_MANUAL" && !req.body.bukti_bayar_url) {
            throw badRequest("Bukti bayar wajib untuk QRIS statis");
          }
          await prisma.$transaction(async (tx) => {
            await tx.order.update({
              where: { id: order.id },
              data: {
                status: "MENUNGGU_KONFIRMASI",
                paidClaimedAt: new Date(),
                buktiBayarUrl: req.body.bukti_bayar_url ?? null,
                expiresAt: new Date(Date.now() + 10 * 60_000)
              }
            });
            await tx.orderStatusLog.create({
              data: { orderId: order.id, statusLama: "MENUNGGU_BAYAR_QRIS", statusBaru: "MENUNGGU_KONFIRMASI", aktorTipe: "PELANGGAN", userId: req.auth!.id }
            });
          });
          sendSuccess(res, 200, "Klaim pembayaran dicatat", {});
        } catch (error) { next(error); }
      });
      if (!order || order.refundStatus !== "SUDAH_DIREFUND") throw badRequest("Refund belum dapat disengketakan");
      await prisma.order.update({ where: { id: order.id }, data: { refundDisputedAt: new Date() } });
      sendSuccess(res, 200, "Sengketa refund dicatat", {});
    } catch (error) { next(error); }
  });

  return router;
}
