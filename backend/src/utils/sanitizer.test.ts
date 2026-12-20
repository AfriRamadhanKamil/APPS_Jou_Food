import { describe, expect, it } from "vitest";
import { normalizeEmail, normalizePhone } from "./sanitizer";

describe("sanitizer", () => {
  it("normalizes email", () => {
    expect(normalizeEmail("  ADMIN@Example.COM ")).toBe("admin@example.com");
  });

  it("normalizes Indonesian phone", () => {
    expect(normalizePhone("081234567890")).toBe("+6281234567890");
    expect(normalizePhone("6281234567890")).toBe("+6281234567890");
    expect(normalizePhone("+6281234567890")).toBe("+6281234567890");
  });
});
