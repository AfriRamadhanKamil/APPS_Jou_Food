import { ScheduledTask } from "node-cron";
import { NotificationService } from "../services/notification.service";
import { RealtimeService } from "../services/realtime.service";
import { createOrderTimerJobs } from "./orderTimers.job";
import { createDailyMaintenanceJob } from "./dailyMaintenance.job";

export function startBackgroundJobs(notifications: NotificationService, realtime: RealtimeService) {
  const tasks: ScheduledTask[] = [
    ...createOrderTimerJobs(notifications, realtime),
    createDailyMaintenanceJob()
  ];
  return () => tasks.forEach((task) => task.stop());
}
