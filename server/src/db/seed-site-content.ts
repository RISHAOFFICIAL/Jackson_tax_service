import "dotenv/config";
import { createDbConnection, getDb } from "./index.js";
import { ensureSiteContentSchema, seedSiteContent } from "./site-content.js";

/**
 * One-time CMS seed (safe to run repeatedly).
 *
 * Creates the siteContent table and the new services columns if missing,
 * inserts the default content keys (never overwrites existing values),
 * and syncs the four service rows to the live page copy only while they
 * still hold the old seed copy. Run at deploy with:
 *
 *   npm run cms:seed
 *
 * The same steps also run automatically on server startup (db/setup.ts),
 * so this script is only needed if you want to seed without restarting.
 */
async function main() {
  await createDbConnection();
  const db = getDb();
  await ensureSiteContentSchema(db);
  const result = await seedSiteContent(db);
  console.log("Site content ready:", result);
  process.exit(0);
}

main().catch((err) => {
  console.error("CMS seed failed:", err);
  process.exit(1);
});
