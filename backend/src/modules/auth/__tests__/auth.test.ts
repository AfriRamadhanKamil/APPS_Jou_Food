import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "../../../app";
import { prisma } from "../../../config/db";
import { hashPassword } from "../../../utils/password";
import { mockOtpSent } from "../otp.provider";

describe("Auth security endpoints", () => {
  beforeAll(async () => {
    await prisma.user.deleteMany({
      where: { OR: [{ email: { startsWith: "auth-test-" } }, { noWa: "+6281234567890" }] }
    });
    await prisma.otpCode.deleteMany({ where: { noWa: "+6281234567890" } });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { OR: [{ email: { startsWith: "auth-test-" } }, { noWa: "+6281234567890" }] }
    });
    await prisma.otpCode.deleteMany({ where: { noWa: "+6281234567890" } });
  });

  it("rejects registration with ADMIN actor type", async () => {
    const response = await request(app).post("/api/v1/auth/register")
      .send({ actor_type: "ADMIN", email: "admin@test.local", password: "JouFood123!" });
    expect(response.status).toBe(422);
  });

  it("rejects unknown-field payloads", async () => {
    const response = await request(app).post("/api/v1/auth/register")
      .send({
        actor_type: "USER", nama: "Auth Test", email: "auth-test@example.local",
        no_wa: "081234567890", password: "JouFood123!",
        accept_tnc: true, accept_privacy: true, is_admin: true
      });
    expect(response.status).toBe(422);
  });

  it("registers a user and never exposes password hash", async () => {
    const response = await request(app).post("/api/v1/auth/register")
      .set("X-Client-Type", "mobile")
      .send({
        actor_type: "USER", nama: "Auth Test", email: "auth-test@example.local",
        no_wa: "081234567890", password: "JouFood123!",
        accept_tnc: true, accept_privacy: true
      });
    expect(response.status).toBe(201);
    expect(JSON.stringify(response.body)).not.toContain("passwordHash");
  });

  it("blocks login when password is wrong and account is unverified", async () => {
    await prisma.user.upsert({
      where: { email: "auth-test-login@example.local" },
      update: {},
      create: {
        nama: "Auth Login", email: "auth-test-login@example.local", noWa: "+628123456799",
        passwordHash: await hashPassword("JouFood123!"), isVerified: false,
        tncAcceptedAt: new Date(), privacyAcceptedAt: new Date()
      }
    });
    const wrong = await request(app).post("/api/v1/auth/login")
      .send({ actor_type: "USER", email: "auth-test-login@example.local", password: "WrongPassword123!" });
    expect(wrong.status).toBe(401);
    expect(wrong.body.message).toBe("Email atau password salah");

    await prisma.user.update({
      where: { email: "auth-test-login@example.local" },
      data: { isVerified: true }
    });
    const login = await request(app).post("/api/v1/auth/login")
      .set("X-Client-Type", "mobile")
      .send({ actor_type: "USER", email: "auth-test-login@example.local", password: "JouFood123!" });
    expect(login.status).toBe(200);
    expect(login.body.data.access_token).toBeTruthy();
    expect(login.body.data.refresh_token).toBeTruthy();
  });

  it("uses HttpOnly cookie for web login", async () => {
    const login = await request(app).post("/api/v1/auth/login")
      .set("X-Client-Type", "web")
      .send({ actor_type: "USER", email: "auth-test-login@example.local", password: "JouFood123!" });
    expect(login.status).toBe(200);
    const cookies = Array.isArray(login.headers["set-cookie"])
      ? login.headers["set-cookie"].join(";")
      : String(login.headers["set-cookie"] ?? "");
    expect(cookies).toContain("HttpOnly");
    expect(cookies).toContain("SameSite=Strict");
    expect(JSON.stringify(login.body)).not.toContain("refresh_token");
  });

  it("returns 401 without bearer token for /me", async () => {
    const response = await request(app).get("/api/v1/auth/me");
    expect(response.status).toBe(401);
  });

  it("verifies OTP and refreshes and revokes refresh tokens", async () => {
    mockOtpSent.length = 0;
    await prisma.otpCode.deleteMany({ where: { noWa: "+6281234567890", tujuan: "REGISTER_USER" } });
    await request(app).post("/api/v1/auth/otp/request")
      .send({ no_wa: "081234567890", tujuan: "REGISTER_USER" });
    const sent = mockOtpSent.find((entry) => entry.noWa === "+6281234567890" && entry.tujuan === "REGISTER_USER");
    expect(sent).toBeTruthy();
    if (!sent) return;
    const verified = await request(app).post("/api/v1/auth/otp/verify")
      .send({ no_wa: "081234567890", tujuan: "REGISTER_USER", kode_otp: sent.code });
    expect(verified.status).toBe(200);

    const login = await request(app).post("/api/v1/auth/login")
      .set("X-Client-Type", "mobile")
      .send({ actor_type: "USER", email: "auth-test@example.local", password: "JouFood123!" });
    expect(login.status).toBe(200);
    const refreshToken = login.body.data.refresh_token;
    const accessToken = login.body.data.access_token;

    const me = await request(app).get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(me.status).toBe(200);
    expect(JSON.stringify(me.body)).not.toContain("passwordHash");

    const refreshed = await request(app).post("/api/v1/auth/refresh")
      .set("X-Client-Type", "mobile")
      .send({ refresh_token: refreshToken });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.refresh_token).toBeTruthy();

    const reused = await request(app).post("/api/v1/auth/refresh")
      .set("X-Client-Type", "mobile")
      .send({ refresh_token: refreshToken });
    expect(reused.status).toBe(401);
  });
});
