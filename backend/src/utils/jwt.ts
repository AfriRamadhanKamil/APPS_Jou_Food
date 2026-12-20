import jwt, { JwtPayload, SignOptions } from "jsonwebtoken";
import { env } from "../config/env";

export type AuthActorType = "USER" | "MERCHANT" | "ADMIN";
export type AuthRole = "CUSTOMER" | "MERCHANT" | "ADMIN" | "SUPER_ADMIN";

export function signAccessToken(input: { id: bigint; actorType: AuthActorType; role: AuthRole }) {
  return jwt.sign(
    { sub: input.id.toString(), actor_type: input.actorType, role: input.role },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions["expiresIn"] }
  );
}

export function signRefreshToken(input: { id: bigint; actorType: AuthActorType; jti: string }) {
  return jwt.sign(
    { sub: input.id.toString(), actor_type: input.actorType, jti: input.jti },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions["expiresIn"] }
  );
}

export function verifyAccessToken(token: string) {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtPayload;
  if (typeof payload.sub !== "string" ||
      !["USER", "MERCHANT", "ADMIN"].includes(payload.actor_type) ||
      !["CUSTOMER", "MERCHANT", "ADMIN", "SUPER_ADMIN"].includes(payload.role)) {
    throw new Error("Invalid access token");
  }
  return payload as JwtPayload & {
    sub: string;
    actor_type: AuthActorType;
    role: AuthRole;
  };
}

export function verifyRefreshToken(token: string) {
  const payload = jwt.verify(token, env.JWT_REFRESH_SECRET) as JwtPayload;
  if (typeof payload.sub !== "string" ||
      !["USER", "MERCHANT", "ADMIN"].includes(payload.actor_type) ||
      typeof payload.jti !== "string") {
    throw new Error("Invalid refresh token");
  }
  return payload as JwtPayload & {
    sub: string;
    actor_type: AuthActorType;
    jti: string;
  };
}
