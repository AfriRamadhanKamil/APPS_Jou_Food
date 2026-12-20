import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { joufoodPrisma?: PrismaClient };

export const prisma =
  globalForPrisma.joufoodPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"]
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.joufoodPrisma = prisma;
