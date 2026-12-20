import { Router } from "express";
import { z } from "zod";
import { authenticate, authorizeRoles } from "../../middlewares/auth";
import { validateBody } from "../../middlewares/validate";
import { prisma } from "../../config/db";
import { sendSuccess } from "../../utils/response";

const tokenSchema = z.object({
  fcm_token: z.string().min(10).max(255),
  platform: z.enum(["ANDROID", "WEB"]).default("ANDROID")
}).strict();

export function createDevicesRouter() {
  const router = Router();
  router.post("/tokens", authenticate, authorizeRoles("CUSTOMER", "MERCHANT"),
    validateBody(tokenSchema), async (req, res, next) => {
      try {
        if (!req.auth) return;
        await prisma.deviceToken.upsert({
          where: { fcmToken: req.body.fcm_token },
          update: { platform: req.body.platform },
          create: req.auth.actorType === "USER"
            ? { ownerTipe: "USER", userId: req.auth.id, fcmToken: req.body.fcm_token, platform: req.body.platform }
            : { ownerTipe: "MERCHANT", merchantId: req.auth.id, fcmToken: req.body.fcm_token, platform: req.body.platform }
        });
        sendSuccess(res, 201, "Device token tersimpan", {});
      } catch (error) { next(error); }
    });
  router.delete("/tokens", authenticate, authorizeRoles("CUSTOMER", "MERCHANT"),
    validateBody(tokenSchema), async (req, res, next) => {
      try {
        await prisma.deviceToken.deleteMany({ where: { fcmToken: req.body.fcm_token } });
        sendSuccess(res, 200, "Device token dihapus", {});
      } catch (error) { next(error); }
    });
  return router;
}
