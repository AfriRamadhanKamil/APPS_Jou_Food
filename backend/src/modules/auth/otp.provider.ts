import { env } from "../../config/env";

export type OtpTujuan =
  "REGISTER_USER" | "REGISTER_MERCHANT" | "CHANGE_PHONE_USER" |
  "CHANGE_PHONE_MERCHANT" | "RESET_PASSWORD_USER" | "RESET_PASSWORD_MERCHANT";

export interface IOtpProvider {
  sendOtp(noWa: string, code: string, tujuan: OtpTujuan): Promise<void>;
}

export const mockOtpSent: Array<{ noWa: string; code: string; tujuan: OtpTujuan }> = [];

export class MockOtpProvider implements IOtpProvider {
  readonly sent: Array<{ noWa: string; code: string; tujuan: OtpTujuan }> = [];

  async sendOtp(noWa: string, code: string, tujuan: OtpTujuan) {
    if (env.NODE_ENV === "production") throw new Error("Mock OTP tidak boleh digunakan di production");
    this.sent.push({ noWa, code, tujuan });
    mockOtpSent.push({ noWa, code, tujuan });
  }
}

export class WebhookOtpProvider implements IOtpProvider {
  async sendOtp(noWa: string, code: string, tujuan: OtpTujuan) {
    if (!env.WA_OTP_API_URL || !env.WA_OTP_API_KEY) {
      throw new Error("Konfigurasi gateway OTP belum lengkap");
    }
    const response = await fetch(env.WA_OTP_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.WA_OTP_API_KEY}` },
      body: JSON.stringify({ no_wa: noWa, kode_otp: code, tujuan })
    });
    if (!response.ok) throw new Error("Gateway OTP gagal mengirim kode");
  }
}

export function createOtpProvider(): IOtpProvider {
  return env.OTP_PROVIDER === "webhook" ? new WebhookOtpProvider() : new MockOtpProvider();
}
