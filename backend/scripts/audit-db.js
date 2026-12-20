const mysql = require("mysql2/promise");

async function main() {
  const connection = await mysql.createConnection({
    host: process.env.MYSQL_HOST || "127.0.0.1",
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || "root",
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE || "joufood_v1_dev",
    timezone: "Z"
  });

  const [variables] = await connection.query(
    "SELECT @@GLOBAL.time_zone AS global_tz, @@SESSION.time_zone AS session_tz, @@version AS version"
  );
  console.log(variables);

  const [floatColumns] = await connection.query(
    "SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND DATA_TYPE IN ('float', 'double')"
  );
  console.log("FLOAT/DOUBLE:", floatColumns.length);

  const [tables] = await connection.query(
    "SELECT TABLE_NAME, ENGINE, TABLE_COLLATION FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' AND TABLE_NAME != '_prisma_migrations'"
  );
  console.log("TABLES:", tables.length);
  console.log("ENGINE/COLLATION:", tables.every((row) =>
    row.ENGINE === "InnoDB" && row.TABLE_COLLATION === "utf8mb4_unicode_ci"
  ) ? "OK" : "CHECK");

  const [settings] = await connection.query("SELECT COUNT(*) AS n FROM system_settings");
  const [categories] = await connection.query("SELECT COUNT(*) AS n FROM categories");
  console.log("SETTINGS/CATEGORIES:", settings[0].n, categories[0].n);

  const explainQueries = [
    ["merchant status", "EXPLAIN SELECT id, faktur_code, status, created_at FROM orders WHERE merchant_id = 1 AND status = 'MENUNGGU_KONFIRMASI' ORDER BY created_at DESC"],
    ["user history", "EXPLAIN SELECT id, faktur_code, status, created_at FROM orders WHERE user_id = 1 ORDER BY created_at DESC"],
    ["menus merchant", "EXPLAIN SELECT id, nama, harga FROM menus WHERE merchant_id = 1 AND is_active = 1 AND deleted_at IS NULL"],
    ["timer cron", "EXPLAIN SELECT id FROM orders WHERE status = 'DRAFT_TIMER_30S' AND expires_at <= UTC_TIMESTAMP()"],
    ["refund queue", "EXPLAIN SELECT id FROM orders WHERE refund_status = 'MENUNGGU_REFUND' AND refund_deadline_at <= UTC_TIMESTAMP()"]
  ];
  for (const [label, sql] of explainQueries) {
    const [rows] = await connection.query(sql);
    console.log(label + ":", rows.map((row) => row.key || "(none)").join(","));
  }

  await connection.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
