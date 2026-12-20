import express from "express";
import { randomUUID } from "crypto";
import path from "path";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import pino from "pino";
import { env } from "./config/env";
import { prisma } from "./config/db";
import { correlationId } from "./middlewares/correlationId";
import { errorHandler } from "./middlewares/errorHandler";
import { createAuthRouter } from "./modules/auth/auth.routes";
import { sendSuccess } from "./utils/response";
import { createUploadsRouter } from "./modules/uploads/upload.routes";
import { createDevicesRouter } from "./modules/devices/devices.routes";
import { createRealtimeRouter } from "./modules/realtime/realtime.routes";
import { RealtimeService } from "./services/realtime.service";
import { createPublicRouter } from "./modules/public/public.routes";
import { createCustomersRouter } from "./modules/customers/customers.routes";
import { createOrdersRouter } from "./modules/orders/orders.routes";
import { createMerchantRouter } from "./modules/merchant/merchant.routes";
import { createAdminRouter } from "./modules/admin/admin.routes";

export const app = express();
export const realtimeService = new RealtimeService();
const logger = pino({
  level: env.NODE_ENV === "production" ? "info" : "debug",
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers['set-cookie']",
      "req.body.password",
      "req.body.current_password",
      "req.body.new_password",
      "req.body.kode_otp",
      "req.body.refresh_token"
    ],
    censor: "[REDACTED]"
  }
});

app.use(correlationId);
app.use(pinoHttp({
  logger,
  genReqId: (req) => {
    return ((req as unknown as { requestId?: string }).requestId ?? randomUUID());
  }
}));
app.use(helmet());

const origins = env.CORS_ALLOWED_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean);
app.use(cors({
  allowedHeaders: ["Content-Type", "Authorization", "X-Client-Type"],
  origin(origin, callback) {
    const developmentLocalOrigin =
      env.NODE_ENV !== "production" &&
      Boolean(origin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin));
    if (!origin || origins.includes(origin) || developmentLocalOrigin) {
      return callback(null, true);
    }
    callback(new Error("Origin tidak diizinkan"));
  },
  credentials: true
}));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use("/uploads/public", express.static(path.resolve(process.cwd(), "uploads/public")));

app.get("/api/v1/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    sendSuccess(res, 200, "Server sehat", {
      db: "connected",
      uptime: process.uptime(),
      timestamp_utc: new Date().toISOString()
    });
  } catch {
    sendSuccess(res, 503, "Database tidak terhubung", {
      db: "disconnected",
      uptime: process.uptime(),
      timestamp_utc: new Date().toISOString()
    });
  }
});

app.use("/api/v1/auth", createAuthRouter());
app.use("/api/v1", createPublicRouter());
app.use("/api/v1/customers", createCustomersRouter());
app.use("/api/v1/orders", createOrdersRouter());
app.use("/api/v1/merchants", createMerchantRouter());
app.use("/api/v1/admin", createAdminRouter());
app.use("/api/v1/uploads", createUploadsRouter());
app.use("/api/v1/devices", createDevicesRouter());
app.use("/api/v1/realtime", createRealtimeRouter(realtimeService));
app.use("/api/v1/files", createUploadsRouter());

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    status: "error",
    message: "Endpoint tidak ditemukan",
    data: {}
  });
});

app.use(errorHandler);
