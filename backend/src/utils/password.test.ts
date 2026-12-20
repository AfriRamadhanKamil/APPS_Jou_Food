import { describe, expect, it } from "vitest";
import { strongPasswordSchema } from "./password";

describe("strongPasswordSchema", () => {
  it("rejects weak passwords", () => {
    expect(strongPasswordSchema.safeParse("password123").success).toBe(false);
    expect(strongPasswordSchema.safeParse("12345678").success).toBe(false);
  });

  it("accepts a strong password", () => {
    expect(strongPasswordSchema.safeParse("JouFood123!").success).toBe(true);
  });
});
