import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default("0.0.0.0"),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),
  CORS_ALLOWED_ORIGINS: z.string().default("http://localhost:3000"),
  UPLOAD_MAX_SIZE_MB: z.coerce.number().positive().default(5),
  ORDER_AUTO_CANCEL_MINUTES: z.coerce.number().int().positive().default(7),
  STORE_MAX_DAILY_REJECTS: z.coerce.number().int().positive().default(3),
  FIREBASE_SERVICE_ACCOUNT_PATH: z.string().optional().default("")
  ,
  OTP_PROVIDER: z.enum(["mock", "webhook"]).default("mock"),
  WA_OTP_API_URL: z.string().optional(),
  WA_OTP_API_KEY: z.string().optional(),
  BCRYPT_ROUNDS: z.coerce.number().int().min(12).default(12)
});

export const env = envSchema.parse(process.env);
