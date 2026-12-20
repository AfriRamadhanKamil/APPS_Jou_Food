import { Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import { badRequest, conflict, forbidden, notFound } from "../utils/errors";

export async function createFraudReportTransaction(
  orderId: bigint,
  merchantId: bigint,
  alasan: "GAGAL_AMBIL" | "TIDAK_ADA_DI_LOKASI" | "KLAIM_BAYAR_PALSU" | "ORDER_FIKTIF",
  catatan: string
) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, merchantId },
      select: { id: true, userId: true, status: true, finalizedAt: true }
    });
    if (!order || !["SELESAI", "GAGAL_DIAMBIL", "DITOLAK", "DIBATALKAN"].includes(order.status)) {
      throw badRequest("Pesanan tidak eligible untuk laporan");
    }
    if (!order.finalizedAt || order.finalizedAt < new Date(Date.now() - 24 * 60 * 60 * 1000)) {
      throw badRequest("Batas laporan 24 jam telah lewat");
    }
    const existing = await tx.fraudReport.findUnique({ where: { orderId }, select: { id: true } });
    if (existing) throw conflict("Pesanan sudah dilaporkan");
    return tx.fraudReport.create({
      data: { orderId, merchantId, userId: order.userId, alasan, catatan }
    });
  });
}

export async function validateFraudReportTransaction(
  reportId: bigint,
  adminId: bigint,
  statusValidasi: "VALID" | "DITOLAK",
  validationNote?: string
) {
  return prisma.$transaction(async (tx) => {
    const report = await tx.fraudReport.findUnique({
      where: { id: reportId },
      select: { id: true, userId: true, merchantId: true, statusValidasi: true }
    });
    if (!report) throw notFound("Laporan tidak ditemukan");
    const before = { ...report };
    await tx.fraudReport.update({
      where: { id: reportId },
      data: { statusValidasi, validatedByAdminId: adminId, validatedAt: new Date(), validationNote }
    });
    const user = await tx.user.findUnique({
      where: { id: report.userId },
      select: { id: true, noWa: true, statusAkun: true, jumlahLaporanValid: true }
    });
    if (!user) throw notFound("Pengguna laporan tidak ditemukan");

    if (statusValidasi === "VALID") {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${user.id} FOR UPDATE`;
      await tx.user.update({
        where: { id: user.id },
        data: { jumlahLaporanValid: { increment: 1 } }
      });
      const validRows = await tx.fraudReport.findMany({
        where: { userId: user.id, statusValidasi: "VALID", deletedAt: null },
        select: { merchantId: true }
      });
      const distinctMerchants = new Set(validRows.map((row) => row.merchantId)).size;
      const settings = await tx.systemSetting.findMany({
        where: { kunci: { in: ["blacklist_min_valid_reports", "blacklist_min_distinct_merchants"] } },
        select: { kunci: true, nilai: true }
      });
      const map = Object.fromEntries(settings.map((row) => [row.kunci, Number(row.nilai)]));
      if (validRows.length >= (map.blacklist_min_valid_reports ?? 3) &&
          distinctMerchants >= (map.blacklist_min_distinct_merchants ?? 2)) {
        await tx.user.update({
          where: { id: user.id },
          data: { statusAkun: "DIBLOKIR" }
        });
        await tx.blacklistNumber.upsert({
          where: { noWa: user.noWa },
          update: { userId: user.id, alasan: "3 laporan valid dari minimal 2 toko", createdByAdminId: adminId, deletedAt: null },
          create: { noWa: user.noWa, userId: user.id, alasan: "3 laporan valid dari minimal 2 toko", createdByAdminId: adminId }
        });
        await tx.refreshToken.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: new Date() }
        });
      }
    }
    await tx.auditLog.create({
      data: {
        adminId,
        aksi: "VALIDATE_FRAUD_REPORT",
        targetTipe: "fraud_report",
        targetId: reportId,
        dataSebelum: {
          id: before.id.toString(),
          userId: before.userId.toString(),
          merchantId: before.merchantId.toString(),
          statusValidasi: before.statusValidasi
        } as Prisma.JsonObject,
        dataSesudah: { statusValidasi } as Prisma.JsonObject
      }
    });
  });
}

export async function decideAppealTransaction(
  appealId: bigint,
  adminId: bigint,
  status: "DITERIMA" | "DITOLAK",
  decisionNote: string
) {
  return prisma.$transaction(async (tx) => {
    const appeal = await tx.appeal.findUnique({
      where: { id: appealId },
      select: { id: true, userId: true, status: true }
    });
    if (!appeal) throw notFound("Banding tidak ditemukan");
    const before = { status: appeal.status };
    await tx.appeal.update({
      where: { id: appealId },
      data: { status, decidedByAdminId: adminId, decisionNote, decidedAt: new Date() }
    });
    if (status === "DITERIMA") {
      await tx.blacklistNumber.updateMany({
        where: { userId: appeal.userId, deletedAt: null },
        data: { deletedAt: new Date() }
      });
      await tx.user.update({
        where: { id: appeal.userId },
        data: { statusAkun: "AKTIF", jumlahLaporanValid: 0 }
      });
      await tx.fraudReport.updateMany({
        where: { userId: appeal.userId, statusValidasi: "VALID" },
        data: { deletedAt: new Date() }
      });
    }
    await tx.auditLog.create({
      data: {
        adminId, aksi: "DECIDE_APPEAL", targetTipe: "appeal", targetId: appealId,
        dataSebelum: before as Prisma.JsonObject,
        dataSesudah: { status, decisionNote } as Prisma.JsonObject
      }
    });
  });
}

export async function updateMerchantOrSettingWithAuditTransaction(
  adminId: bigint,
  action: "UPDATE_MERCHANT" | "UPDATE_SETTING",
  targetId: bigint,
  before: Prisma.JsonObject,
  after: Prisma.JsonObject,
  update: () => Promise<unknown>
) {
  return prisma.$transaction(async (tx) => {
    await update();
    await tx.auditLog.create({
      data: {
        adminId,
        aksi: action,
        targetTipe: action === "UPDATE_MERCHANT" ? "merchant" : "system_setting",
        targetId,
        dataSebelum: before,
        dataSesudah: after
      }
    });
  });
}
