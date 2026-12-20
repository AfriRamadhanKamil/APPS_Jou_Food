import cron, { ScheduledTask } from "node-cron";
import { resetDailyStock } from "../repositories/schedulerQuery.repository";

export function createDailyMaintenanceJob() {
  let running = false;
  const task: ScheduledTask = cron.schedule("0 0 * * *", async () => {
    if (running) return;
    running = true;
    try { await resetDailyStock(); }
    finally { running = false; }
  }, { timezone: "Asia/Jakarta" });
  return task;
}
