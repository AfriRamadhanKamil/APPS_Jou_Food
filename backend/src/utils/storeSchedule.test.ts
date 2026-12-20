import { describe, expect, it } from "vitest";
import { isMerchantOpenNow } from "./storeSchedule";

const merchant = {
  statusToko: "AKTIF" as const,
  isOpenManual: false,
  autoScheduleEnabled: true,
  jamBuka: "18:00",
  jamTutup: "02:00"
};

describe("isMerchantOpenNow", () => {
  it("supports overnight schedules", () => {
    expect(isMerchantOpenNow(merchant, new Date("2026-12-20T16:30:00Z"))).toBe(true); // 23:30 WIB
    expect(isMerchantOpenNow(merchant, new Date("2026-12-20T18:00:00Z"))).toBe(true); // 01:00 WIB
    expect(isMerchantOpenNow(merchant, new Date("2026-12-20T20:00:00Z"))).toBe(false); // 03:00 WIB
  });
});
