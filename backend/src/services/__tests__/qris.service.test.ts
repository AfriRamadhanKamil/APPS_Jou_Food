import { describe, expect, it } from "vitest";
import { computeCrc16Ccitt, parseTlv, validateStaticQris, generateNominalQris } from "../qris.service";

function tlv(tag: string, value: string) {
  return `${tag}${value.length.toString().padStart(2, "0")}${value}`;
}

function buildStaticQris() {
  let payload =
    tlv("00", "01") +
    tlv("01", "11") +
    tlv("26", "001234567890") +
    tlv("52", "5812") +
    tlv("53", "360") +
    tlv("58", "ID");
  payload += "6304";
  return payload + computeCrc16Ccitt(payload);
}

describe("QRIS EMVCo service", () => {
  it("validates static QRIS with valid CRC", () => {
    const raw = buildStaticQris();
    expect(validateStaticQris(raw)).toBe(true);
  });

  it("rejects incorrect CRC and dynamic QRIS", () => {
    const raw = buildStaticQris();
    expect(() => validateStaticQris(`${raw.slice(0, -4)}0000`)).toThrow();
    const dynamic = raw.replace(tlv("01", "11"), tlv("01", "12"));
    expect(() => validateStaticQris(dynamic)).toThrow();
  });

  it("generates nominal QRIS and preserves merchant tags", () => {
    const raw = buildStaticQris();
    const nominal = generateNominalQris(raw, 25000n);
    const tlvMap = parseTlv(nominal);
    expect(tlvMap["01"]).toBe("12");
    expect(tlvMap["54"]).toBe("25000");
    expect(tlvMap["26"]).toBe("001234567890");
    expect(tlvMap["63"]).toBe(computeCrc16Ccitt(nominal.slice(0, -8) + "6304"));
  });
});
