import bcrypt from "bcrypt";
import crypto from "crypto";
import { z } from "zod";
import { env } from "../config/env";

export const hashPassword = (password: string) => bcrypt.hash(password, 12);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

export const strongPasswordSchema = z.string()
  .min(8)
  .regex(/[a-z]/, "Wajib mengandung huruf kecil")
  .regex(/[A-Z]/, "Wajib mengandung huruf besar")
  .regex(/[0-9\W_]/, "Wajib mengandung angka atau simbol");

export function hashOpaqueToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function hashOtpCode(code: string) {
  return crypto.createHmac("sha256", env.JWT_REFRESH_SECRET).update(code).digest("hex");
}

export function verifyOtpCode(code: string, hash: string) {
  const candidate = hashOtpCode(code);
  const left = Buffer.from(candidate);
  const right = Buffer.from(hash);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}
