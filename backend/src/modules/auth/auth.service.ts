import crypto from "crypto";
import pino from "pino";
import { prisma } from "../../config/db";
import { getAuthSettings } from "../../config/settings";
import { env } from "../../config/env";
import { badRequest, conflict, forbidden, unauthorized } from "../../utils/errors";
import { hashPassword, verifyPassword, hashOpaqueToken, hashOtpCode, verifyOtpCode } from "../../utils/password";
import { normalizeEmail, normalizePhone } from "../../utils/sanitizer";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../../utils/jwt";
import { findActorProfile, serializeProfile } from "./auth.repository";
import { IOtpProvider, OtpTujuan } from "./otp.provider";
import { logAuthEvent } from "../../utils/authLogger";

const logger = pino();

export class AuthService {
  constructor(private otpProvider: IOtpProvider) {}

  async requestOtp(input: { no_wa: string; tujuan: OtpTujuan }, ipAddress?: string) {
    const noWa = normalizePhone(input.no_wa)!;
    const settings = await getAuthSettings();
    const resetTarget = input.tujuan.startsWith("RESET_PASSWORD");
    if (resetTarget) {
      const account = input.tujuan === "RESET_PASSWORD_USER"
        ? await prisma.user.findFirst({ where: { noWa, deletedAt: null }, select: { id: true } })
        : await prisma.merchant.findFirst({ where: { noWa, deletedAt: null }, select: { id: true } });
      if (!account) return { sent: false };
    }

    const latest = await prisma.otpCode.findFirst({
      where: { noWa, tujuan: input.tujuan },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true }
    });
    const now = new Date();
    if (latest && now.getTime() - latest.createdAt.getTime() < settings.otp_resend_cooldown_seconds * 1000) {
      throw badRequest("OTP baru baru saja dikirim");
    }
    const hourAgo = new Date(now.getTime() - 60 * 60_000);
    const count = await prisma.otpCode.count({
      where: { noWa, tujuan: input.tujuan, createdAt: { gte: hourAgo } }
    });
    if (count >= settings.otp_max_per_hour) throw badRequest("Batas permintaan OTP tercapai");

