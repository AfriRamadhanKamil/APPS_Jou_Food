import { prisma } from "../config/db";

export async function getDailySalesReport(merchantId: bigint, startUtc: Date, endUtc: Date) {
  return prisma.$queryRaw<Array<{
    hari_wib: string;
    metode_bayar: "COD" | "QRIS";
    jumlah_order: bigint;
    total_menu: bigint;
    total_ongkir: bigint;
  }>>`
    SELECT
      DATE(CONVERT_TZ(finalized_at, '+00:00', '+07:00')) AS hari_wib,
      metode_bayar,
      COUNT(*) AS jumlah_order,
      SUM(subtotal) AS total_menu,
      SUM(ongkir) AS total_ongkir
    FROM orders
    WHERE merchant_id = ${merchantId}
      AND status = 'SELESAI'
      AND finalized_at >= ${startUtc}
      AND finalized_at < ${endUtc}
    GROUP BY DATE(CONVERT_TZ(finalized_at, '+00:00', '+07:00')), metode_bayar
    ORDER BY hari_wib DESC, metode_bayar ASC
  `;
}
