import { prisma } from "../config/db";
import { badRequest, forbidden } from "../utils/errors";

export interface ShippingRange {
  minKm: number;
  maxKm: number;
  tarifOngkir: bigint;
}

export function ceilOneDecimal(km: number) {
  return Math.ceil(km * 10) / 10;
}

export async function findActiveMerchantsNear(
  lat: number,
  lng: number,
  limit = 10,
  offset = 0
) {
  const take = Math.min(100, Math.max(1, limit));
  const skip = Math.max(0, offset);
  return prisma.$queryRaw<Array<{
    id: bigint;
    nama_toko: string;
    alamat: string;
    lat: number;
    lng: number;
    jarak_km: number;
  }>>`
    SELECT m.id, m.nama_toko, m.alamat, m.lat, m.lng,
      CEIL(
        (6371 * ACOS(
        LEAST(1.0, GREATEST(-1.0,
        COS(RADIANS(${lat})) * COS(RADIANS(m.lat)) *
        COS(RADIANS(m.lng) - RADIANS(${lng})) +
        SIN(RADIANS(${lat})) * SIN(RADIANS(m.lat))
        ))
        ) * 10) / 10
      ) AS jarak_km
    FROM merchants m
    WHERE m.status_toko = 'AKTIF' AND m.deleted_at IS NULL
    ORDER BY jarak_km ASC
    LIMIT ${take} OFFSET ${skip}
  `;
}

export async function replaceShippingRanges(merchantId: bigint, ranges: ShippingRange[]) {
  return prisma.$transaction(async (tx) => {
    const merchant = await tx.merchant.findUnique({
      where: { id: merchantId },
      select: { id: true, maxRadiusKm: true, ongkirMode: true }
    });
    if (!merchant || merchant.ongkirMode !== "RENTANG_JARAK") {
      throw forbidden("Toko atau mode ongkir tidak valid");
    }

    const sorted = [...ranges].sort((a, b) => a.minKm - b.minKm);
    if (!sorted.length || sorted[0].minKm !== 0) throw badRequest("Rentang ongkir harus dimulai dari 0");
    let expectedMin = 0;
    for (const range of sorted) {
      if (range.minKm !== expectedMin || range.maxKm <= range.minKm) {
        throw badRequest("Rentang ongkir bertumpang tindih atau memiliki celah");
      }
      expectedMin = range.maxKm;
    }
    if (expectedMin !== merchant.maxRadiusKm) {
      throw badRequest("Rentang ongkir harus menutup radius maksimum toko");
    }

    await tx.merchantShippingRate.deleteMany({ where: { merchantId } });
    await tx.merchantShippingRate.createMany({
      data: sorted.map((range) => ({
        merchantId,
        minKm: range.minKm,
        maxKm: range.maxKm,
        tarifOngkir: range.tarifOngkir
      }))
    });
  });
}

export function maskPhoneForFinalOrder(phone: string) {
  if (phone.length <= 7) return "****";
  return `${phone.slice(0, 4)}****${phone.slice(-3)}`;
}