    const code = crypto.randomInt(100000, 1000000).toString();
    await prisma.$transaction(async (tx) => {
      await tx.otpCode.updateMany({
        where: { noWa, tujuan: input.tujuan, usedAt: null, invalidatedAt: null },
        data: { invalidatedAt: now }
      });
      await tx.otpCode.create({
        data: {
          noWa, tujuan: input.tujuan, kodeHash: hashOtpCode(code),
          expiresAt: new Date(now.getTime() + settings.otp_expiry_minutes * 60_000)
        }
      });
    });
    await this.otpProvider.sendOtp(noWa, code, input.tujuan);
    logAuthEvent(logger, { event: "OTP_REQUESTED", actorType: input.tujuan.endsWith("MERCHANT") ? "MERCHANT" : "USER", ipAddress, success: true });
    return { sent: true };
  }

  async verifyOtp(input: { no_wa: string; tujuan: "REGISTER_USER" | "REGISTER_MERCHANT"; kode_otp: string }) {
    const noWa = normalizePhone(input.no_wa)!;
    const settings = await getAuthSettings();
    const otp = await prisma.otpCode.findFirst({
      where: { noWa, tujuan: input.tujuan, usedAt: null, invalidatedAt: null },
      orderBy: { createdAt: "desc" }
    });
    if (!otp) throw badRequest("OTP tidak ditemukan");
    if (otp.expiresAt <= new Date()) throw badRequest("OTP kedaluwarsa");
    if (otp.attempts >= settings.otp_max_attempts) throw badRequest("OTP sudah melewati batas percobaan");
    if (!verifyOtpCode(input.kode_otp, otp.kodeHash)) {
      await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
      throw badRequest("Kode OTP salah");
    }
    await prisma.$transaction(async (tx) => {
      await tx.otpCode.update({ where: { id: otp.id }, data: { usedAt: new Date() } });
      if (input.tujuan === "REGISTER_USER") {
        await tx.user.updateMany({ where: { noWa, deletedAt: null }, data: { isVerified: true } });
      } else {
        await tx.merchant.updateMany({ where: { noWa, deletedAt: null }, data: { isVerified: true } });
      }
    });
    logAuthEvent(logger, { event: "OTP_VERIFIED", success: true });
    return { verified: true };
  }

  async register(input: any) {
    const email = normalizeEmail(input.email)!;
    const noWa = normalizePhone(input.no_wa)!;
    const blacklisted = await prisma.blacklistNumber.findFirst({
      where: { noWa, deletedAt: null }, select: { id: true }
    });
    if (blacklisted) throw forbidden("Nomor WhatsApp diblokir");
    const passwordHash = await hashPassword(input.password);
    if (input.actor_type === "USER") {
      const duplicate = await prisma.user.findFirst({
        where: { OR: [{ email }, { noWa }], deletedAt: null },
        select: { id: true }
      });
      if (duplicate) throw conflict("Email atau nomor WhatsApp sudah terdaftar");
      const now = new Date();
      const user = await prisma.user.create({
        data: {
          nama: input.nama, email, noWa, passwordHash, isVerified: false,
          statusAkun: "AKTIF", tncAcceptedAt: now, privacyAcceptedAt: now
        },
        select: { id: true, nama: true, email: true, noWa: true, isVerified: true }
      });
      await this.requestOtp({ no_wa: noWa, tujuan: "REGISTER_USER" });
      return serializeProfile(user);
    }
    const duplicate = await prisma.merchant.findFirst({
      where: { OR: [{ email }, { noWa }], deletedAt: null },
      select: { id: true }
    });
    if (duplicate) throw conflict("Email atau nomor WhatsApp sudah terdaftar");
    const now = new Date();
    const merchant = await prisma.merchant.create({
      data: {
        namaToko: input.nama_toko, alamat: input.alamat, lat: input.lat, lng: input.lng,
        noWa, email, passwordHash, isVerified: false,
        statusToko: "MENUNGGU_VERIFIKASI", tncAcceptedAt: now, privacyAcceptedAt: now
      },
      select: { id: true, namaToko: true, email: true, noWa: true, isVerified: true }
    });
    await this.requestOtp({ no_wa: noWa, tujuan: "REGISTER_MERCHANT" });
    return serializeProfile(merchant);
  }

  async login(input: { actor_type: "USER" | "MERCHANT" | "ADMIN"; email: string; password: string }) {
    const email = normalizeEmail(input.email)!;
    let account: any;
    if (input.actor_type === "USER") {
      account = await prisma.user.findFirst({ where: { email, deletedAt: null } });
    } else if (input.actor_type === "MERCHANT") {
      account = await prisma.merchant.findFirst({ where: { email, deletedAt: null } });
    } else {
      account = await prisma.admin.findFirst({ where: { email, deletedAt: null } });
    }
    if (!account) throw unauthorized("Email atau password salah");
    if (input.actor_type === "ADMIN" && !account.isActive) throw unauthorized("Email atau password salah");
    if (account.lockedUntil && account.lockedUntil > new Date()) throw unauthorized("Email atau password salah");
    const valid = await verifyPassword(input.password, account.passwordHash);
    const settings = await getAuthSettings();
    if (!valid) {
      const attempts = account.failedLoginAttempts + 1;
      const locked = attempts >= settings.login_max_failed_attempts;
      const update = input.actor_type === "USER"
        ? prisma.user.update({ where: { id: account.id }, data: { failedLoginAttempts: attempts, lockedUntil: locked ? new Date(Date.now() + settings.login_lock_minutes * 60_000) : null } })
        : input.actor_type === "MERCHANT"
          ? prisma.merchant.update({ where: { id: account.id }, data: { failedLoginAttempts: attempts, lockedUntil: locked ? new Date(Date.now() + settings.login_lock_minutes * 60_000) : null } })
          : prisma.admin.update({ where: { id: account.id }, data: { failedLoginAttempts: attempts, lockedUntil: locked ? new Date(Date.now() + settings.login_lock_minutes * 60_000) : null } });
      await update;
      throw unauthorized("Email atau password salah");
    }
    const reset = { failedLoginAttempts: 0, lockedUntil: null };
    if (input.actor_type === "USER") await prisma.user.update({ where: { id: account.id }, data: reset });
    if (input.actor_type === "MERCHANT") await prisma.merchant.update({ where: { id: account.id }, data: reset });
    if (input.actor_type === "ADMIN") await prisma.admin.update({ where: { id: account.id }, data: reset });
    if (input.actor_type !== "ADMIN" && !account.isVerified) {
      throw forbidden("Akun belum terverifikasi OTP WhatsApp");
    }
    if (input.actor_type === "USER" && account.statusAkun !== "AKTIF") throw forbidden("Akun pelanggan tidak aktif");
    if (input.actor_type === "MERCHANT" && account.statusToko !== "AKTIF") throw forbidden("Toko belum aktif");

    const role = input.actor_type === "USER" ? "CUSTOMER" : input.actor_type === "MERCHANT" ? "MERCHANT" : account.role;
    const jti = crypto.randomUUID();
    const refreshToken = signRefreshToken({ id: account.id, actorType: input.actor_type, jti });
    await prisma.refreshToken.create({
      data: {
        actorType: input.actor_type,
        ...(input.actor_type === "USER" ? { userId: account.id } : {}),
        ...(input.actor_type === "MERCHANT" ? { merchantId: account.id } : {}),
        ...(input.actor_type === "ADMIN" ? { adminId: account.id } : {}),
        tokenHash: hashOpaqueToken(refreshToken),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60_000)
      }
    });
    logAuthEvent(logger, { event: "LOGIN_SUCCESS", actorType: input.actor_type, actorId: account.id.toString(), success: true });
    const profile = await findActorProfile(input.actor_type, account.id);
    return {
      access_token: signAccessToken({ id: account.id, actorType: input.actor_type, role }),
      refresh_token: refreshToken,
      user: serializeProfile(profile)
    };
  }

  async me(actorType: "USER" | "MERCHANT" | "ADMIN", id: bigint) {
    return serializeProfile(await findActorProfile(actorType, id));
  }

  async logout(refreshToken?: string) {
    if (refreshToken) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: hashOpaqueToken(refreshToken), revokedAt: null },
        data: { revokedAt: new Date() }
      });
    }
    logAuthEvent(logger, { event: "LOGOUT", success: true });
  }

  async refresh(refreshToken: string) {
    let payload: ReturnType<typeof verifyRefreshToken>;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw unauthorized("Sesi tidak valid");
    }
    const row = await prisma.refreshToken.findUnique({
      where: { tokenHash: hashOpaqueToken(refreshToken) }
    });
    if (!row || row.expiresAt <= new Date()) throw unauthorized("Sesi tidak valid");
    if (row.revokedAt) {
      await prisma.refreshToken.updateMany({
        where: { ...(row.userId ? { userId: row.userId } : {}), ...(row.merchantId ? { merchantId: row.merchantId } : {}), ...(row.adminId ? { adminId: row.adminId } : {}), revokedAt: null },
        data: { revokedAt: new Date() }
      });
      throw unauthorized("Sesi tidak valid, silakan login ulang");
    }
    const id = BigInt(payload.sub);
    const actorType = payload.actor_type;
    let role: "CUSTOMER" | "MERCHANT" | "ADMIN" | "SUPER_ADMIN" = "CUSTOMER";
    if (actorType === "MERCHANT") role = "MERCHANT";
    if (actorType === "ADMIN") {
      const admin = await prisma.admin.findFirst({ where: { id, deletedAt: null, isActive: true } });
      if (!admin) throw unauthorized("Sesi tidak valid");
      role = admin.role;
    }
    if (actorType === "USER") {
      const user = await prisma.user.findFirst({ where: { id, deletedAt: null, statusAkun: "AKTIF", isVerified: true } });
      if (!user) throw unauthorized("Sesi tidak valid");
    }
    if (actorType === "MERCHANT") {
      const merchant = await prisma.merchant.findFirst({ where: { id, deletedAt: null, statusToko: "AKTIF", isVerified: true } });
      if (!merchant) throw unauthorized("Sesi tidak valid");
    }

    const newJti = crypto.randomUUID();
    const newRefresh = signRefreshToken({ id, actorType, jti: newJti });
    await prisma.$transaction(async (tx) => {
      await tx.refreshToken.update({ where: { id: row.id }, data: { revokedAt: new Date() } });
      await tx.refreshToken.create({
        data: {
          actorType, userId: row.userId, merchantId: row.merchantId, adminId: row.adminId,
          tokenHash: hashOpaqueToken(newRefresh),
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60_000)
        }
      });
    });
    logAuthEvent(logger, { event: "TOKEN_REFRESHED", actorType, actorId: id.toString(), success: true });
    return {
      access_token: signAccessToken({ id, actorType, role }),
      refresh_token: newRefresh
    };
  }

  async changePassword(id: bigint, actorType: "USER" | "MERCHANT" | "ADMIN", input: { current_password: string; new_password: string }) {
    if (input.current_password === input.new_password) throw badRequest("Password baru harus berbeda");
    const account = actorType === "USER"
      ? await prisma.user.findUnique({ where: { id } })
      : actorType === "MERCHANT"
        ? await prisma.merchant.findUnique({ where: { id } })
        : await prisma.admin.findUnique({ where: { id } });
    if (!account || !(await verifyPassword(input.current_password, account.passwordHash))) throw unauthorized("Password lama salah");
    const passwordHash = await hashPassword(input.new_password);
    await prisma.$transaction(async (tx) => {
      if (actorType === "USER") await tx.user.update({ where: { id }, data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null } });
      if (actorType === "MERCHANT") await tx.merchant.update({ where: { id }, data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null } });
      if (actorType === "ADMIN") await tx.admin.update({ where: { id }, data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null } });
      await tx.refreshToken.updateMany({
        where: actorType === "USER" ? { userId: id, revokedAt: null }
          : actorType === "MERCHANT" ? { merchantId: id, revokedAt: null }
            : { adminId: id, revokedAt: null },
        data: { revokedAt: new Date() }
      });
    });
    logAuthEvent(logger, { event: "PASSWORD_CHANGED", actorType, actorId: id.toString(), success: true });
  }

  async forgotPassword(input: { actor_type: "USER" | "MERCHANT"; no_wa: string; kode_otp: string; new_password: string }) {
    const noWa = normalizePhone(input.no_wa)!;
    const tujuan = input.actor_type === "USER" ? "RESET_PASSWORD_USER" : "RESET_PASSWORD_MERCHANT";
    const otp = await prisma.otpCode.findFirst({
      where: { noWa, tujuan, usedAt: null, invalidatedAt: null },
      orderBy: { createdAt: "desc" }
    });
    if (!otp || otp.expiresAt <= new Date() || !verifyOtpCode(input.kode_otp, otp.kodeHash)) {
      throw unauthorized("OTP atau nomor tidak valid");
    }
    const settings = await getAuthSettings();
    if (otp.attempts >= settings.otp_max_attempts) throw unauthorized("OTP tidak valid");
    const account = input.actor_type === "USER"
      ? await prisma.user.findFirst({ where: { noWa, deletedAt: null } })
      : await prisma.merchant.findFirst({ where: { noWa, deletedAt: null } });
    if (!account) throw unauthorized("OTP atau nomor tidak valid");
    const passwordHash = await hashPassword(input.new_password);
    await prisma.$transaction(async (tx) => {
      await tx.otpCode.update({ where: { id: otp.id }, data: { usedAt: new Date() } });
      if (input.actor_type === "USER") {
        await tx.user.update({ where: { id: account.id }, data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null } });
        await tx.refreshToken.updateMany({ where: { userId: account.id, revokedAt: null }, data: { revokedAt: new Date() } });
      } else {
        await tx.merchant.update({ where: { id: account.id }, data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null } });
        await tx.refreshToken.updateMany({ where: { merchantId: account.id, revokedAt: null }, data: { revokedAt: new Date() } });
      }
    });
    logAuthEvent(logger, { event: "PASSWORD_CHANGED", actorType: input.actor_type, actorId: account.id.toString(), success: true });
  }

  async changePhoneRequest(actorType: "USER" | "MERCHANT", id: bigint, newNoWa: string) {
    const noWa = normalizePhone(newNoWa)!;
    const target = actorType === "USER"
      ? await prisma.user.findFirst({ where: { noWa, deletedAt: null }, select: { id: true } })
      : await prisma.merchant.findFirst({ where: { noWa, deletedAt: null }, select: { id: true } });
    if (target) throw conflict("Nomor WhatsApp sudah digunakan");
    const blacklisted = await prisma.blacklistNumber.findFirst({ where: { noWa, deletedAt: null } });
    if (blacklisted) throw forbidden("Nomor WhatsApp diblokir");
    await this.requestOtp({
      no_wa: noWa,
      tujuan: actorType === "USER" ? "CHANGE_PHONE_USER" : "CHANGE_PHONE_MERCHANT"
    });
  }

  async changePhoneVerify(actorType: "USER" | "MERCHANT", id: bigint, input: { new_no_wa: string; kode_otp: string }) {
    const noWa = normalizePhone(input.new_no_wa)!;
    const tujuan = actorType === "USER" ? "CHANGE_PHONE_USER" : "CHANGE_PHONE_MERCHANT";
    const otp = await prisma.otpCode.findFirst({
      where: { noWa, tujuan, usedAt: null, invalidatedAt: null },
      orderBy: { createdAt: "desc" }
    });
    if (!otp || otp.expiresAt <= new Date() || !verifyOtpCode(input.kode_otp, otp.kodeHash)) {
      throw unauthorized("OTP atau nomor tidak valid");
    }
    await prisma.$transaction(async (tx) => {
      const target = actorType === "USER"
        ? await tx.user.findFirst({ where: { noWa, deletedAt: null }, select: { id: true } })
        : await tx.merchant.findFirst({ where: { noWa, deletedAt: null }, select: { id: true } });
      if (target && target.id !== id) throw conflict("Nomor WhatsApp sudah digunakan");
      await tx.otpCode.update({ where: { id: otp.id }, data: { usedAt: new Date() } });
      if (actorType === "USER") await tx.user.update({ where: { id }, data: { noWa } });
      else await tx.merchant.update({ where: { id }, data: { noWa } });
    });
    logAuthEvent(logger, { event: "PHONE_CHANGED", actorType, actorId: id.toString(), success: true });
  }
}
