import mysql from "mysql2/promise";
import { SETUP_SQL } from "./setup-sql.js";
import { getDb } from "./index.js";
import { ensureSiteContentSchema, seedSiteContent } from "./site-content.js";
import { ensurePasswordResetsSchema, ensureRishaAdmin } from "./auth-setup.js";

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

  // CMS tables and seed data. Idempotent: creates the siteContent table
  // and new services columns if missing, inserts default content keys
  // without overwriting existing values, and syncs the four service rows
  // to the live page copy only while they still hold the old seed copy.
  // Runs on every boot so an existing database picks up the CMS on the
  // next restart after deploy. Never fails startup.
  try {
    const db = getDb();
    await ensureSiteContentSchema(db);
    const result = await seedSiteContent(db);
    if (result.servicesSynced.length > 0) {
      console.log("Site content setup: services synced to live copy:", result.servicesSynced.join(", "));
    }
    if (result.servicesSkipped.length > 0) {
      console.log("Site content setup: services left untouched (already edited):", result.servicesSkipped.join(", "));
    }
  } catch (err) {
    console.error("Site content setup failed (continuing startup):", err);
  }

  // Auth tables and owner admin. Idempotent, runs on every boot:
  // creates the passwordResets table if missing (forgot-password
  // tokens) and promotes the owner's account to admin if it exists.
  // Never fails startup.
  try {
    const db = getDb();
    await ensurePasswordResetsSchema(db);
    await ensureRishaAdmin(db);
  } catch (err) {
    console.error("Auth setup failed (continuing startup):", err);
  }
}
