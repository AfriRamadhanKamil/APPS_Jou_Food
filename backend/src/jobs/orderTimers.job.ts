import cron, { ScheduledTask } from "node-cron";
import { prisma } from "../config/db";
import {
  processCodTimers, expireQrisTimers, sendMerchantReminders,
  expireMerchantResponses, autoCompleteOrders, cleanupCooldowns
} from "../repositories/schedulerQuery.repository";
import { NotificationService } from "../services/notification.service";
import { RealtimeService } from "../services/realtime.service";

export function createOrderTimerJobs(notifications: NotificationService, realtime: RealtimeService) {
  let codRunning = false;
  let minuteRunning = false;

  const codTask: ScheduledTask = cron.schedule("*/10 * * * * *", async () => {
    if (codRunning) return;
    codRunning = true;
    try {
      const before = await prisma.order.findMany({
        where: { status: "DRAFT_TIMER_30S", expiresAt: { lte: new Date() } },
        select: { id: true, merchantId: true, userId: true }
      });
      await processCodTimers();
      for (const order of before) {
        void notifications.notifyMerchantNewOrder(order.merchantId, order.id);
        realtime.emitToMerchant(order.merchantId, {
          event: "ORDER_UPDATED",
          order_id: order.id.toString(),
          status: "MENUNGGU_KONFIRMASI",
          updated_at: new Date().toISOString()
        });
      }
    } finally {
      codRunning = false;
    }
  });

  const minuteTask: ScheduledTask = cron.schedule("* * * * *", async () => {
    if (minuteRunning) return;
    minuteRunning = true;
    try {
      await expireQrisTimers();
      await sendMerchantReminders();
      await expireMerchantResponses();
      await autoCompleteOrders();
      await cleanupCooldowns();
    } finally {
      minuteRunning = false;
    }
  });

  return [codTask, minuteTask];
}
