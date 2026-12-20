import { prisma } from "../config/db";

export async function processCodTimers(now = new Date()) {
  return prisma.order.updateMany({
    where: { status: "DRAFT_TIMER_30S", expiresAt: { lte: now } },
    data: { status: "MENUNGGU_KONFIRMASI", expiresAt: new Date(now.getTime() + 10 * 60_000), updatedAt: now }
  });
}

export async function expireQrisTimers(now = new Date()) {
  const candidates = await prisma.order.findMany({
    where: { status: "MENUNGGU_BAYAR_QRIS", expiresAt: { lte: now } },
    select: { id: true }
  });
  let count = 0;
  for (const candidate of candidates) {
    const result = await prisma.order.updateMany({
      where: { id: candidate.id, status: "MENUNGGU_BAYAR_QRIS" },
      data: { status: "DIBATALKAN", dibatalkanOleh: "SISTEM", finalizedAt: now }
    });
    if (result.count === 1) {
      await prisma.orderStatusLog.create({
        data: { orderId: candidate.id, statusLama: "MENUNGGU_BAYAR_QRIS", statusBaru: "DIBATALKAN", aktorTipe: "SISTEM", catatan: "QRIS kedaluwarsa" }
      });
      count += 1;
    }
  }
  return count;
}

export async function sendMerchantReminders(now = new Date()) {
  const candidates = await prisma.order.findMany({
    where: {
      status: "MENUNGGU_KONFIRMASI",
      remindedAt: null,
      createdAt: { lte: new Date(now.getTime() - 5 * 60_000) }
    },
    select: { id: true }
  });
  let count = 0;
  for (const candidate of candidates) {
    const result = await prisma.order.updateMany({
      where: { id: candidate.id, status: "MENUNGGU_KONFIRMASI", remindedAt: null },
      data: { remindedAt: now }
    });
    if (result.count === 1) count += 1;
  }
  return count;
}

export async function expireMerchantResponses(now = new Date()) {
  const candidates = await prisma.order.findMany({
    where: { status: "MENUNGGU_KONFIRMASI", expiresAt: { lte: now } },
    select: { id: true, merchantId: true, metodeBayar: true, paidClaimedAt: true }
  });
  let count = 0;
  for (const candidate of candidates) {
    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id: candidate.id, status: "MENUNGGU_KONFIRMASI" },
        data: {
          status: "DIBATALKAN",
          dibatalkanOleh: "SISTEM",
          finalizedAt: now,
          refundStatus: candidate.metodeBayar === "QRIS" && candidate.paidClaimedAt ? "MENUNGGU_REFUND" : "TIDAK_PERLU",
          refundDeadlineAt: candidate.metodeBayar === "QRIS" && candidate.paidClaimedAt
            ? new Date(now.getTime() + 24 * 60 * 60_000)
            : null
        }
      });
      if (updated.count !== 1) return 0;
      await tx.merchant.update({
        where: { id: candidate.merchantId },
        data: { unrespondedCount: { increment: 1 } }
      });
      await tx.orderStatusLog.create({
        data: { orderId: candidate.id, statusLama: "MENUNGGU_KONFIRMASI", statusBaru: "DIBATALKAN", aktorTipe: "SISTEM", catatan: "Toko tidak merespons" }
      });
      return 1;
    });
    count += result;
  }
  return count;
}

export async function autoCompleteOrders(now = new Date()) {
  const candidates = await prisma.order.findMany({
    where: { status: { in: ["DIANTAR", "SIAP_DIAMBIL"] }, expiresAt: { lte: now } },
    select: { id: true, status: true, userId: true }
  });
  let count = 0;
  for (const candidate of candidates) {
    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id: candidate.id, status: candidate.status },
        data: { status: "SELESAI", finalizedAt: now, expiresAt: null }
      });
      if (updated.count !== 1) return 0;
      await tx.user.update({
        where: { id: candidate.userId },
        data: { jumlahOrderSelesai: { increment: 1 } }
      });
      await tx.orderStatusLog.create({
        data: { orderId: candidate.id, statusLama: candidate.status, statusBaru: "SELESAI", aktorTipe: "SISTEM" }
      });
      return 1;
    });
    count += result;
  }
  return count;
}

export async function resetDailyStock() {
  return prisma.$executeRaw`
    UPDATE menus
    SET stok_harian = stok_awal, updated_at = UTC_TIMESTAMP()
    WHERE is_stok_unlimited = FALSE AND deleted_at IS NULL
  `;
}

export async function cleanupCooldowns(now = new Date()) {
  return prisma.user.updateMany({
    where: { statusAkun: "COOLDOWN", cooldownUntil: { lte: now } },
    data: { statusAkun: "AKTIF", cooldownUntil: null }
  });
}
