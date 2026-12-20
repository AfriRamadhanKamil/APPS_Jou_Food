import { Router } from "express";
import { authenticate, authorizeRoles } from "../../middlewares/auth";
import { authRateLimiter } from "../../middlewares/rateLimiter";
import { validateBody } from "../../middlewares/validate";
import { createOtpProvider } from "./otp.provider";
import { createAuthController } from "./auth.controller";
import {
  registerSchema, otpRequestSchema, otpVerifySchema, loginSchema, refreshSchema,
  forgotPasswordSchema, changePasswordSchema, changePhoneRequestSchema, changePhoneVerifySchema
} from "./auth.schema";

export function createAuthRouter() {
  const router = Router();
  const controller = createAuthController(createOtpProvider());
  router.post("/register", authRateLimiter, validateBody(registerSchema), controller.register);
  router.post("/otp/request", authRateLimiter, validateBody(otpRequestSchema), controller.requestOtp);
  router.post("/otp/verify", authRateLimiter, validateBody(otpVerifySchema), controller.verifyOtp);
  router.post("/login", authRateLimiter, validateBody(loginSchema), controller.login);
  router.post("/refresh", validateBody(refreshSchema), controller.refresh);
  router.post("/logout", controller.logout);
  router.get("/me", authenticate, controller.me);
  router.post("/forgot-password", authRateLimiter, validateBody(forgotPasswordSchema), controller.forgotPassword);
  router.post("/change-password", authenticate, validateBody(changePasswordSchema), controller.changePassword);
  router.post("/change-phone/request", authenticate, authorizeRoles("CUSTOMER", "MERCHANT"),
    authRateLimiter, validateBody(changePhoneRequestSchema), controller.changePhoneRequest);
  router.post("/change-phone/verify", authenticate, authorizeRoles("CUSTOMER", "MERCHANT"),
    authRateLimiter, validateBody(changePhoneVerifySchema), controller.changePhoneVerify);
  return router;
}
