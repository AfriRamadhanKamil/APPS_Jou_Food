import { prisma } from "./db";

const authDefaults = {
  otp_expiry_minutes: 5,
  otp_max_attempts: 3,
  otp_resend_cooldown_seconds: 60,
  otp_max_per_hour: 3,
  login_max_failed_attempts: 5,
  login_lock_minutes: 15
};

export type AuthSettings = typeof authDefaults;

export async function getSystemSettings(keys: string[]) {
  const rows = await prisma.systemSetting.findMany({
    where: { kunci: { in: keys } },
    select: { kunci: true, nilai: true, tipeData: true }
  });
  return Object.fromEntries(rows.map((row) => [row.kunci, row.nilai]));
}

export async function getAuthSettings(): Promise<AuthSettings> {
  const keys = Object.keys(authDefaults);
  const rows = await prisma.systemSetting.findMany({
    where: { kunci: { in: keys } },
    select: { kunci: true, nilai: true }
  });
  const result = { ...authDefaults };
  for (const row of rows) {
    const key = row.kunci as keyof AuthSettings;
    if (key in result) result[key] = Number(row.nilai);
  }
  return result;
}
