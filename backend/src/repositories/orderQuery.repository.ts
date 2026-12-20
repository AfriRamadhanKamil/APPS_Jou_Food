import { prisma } from "../config/db";

export async function getOrderCustomerProjection(orderId: bigint) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      status: true,
      user: {
        select: { noWa: true, jumlahOrderSelesai: true, jumlahLaporanValid: true }
      }
    }
  });
  if (!order) return null;
  const finalStatuses = ["SELESAI", "DITOLAK", "DIBATALKAN", "GAGAL_DIAMBIL"];
  return {
    noWa: finalStatuses.includes(order.status)
      ? `${order.user.noWa.slice(0, 4)}****${order.user.noWa.slice(-3)}`
      : order.user.noWa,
    jumlahOrderSelesai: order.user.jumlahOrderSelesai,
    jumlahLaporanValid: order.user.jumlahLaporanValid
  };
}
