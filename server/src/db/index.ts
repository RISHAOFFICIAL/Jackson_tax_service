import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema.js";

let db: MySql2Database<typeof schema> | null = null;
let pool: mysql.Pool | null = null;

export async function createDbConnection() {
  const connectionString = process.env.DATABASE_URL || "mysql://root:password@localhost:3306/jackson_tax_service";

  // Use connection pool for production, simple connection for development
  const isProd = process.env.NODE_ENV === "production";

  if (isProd) {
    // TiDB Cloud (and most hosted MySQL) requires TLS; enable it for any
    // non-local host so queries do not fail with "insecure transport".
    let useSsl = false;
    try {
      const host = new URL(connectionString).hostname;
      useSsl = host !== "localhost" && host !== "127.0.0.1";
    } catch {
      useSsl = false;
    }
    pool = mysql.createPool({
      uri: connectionString,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
      ...(useSsl ? { ssl: { minVersion: "TLSv1.2" as const, rejectUnauthorized: true } } : {}),
    });
    db = drizzle(pool, { schema, mode: "default" });
  } else {
    const connection = await mysql.createConnection(connectionString);
    db = drizzle(connection, { schema, mode: "default" });
  }

  return db;
}

export function getDb() {
  if (!db) {
    throw new Error("Database not initialized. Call createDbConnection() first.");
  }
  return db;
}

export async function closeDbConnection() {
  if (pool) {
    await pool.end();
  }
}

export { schema };