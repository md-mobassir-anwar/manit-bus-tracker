import "dotenv/config";
import mysql from "mysql2/promise";

const host = process.env.DB_HOST || "127.0.0.1";
const isLocalHost = host === "localhost" || host === "127.0.0.1";

export const pool = mysql.createPool({
  host,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "manit_bus",
  ...(isLocalHost ? { allowPublicKeyRetrieval: true } : {}),
  waitForConnections: true,
  connectionLimit: 10,
});

export async function testDbConnection() {
  const conn = await pool.getConnection();
  try {
    await conn.query("SELECT 1");
  } finally {
    conn.release();
  }
}
