import { Prisma } from "@prisma/client";

export function serializeBigIntAndDecimal(value: unknown): unknown {
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Prisma.Decimal) return value.toNumber();
  if (Array.isArray(value)) return value.map(serializeBigIntAndDecimal);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, serializeBigIntAndDecimal(item)])
    );
  }
  return value;
}
