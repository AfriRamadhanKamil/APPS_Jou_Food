import { Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import { badRequest, conflict, forbidden, notFound } from "../utils/errors";

export async function acceptOrderTransaction(orderId: bigint, actorMerchantId: bigint, estimasiMenit: number) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, merchantId: actorMerchantId, status: "MENUNGGU_KONFIRMASI" },
      select: { id: true, status: true }
    });
    if (!order) throw conflict("Pesanan tidak dapat diproses");

    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
    const itemRows = await tx.orderItem.findMany({
      where: { orderId },
      select: { menuId: true, qty: true }
    });
    const ids = [...new Set(itemRows.map((row) => row.menuId))].sort((a, b) => (a < b ? -1 : 1));
    if (!ids.length) throw badRequest("Pesanan tidak memiliki item");
    const menus = await tx.$queryRaw<Array<{ id: bigint; stok_harian: number; is_stok_unlimited: number }>>`
      SELECT id, stok_harian, is_stok_unlimited
      FROM menus
      WHERE id IN (${Prisma.join(ids)})
      ORDER BY id
      FOR UPDATE
    `;
    const totals = new Map<bigint, number>();
    for (const item of itemRows) totals.set(item.menuId, (totals.get(item.menuId) ?? 0) + item.qty);
    for (const menu of menus) {
      const qty = totals.get(menu.id) ?? 0;
      if (!menu.is_stok_unlimited && menu.stok_harian < qty) throw conflict("Stok tidak cukup");
    }
    for (const menu of menus) {
      const qty = totals.get(menu.id) ?? 0;
      if (!menu.is_stok_unlimited && qty > 0) {
        await tx.menu.update({
          where: { id: menu.id },
          data: { stokHarian: { decrement: qty } }
        });
      }
    }
    await tx.order.update({
      where: { id: orderId },
      data: { status: "DIPROSES", estimasiMenit, processedAt: new Date(), expiresAt: null }
    });
    await tx.orderStatusLog.create({
      data: { orderId, statusLama: "MENUNGGU_KONFIRMASI", statusBaru: "DIPROSES", aktorTipe: "TOKO", merchantId: actorMerchantId }
    });
  });
}

export async function emergencyCancelProcessingOrderTransaction(orderId: bigint, actorMerchantId: bigint) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, merchantId: actorMerchantId, status: "DIPROSES" },
      select: { id: true, metodeBayar: true, paidClaimedAt: true }
    });
    if (!order) throw conflict("Pesanan tidak dapat dibatalkan darurat");
    const items = await tx.orderItem.findMany({ where: { orderId }, select: { menuId: true, qty: true } });
    const ids = [...new Set(items.map((item) => item.menuId))].sort((a, b) => (a < b ? -1 : 1));
    const menus = await tx.$queryRaw<Array<{ id: bigint; is_stok_unlimited: number }>>`
      SELECT id, is_stok_unlimited FROM menus
      WHERE id IN (${Prisma.join(ids)})
      ORDER BY id FOR UPDATE
    `;
    const totals = new Map<bigint, number>();
    for (const item of items) totals.set(item.menuId, (totals.get(item.menuId) ?? 0) + item.qty);
    for (const menu of menus) {
      if (!menu.is_stok_unlimited) {
        await tx.menu.update({
          where: { id: menu.id },
          data: { stokHarian: { increment: totals.get(menu.id) ?? 0 } }
        });
      }
    }
    const refundStatus = order.metodeBayar === "QRIS" && order.paidClaimedAt
      ? "MENUNGGU_REFUND"
      : "TIDAK_PERLU";
    await tx.order.update({
      where: { id: orderId },
      data: {
        status: "DIBATALKAN", dibatalkanOleh: "TOKO", finalizedAt: new Date(),
        refundStatus,
        refundDeadlineAt: refundStatus === "MENUNGGU_REFUND" ? new Date(Date.now() + 24 * 60 * 60 * 1000) : null
      }
    });
    await tx.orderStatusLog.create({
      data: { orderId, statusLama: "DIPROSES", statusBaru: "DIBATALKAN", aktorTipe: "TOKO", merchantId: actorMerchantId }
    });
  });
}

export async function customerCancelOrderTransaction(orderId: bigint, userId: bigint) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: {
        id: orderId, userId,
        status: { in: ["DRAFT_TIMER_30S", "MENUNGGU_BAYAR_QRIS", "MENUNGGU_KONFIRMASI"] }
      },
      select: { id: true, status: true, metodeBayar: true, paidClaimedAt: true }
    });
    if (!order || (order.metodeBayar === "QRIS" && order.paidClaimedAt)) {
      throw badRequest("Pesanan tidak dapat dibatalkan");
    }
    const user = await tx.user.findUnique({ where: { id: userId }, select: { id: true, dailyCancelCount: true, lastCancelDate: true } });
    if (!user) throw notFound("Pengguna tidak ditemukan");
    const todayUtc = new Date();
    const wibDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(todayUtc);
    const sameDay = user.lastCancelDate?.toISOString().slice(0, 10) === wibDate;
    const count = sameDay ? user.dailyCancelCount + 1 : 1;
    const settings = await tx.systemSetting.findMany({
      where: { kunci: { in: ["cancel_cooldown_limit", "cancel_cooldown_hours"] } },
      select: { kunci: true, nilai: true }
    });
    const map = Object.fromEntries(settings.map((row) => [row.kunci, Number(row.nilai)]));
    const limit = map.cancel_cooldown_limit ?? 3;
    const hours = map.cancel_cooldown_hours ?? 24;
    await tx.order.update({
      where: { id: orderId },
      data: { status: "DIBATALKAN", dibatalkanOleh: "PELANGGAN", finalizedAt: new Date() }
    });
    await tx.user.update({
      where: { id: userId },
      data: {
        dailyCancelCount: count,
        lastCancelDate: new Date(`${wibDate}T00:00:00.000Z`),
        statusAkun: count >= limit ? "COOLDOWN" : "AKTIF",
        cooldownUntil: count >= limit ? new Date(Date.now() + hours * 60 * 60 * 1000) : null
      }
    });
    await tx.orderStatusLog.create({
      data: { orderId, statusLama: order.status, statusBaru: "DIBATALKAN", aktorTipe: "PELANGGAN", userId }
    });
  });
}

export async function completeOrFailOrderTransaction(orderId: bigint, status: "SELESAI" | "GAGAL_DIAMBIL") {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({ where: { id: orderId }, select: { id: true, status: true, userId: true } });
    if (!order) throw notFound("Pesanan tidak ditemukan");
    await tx.order.update({ where: { id: orderId }, data: { status, finalizedAt: new Date() } });
    if (status === "SELESAI") {
      await tx.user.update({ where: { id: order.userId }, data: { jumlahOrderSelesai: { increment: 1 } } });
    }
    await tx.orderStatusLog.create({
      data: { orderId, statusLama: order.status, statusBaru: status, aktorTipe: "SISTEM" }
    });
  });
}

export async function confirmRefundTransaction(orderId: bigint, refundProofUrl: string) {
  return prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: { refundStatus: "SUDAH_DIREFUND", refundedAt: new Date(), refundProofUrl }
    });
    await tx.orderStatusLog.create({
      data: { orderId, statusBaru: "SUDAH_DIREFUND", aktorTipe: "ADMIN", catatan: "Bukti refund dikonfirmasi" }
    });
  });
}
