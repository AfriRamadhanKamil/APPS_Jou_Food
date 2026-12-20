import { NextFunction, Request, Response } from "express";
import { prisma } from "../config/db";
import { forbidden, unauthorized } from "../utils/errors";
import { AuthActorType, AuthRole, verifyAccessToken } from "../utils/jwt";

declare global {
  namespace Express {
    interface Request {
      auth?: { id: bigint; actorType: AuthActorType; role: AuthRole };
    }
  }
}

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return next(unauthorized("Sesi telah berakhir"));
  void (async () => {
    try {
      const payload = verifyAccessToken(header.slice(7));
      const id = BigInt(payload.sub);
      let valid = false;
      if (payload.actor_type === "USER") {
        const account = await prisma.user.findFirst({
          where: { id, deletedAt: null },
          select: { id: true, statusAkun: true }
        });
        valid = Boolean(account);
      } else if (payload.actor_type === "MERCHANT") {
        const account = await prisma.merchant.findFirst({
          where: { id, deletedAt: null },
          select: { id: true }
        });
        valid = Boolean(account);
      } else {
        const account = await prisma.admin.findFirst({
          where: { id, deletedAt: null, isActive: true },
          select: { id: true }
        });
        valid = Boolean(account);
      }
      if (!valid) return next(unauthorized("Sesi telah berakhir"));
      req.auth = { id, actorType: payload.actor_type, role: payload.role };
      next();
    } catch {
      next(unauthorized("Sesi telah berakhir"));
    }
  })();
}

export function authorizeRoles(...allowedRoles: AuthRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(unauthorized());
    if (!allowedRoles.includes(req.auth.role)) return next(forbidden());
    next();
  };
}

export function requireVerifiedAccount(req: Request, _res: Response, next: NextFunction) {
  const auth = req.auth;
  if (!auth) return next(unauthorized());
  void (async () => {
    if (auth.actorType === "USER") {
      const account = await prisma.user.findUnique({ where: { id: auth.id }, select: { isVerified: true } });
      if (!account?.isVerified) return next(forbidden("Akun belum terverifikasi OTP WhatsApp"));
    } else if (auth.actorType === "MERCHANT") {
      const account = await prisma.merchant.findUnique({ where: { id: auth.id }, select: { isVerified: true } });
      if (!account?.isVerified) return next(forbidden("Akun belum terverifikasi OTP WhatsApp"));
    }
    next();
  })();
}

export function requireActiveCustomer(req: Request, _res: Response, next: NextFunction) {
  const auth = req.auth;
  if (!auth) return next(unauthorized());
  void prisma.user.findUnique({ where: { id: auth.id }, select: { statusAkun: true } }).then((account) => {
    if (!account || account.statusAkun !== "AKTIF") return next(forbidden("Akun pelanggan tidak aktif"));
    next();
  }).catch(() => next(unauthorized()));
}

export function requireActiveMerchant(req: Request, _res: Response, next: NextFunction) {
  const auth = req.auth;
  if (!auth) return next(unauthorized());
  void prisma.merchant.findUnique({ where: { id: auth.id }, select: { statusToko: true } }).then((account) => {
    if (!account || account.statusToko !== "AKTIF") return next(forbidden("Toko belum aktif"));
    next();
  }).catch(() => next(unauthorized()));
}
