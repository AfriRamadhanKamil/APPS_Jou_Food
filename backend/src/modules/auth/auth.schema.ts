import { z } from "zod";
import { strongPasswordSchema } from "../../utils/password";

const phoneSchema = z.string().trim().min(9).max(20);

export const registerSchema = z.discriminatedUnion("actor_type", [
  z.object({
    actor_type: z.literal("USER"),
    nama: z.string().trim().min(2).max(100),
    email: z.string().trim().email().toLowerCase(),
    no_wa: phoneSchema,
    password: strongPasswordSchema,
    accept_tnc: z.literal(true),
    accept_privacy: z.literal(true)
  }).strict(),
  z.object({
    actor_type: z.literal("MERCHANT"),
    nama_toko: z.string().trim().min(2).max(120),
    alamat: z.string().trim().min(5),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    no_wa: phoneSchema,
    email: z.string().trim().email().toLowerCase(),
    password: strongPasswordSchema,
    accept_tnc: z.literal(true),
    accept_privacy: z.literal(true)
  }).strict()
]);

export const loginSchema = z.object({
  actor_type: z.enum(["USER", "MERCHANT", "ADMIN"]),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1)
}).strict();

export const otpRequestSchema = z.object({
  no_wa: phoneSchema,
  tujuan: z.enum([
    "REGISTER_USER", "REGISTER_MERCHANT", "RESET_PASSWORD_USER",
    "RESET_PASSWORD_MERCHANT", "CHANGE_PHONE_USER", "CHANGE_PHONE_MERCHANT"
  ])
}).strict();

export const otpVerifySchema = z.object({
  no_wa: phoneSchema,
  tujuan: z.enum(["REGISTER_USER", "REGISTER_MERCHANT"]),
  kode_otp: z.string().regex(/^\d{6}$/)
}).strict();

export const refreshSchema = z.object({
  refresh_token: z.string().optional()
}).strict();

export const forgotPasswordSchema = z.object({
  actor_type: z.enum(["USER", "MERCHANT"]),
  no_wa: phoneSchema,
  kode_otp: z.string().regex(/^\d{6}$/),
  new_password: strongPasswordSchema
}).strict();

export const changePasswordSchema = z.object({
  current_password: z.string().min(1),
  new_password: strongPasswordSchema
}).strict();

export const changePhoneRequestSchema = z.object({
  new_no_wa: phoneSchema
}).strict();

export const changePhoneVerifySchema = z.object({
  new_no_wa: phoneSchema,
  kode_otp: z.string().regex(/^\d{6}$/)
}).strict();
