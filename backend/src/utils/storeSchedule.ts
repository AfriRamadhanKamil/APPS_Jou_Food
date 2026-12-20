interface MerchantSchedule {
  statusToko: "MENUNGGU_VERIFIKASI" | "AKTIF" | "DITOLAK" | "DITANGGUHKAN";
  isOpenManual: boolean;
  autoScheduleEnabled: boolean;
  jamBuka: string | null;
  jamTutup: string | null;
}

function toWibTime(nowUtc: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(nowUtc);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

export function isMerchantOpenNow(merchant: MerchantSchedule, nowUtc = new Date()) {
  if (merchant.statusToko !== "AKTIF") return false;
  if (!merchant.autoScheduleEnabled) return merchant.isOpenManual;
  if (!merchant.jamBuka || !merchant.jamTutup) return merchant.isOpenManual;

  const [openHour, openMinute] = merchant.jamBuka.split(":").map(Number);
  const [closeHour, closeMinute] = merchant.jamTutup.split(":").map(Number);
  const open = openHour * 60 + openMinute;
  const close = closeHour * 60 + closeMinute;
  const now = toWibTime(nowUtc);

  if (close > open) return now >= open && now < close;
  if (close < open) return now >= open || now < close;
  return now >= open;
}
