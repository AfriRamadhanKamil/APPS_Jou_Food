import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.TEST_DATABASE_URL ??
        "mysql://root@127.0.0.1:3306/joufood_v1_test?timezone=Z"
    }
  }
});

describe("JouFood database integration", () => {
  beforeAll(async () => {
    await prisma.$executeRaw`SELECT 1`;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("has no FLOAT or DOUBLE financial/GPS columns", async () => {
    const rows = await prisma.$queryRaw<Array<{ TABLE_NAME: string; COLUMN_NAME: string }>>`
      SELECT TABLE_NAME, COLUMN_NAME
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND DATA_TYPE IN ('float', 'double')
    `;
    expect(rows).toHaveLength(0);
  });

  it("uses InnoDB for all JouFood tables", async () => {
    const rows = await prisma.$queryRaw<Array<{ table_name: string; engine: string }>>`
      SELECT TABLE_NAME AS table_name, ENGINE AS engine
      FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'
        AND TABLE_NAME != '_prisma_migrations'
    `;
    expect(rows.length).toBe(20);
    expect(rows.every((row) => row.engine === "InnoDB")).toBe(true);
  });
});
