import { NextFunction, Request, Response } from "express";
import { AuthService } from "./auth.service";
import { IOtpProvider } from "./otp.provider";
import { sendSuccess } from "../../utils/response";
import { env } from "../../config/env";

export function createAuthController(otpProvider: IOtpProvider) {
  const service = new AuthService(otpProvider);

  function isWeb(req: Request, actorType?: string) {
    return req.headers["x-client-type"] === "web" || actorType === "ADMIN";
  }

  function setRefreshCookie(res: Response, refreshToken: string) {
    res.cookie("refresh_token", refreshToken, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/api/v1/auth",
      maxAge: 7 * 24 * 60 * 60_000
    });
  }

  return {
    register: async (req: Request, res: Response, next: NextFunction) => {
      try { sendSuccess(res, 201, "Registrasi berhasil", await service.register(req.body)); }
      catch (error) { next(error); }
    },
    requestOtp: async (req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await service.requestOtp(req.body, req.ip);
        sendSuccess(res, 200, result.sent ? "Kode OTP telah dikirim ke WhatsApp" : "Jika nomor terdaftar, kode OTP telah dikirim", {});
      } catch (error) { next(error); }
    },
    verifyOtp: async (req: Request, res: Response, next: NextFunction) => {
      try { sendSuccess(res, 200, "OTP berhasil diverifikasi", await service.verifyOtp(req.body)); }
      catch (error) { next(error); }
    },
    login: async (req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await service.login(req.body);
        if (isWeb(req, req.body.actor_type)) {
          setRefreshCookie(res, result.refresh_token);
          sendSuccess(res, 200, "Login berhasil", { access_token: result.access_token, user: result.user });
        } else {
          sendSuccess(res, 200, "Login berhasil", result);
        }
      } catch (error) { next(error); }
    },
    refresh: async (req: Request, res: Response, next: NextFunction) => {
      try {
        const refreshToken = req.cookies?.refresh_token ?? req.body?.refresh_token;
        if (!refreshToken) return sendSuccess(res, 401, "Sesi tidak valid", {});
        const result = await service.refresh(refreshToken);
        if (isWeb(req)) setRefreshCookie(res, result.refresh_token);
        sendSuccess(res, 200, "Token diperbarui", isWeb(req)
          ? { access_token: result.access_token }
          : result);
      } catch (error) { next(error); }
    },
    logout: async (req: Request, res: Response, next: NextFunction) => {
      try {
        const refreshToken = req.cookies?.refresh_token ?? req.body?.refresh_token;
        await service.logout(refreshToken);
        if (isWeb(req)) res.clearCookie("refresh_token", {
          path: "/api/v1/auth", httpOnly: true, sameSite: "strict",
          secure: env.NODE_ENV === "production"
        });
        sendSuccess(res, 200, "Logout berhasil", {});
      } catch (error) { next(error); }
    },
    me: async (req: Request, res: Response, next: NextFunction) => {
      try {
        if (!req.auth) throw new Error("Autentikasi diperlukan");
        sendSuccess(res, 200, "Profil aktor", await service.me(req.auth.actorType, req.auth.id));
      } catch (error) { next(error); }
    },
    forgotPassword: async (req: Request, res: Response, next: NextFunction) => {
      try {
        await service.forgotPassword(req.body);
        sendSuccess(res, 200, "Password berhasil diperbarui", {});
      } catch (error) { next(error); }
    },
    changePassword: async (req: Request, res: Response, next: NextFunction) => {
      try {
        if (!req.auth) throw new Error("Autentikasi diperlukan");
        await service.changePassword(req.auth.id, req.auth.actorType, req.body);
        sendSuccess(res, 200, "Password berhasil diubah", {});
      } catch (error) { next(error); }
    },
    changePhoneRequest: async (req: Request, res: Response, next: NextFunction) => {
      try {
        if (!req.auth) throw new Error("Autentikasi diperlukan");
        await service.changePhoneRequest(req.auth.actorType === "USER" ? "USER" : "MERCHANT", req.auth.id, req.body.new_no_wa);
        sendSuccess(res, 200, "Kode OTP telah dikirim", {});
      } catch (error) { next(error); }
    },
    changePhoneVerify: async (req: Request, res: Response, next: NextFunction) => {
      try {
        if (!req.auth) throw new Error("Autentikasi diperlukan");
        await service.changePhoneVerify(req.auth.actorType === "USER" ? "USER" : "MERCHANT", req.auth.id, req.body);
        sendSuccess(res, 200, "Nomor WhatsApp berhasil diubah", {});
      } catch (error) { next(error); }
    }
  };
}
