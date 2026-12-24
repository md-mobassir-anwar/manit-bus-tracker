import { pool, testDbConnection } from "../config/db.js";

try {
  await testDbConnection();
  console.log("MySQL connection OK");
  await pool.end();
  process.exit(0);
} catch (err) {
  console.error("MySQL connection failed:", err instanceof Error ? err.message : err);
  await pool.end().catch(() => {});
  process.exit(1);
}
