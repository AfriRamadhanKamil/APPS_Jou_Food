import { env } from "./config/env";
import { app } from "./app";
import { prisma } from "./config/db";
import { startBackgroundJobs } from "./jobs";
import { NotificationService } from "./services/notification.service";
import { realtimeService } from "./app";

const notifications = new NotificationService();
let stopBackgroundJobs: (() => void) | undefined;

const server = app.listen(env.PORT, env.HOST, () => {
  console.log(`JouFood API listening on ${env.HOST}:${env.PORT}`);
  if (env.NODE_ENV !== "test") {
    stopBackgroundJobs = startBackgroundJobs(notifications, realtimeService);
  }
});

async function shutdown(signal: string) {
  console.log(`Received ${signal}, shutting down`);
  server.close(async () => {
    stopBackgroundJobs?.();
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
