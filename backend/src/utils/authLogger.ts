import { Logger } from "pino";

export function logAuthEvent(logger: Logger, input: {
  event: "LOGIN_SUCCESS" | "LOGIN_FAILED" | "ACCOUNT_LOCKED" | "LOGOUT" |
    "TOKEN_REFRESHED" | "PASSWORD_CHANGED" | "OTP_REQUESTED" | "OTP_VERIFIED" |
    "PHONE_CHANGED";
  actorType?: "USER" | "MERCHANT" | "ADMIN";
  actorId?: string;
  ipAddress?: string;
  userAgent?: string;
  success: boolean;
  reason?: string;
}) {
  logger.info({
    auth_event: input.event,
    actor_type: input.actorType,
    actor_id: input.actorId,
    ip_address: input.ipAddress,
    user_agent: input.userAgent,
    success: input.success,
    reason: input.reason
  }, `Auth event: ${input.event}`);
}
