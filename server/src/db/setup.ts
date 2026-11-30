import mysql from "mysql2/promise";
import { SETUP_SQL } from "./setup-sql.js";

/**
 * First-boot database setup.
 *
 * The production DATABASE_URL originally pointed at TiDB's `sys` system
 * database, so the app tables never existed. Once DATABASE_URL points at
 * the application database, this runs on startup: it creates the database
 * if needed, then creates tables and seed data only when the `users`
 * table is missing. It is a no-op on every later boot.
 */
export async function ensureDatabaseSetup(): Promise<void> {
  const connectionString =
    process.env.DATABASE_URL ||
    "mysql://root:password@localhost:3306/jackson_tax_service";

  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    console.error("Database setup skipped: DATABASE_URL is not a valid URL");
    return;
  }

  const dbName = url.pathname.replace(/^\//, "");
  if (!dbName || dbName === "sys") {
    console.log(
      `Database setup skipped: DATABASE_URL points at '${dbName || "(none)"}', not the application database`
    );
    return;
  }

  try {
    // TiDB Cloud requires TLS; enable it for any non-local host.
    const useSsl =
      url.hostname !== "localhost" && url.hostname !== "127.0.0.1";
    const sslOpt = useSsl
      ? { ssl: { minVersion: "TLSv1.2" as const, rejectUnauthorized: true } }
      : {};

    // Connect without a database selected so we can create it if missing.
    const rootUrl = new URL(connectionString);
    rootUrl.pathname = "/";
    const rootConn = await mysql.createConnection({
      uri: rootUrl.toString(),
      multipleStatements: true,
      ...sslOpt,
    });
    await rootConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName.replace(/`/g, "")}\``
    );
    await rootConn.end();

    const conn = await mysql.createConnection({
      uri: connectionString,
      multipleStatements: true,
      ...sslOpt,
    });
    const [rows] = await conn.query(
      "SELECT COUNT(*) AS c FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'users'"
    );
    const count = (rows as Array<{ c: number }>)[0]?.c ?? 0;
    if (count === 0) {
      console.log("Database setup: creating tables and seed data...");
      await conn.query(SETUP_SQL);
      console.log("Database setup complete");
    } else {
      console.log("Database setup: tables already exist, skipping");
    }
    await conn.end();
  } catch (err) {
    console.error("Database setup failed (continuing startup):", err);
  }
}
