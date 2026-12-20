import { prisma } from "../../config/db";
import { AuthActorType } from "../../utils/jwt";

export async function findActorProfile(actorType: AuthActorType, id: bigint) {
  if (actorType === "USER") {
    return prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true, nama: true, email: true, noWa: true, isVerified: true,
        statusAkun: true, jumlahOrderSelesai: true, jumlahLaporanValid: true,
        cooldownUntil: true, createdAt: true
      }
    });
  }
  if (actorType === "MERCHANT") {
    return prisma.merchant.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true, namaToko: true, alamat: true, lat: true, lng: true, noWa: true,
        email: true, isVerified: true, statusToko: true, alasanStatusToko: true,
        isOpenManual: true, autoScheduleEnabled: true, jamBuka: true, jamTutup: true,
        maxRadiusKm: true, ongkirMode: true, qrisIsValid: true, qrisMode: true, createdAt: true
      }
    });
  }
  return prisma.admin.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, nama: true, email: true, role: true, isActive: true, createdAt: true }
  });
}

export function serializeProfile(profile: object | null) {
  if (!profile) return null;
  return JSON.parse(JSON.stringify(profile, (_key, value) =>
    typeof value === "bigint" ? value.toString() : value
  ));
}
