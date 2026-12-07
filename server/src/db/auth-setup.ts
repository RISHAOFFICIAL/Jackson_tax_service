import { sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as schema from "./schema.js";

/**
 * Auth setup that runs on every boot (called from db/setup.ts).
 *
 * Both steps are idempotent and never fail startup:
 *  - ensurePasswordResetsSchema: creates the passwordResets table if
 *    it does not exist yet (forgot-password tokens).
 *  - ensureRishaAdmin: promotes the one account for
 *    erishasmith0723@gmail.com to admin (and approved). No-op when no
 *    such account exists, and touches ONLY that email. It never changes
 *    any password and never touches any other account.
 */

type Db = MySql2Database<typeof schema>;

// The site owner's account. Promoted to admin on every boot so the
// account she registered herself gets admin access without sharing
// the client's admin login.
const OWNER_EMAIL = "erishasmith0723@gmail.com";

export async function ensurePasswordResetsSchema(db: Db): Promise<void> {
  await db.execute(
    sql.raw(
      "CREATE TABLE IF NOT EXISTS `passwordResets` (" +
        "`id` int NOT NULL AUTO_INCREMENT, " +
        "`userId` int NOT NULL, " +
        "`tokenHash` varchar(128) NOT NULL, " +
        "`expiresAt` timestamp NOT NULL, " +
        "`usedAt` timestamp NULL, " +
        "`createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, " +
        "PRIMARY KEY (`id`), " +
        "UNIQUE KEY `passwordResets_tokenHash_unique` (`tokenHash`), " +
        "KEY `reset_token_hash_idx` (`tokenHash`), " +
        "KEY `reset_user_idx` (`userId`), " +
        "CONSTRAINT `passwordResets_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE" +
        ")"
    )
  );
}

export async function ensureRishaAdmin(db: Db): Promise<void> {
  const result = await db.execute(
    sql`UPDATE \`users\` SET \`role\` = 'admin', \`studentApprovalStatus\` = 'approved' WHERE \`email\` = ${OWNER_EMAIL} AND \`role\` <> 'admin'`
  );
  // mysql2 OkPacket reports changed rows as affectedRows.
  const changed = (result as unknown as { affectedRows?: number })?.affectedRows ?? 0;
  if (changed > 0) {
    console.log(`Auth setup: promoted ${OWNER_EMAIL} to admin`);
  }
}
