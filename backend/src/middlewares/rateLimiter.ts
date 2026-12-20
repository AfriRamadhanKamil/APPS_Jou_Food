import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { env } from "../config/env";
import { normalizeEmail, normalizePhone } from "../utils/sanitizer";

export const authRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: env.NODE_ENV === "test" ? 100 : 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) => {
    const email = normalizeEmail(typeof req.body?.email === "string" ? req.body.email : undefined);
    const phone = normalizePhone(typeof req.body?.no_wa === "string" ? req.body.no_wa : undefined);
    return `${ipKeyGenerator(req.ip ?? "unknown")}:${email ?? phone ?? "anon"}`;
  },
  handler: (_req, res) => res.status(429).json({
    success: false,
    status: "error",
    message: "Terlalu banyak percobaan. Silakan coba lagi dalam 1 menit.",
    data: {}
  })
});
