import { prisma } from "../config/db";
import { firebaseReady, admin } from "../config/firebase";

export class NotificationService {
  async notifyTokens(tokens: string[], title: string, body: string, data: Record<string, string>) {
    if (!firebaseReady || tokens.length === 0) return;
    await Promise.allSettled(tokens.map((token) =>
      admin.messaging().send({ token, notification: { title, body }, data })
    ));
  }

  async notifyMerchantNewOrder(merchantId: bigint, orderId: bigint) {
    const rows = await prisma.deviceToken.findMany({
      where: { merchantId, ownerTipe: "MERCHANT" },
      select: { fcmToken: true }
    });
    await this.notifyTokens(rows.map((row) => row.fcmToken), "Pesanan baru", "Pesanan baru menunggu konfirmasi.",
      { order_id: orderId.toString() });
  }

  async notifyUserOrderStatus(userId: bigint, title: string, body: string, orderId: bigint) {
    const rows = await prisma.deviceToken.findMany({
      where: { userId, ownerTipe: "USER" },
      select: { fcmToken: true }
    });
    await this.notifyTokens(rows.map((row) => row.fcmToken), title, body, { order_id: orderId.toString() });
  }
}
