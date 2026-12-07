import { sql, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as schema from "./schema.js";

/**
 * Site content CMS: shared data and setup.
 *
 * The values below are the CURRENT LIVE COPY taken from the public pages
 * (Home.tsx, Services.tsx, Contact.tsx, Footer.tsx). They are the fallback
 * and the seed, so switching the pages to database reads changes nothing
 * visible. NOTE: the live copy itself contains an em dash and an en dash
 * (hero subtext, office hours). They are reproduced verbatim on purpose;
 * editing them is an admin decision, not something this CMS does silently.
 *
 * Two entry points use this module:
 *  - server startup (db/setup.ts): runs on every boot, idempotent.
 *  - `npm run cms:seed` (db/seed-site-content.ts): run once at deploy.
 * Both are safe to run repeatedly: site_content values are never
 * overwritten once a row exists, and service rows are only updated while
 * they still hold the old seed copy (see OLD_SEED_DESCRIPTIONS).
 */

export interface SiteContentDefault {
  key: string;
  value: string;
  label: string;
}

export const SITE_CONTENT_DEFAULTS: SiteContentDefault[] = [
  { key: "hero.badge", value: "Serving Metro Detroit since 2020", label: "Homepage hero badge" },
  { key: "hero.headingLine1", value: "Taxes done right,", label: "Homepage hero heading, first line" },
  { key: "hero.headingLine2", value: "without the stress.", label: "Homepage hero heading, second line" },
  {
    key: "hero.subtext",
    value:
      "Expert tax preparation and year-round bookkeeping for individuals and businesses in Ferndale, Michigan — and clients everywhere, virtually.",
    label: "Homepage hero subtext",
  },
  { key: "contact.phone", value: "313-427-4856", label: "Contact phone" },
  { key: "contact.email", value: "ajackstaxservice@gmail.com", label: "Contact email" },
  { key: "contact.addressLine1", value: "1938 Burdette", label: "Office address, line 1" },
  { key: "contact.addressLine2", value: "Ferndale, MI 48220", label: "Office address, line 2" },
  { key: "contact.hours", value: "Mon–Fri, 9 AM – 5 PM", label: "Office hours" },
  { key: "announcement.text", value: "", label: "Announcement banner text (empty hides it)" },
  { key: "announcement.enabled", value: "false", label: "Announcement banner on (true or false)" },
];

export const SITE_CONTENT_KEY_SET = new Set(SITE_CONTENT_DEFAULTS.map((d) => d.key));

export interface ServiceLiveCopy {
  title: string;
  description: string;
  descriptionLong: string;
  tagline: string;
  icon: string;
  features: string[];
  details: string[];
  pricing: string;
  orderIndex: number;
  link: string | null;
  linkLabel: string | null;
  highlight: boolean;
}

// Live copy of the four services, merged from the homepage cards
// (description, features) and the Services page (descriptionLong,
// tagline, details). Prices, icons, links, and highlight match the pages.
export const SERVICE_LIVE_COPY: ServiceLiveCopy[] = [
  {
    title: "Individual Tax Returns",
    description: "W-2 employees and 1099 contractors. Every deduction you deserve, none you don't.",
    descriptionLong:
      "Comprehensive preparation that finds every deduction and credit you're entitled to — nothing left on the table.",
    tagline: "For W-2 employees and 1099 contractors",
    icon: "FileText",
    features: ["W-2 & 1099 filing", "Self-employment income", "Deduction optimization"],
    details: [
      "W-2 and 1099 income reporting",
      "Self-employment and gig income",
      "Itemized vs. standard deduction analysis",
      "Child tax, education, and dependent credits",
      "Michigan and multi-state returns",
      "E-filing with direct deposit",
    ],
    pricing: "Starting at $150",
    orderIndex: 1,
    link: null,
    linkLabel: null,
    highlight: false,
  },
  {
    title: "Business Taxes",
    description: "LLCs, S-corps, and partnerships. Stay compliant and keep more of what you earn.",
    descriptionLong:
      "Full-service business tax preparation and planning that keeps you compliant and keeps more money in the business.",
    tagline: "For LLCs, corporations, and partnerships",
    icon: "Building2",
    features: ["Entity returns (1120, 1120-S, 1065)", "Quarterly estimates", "Year-round planning"],
    details: [
      "LLC, S-corp (1120-S), C-corp (1120), and partnership (1065) returns",
      "Quarterly estimated tax planning",
      "Business deduction maximization",
      "Payroll tax compliance",
      "Entity structure guidance",
      "Year-round advisory access",
    ],
    pricing: "Starting at $350",
    orderIndex: 2,
    link: null,
    linkLabel: null,
    highlight: false,
  },
  {
    title: "Monthly Bookkeeping",
    description: "Clean books every month, tax-ready year end.",
    descriptionLong:
      "Clean books every month, so you always know what you made — and tax time is a folder, not a shoebox.",
    tagline: "Monthly bookkeeping, handled for you",
    icon: "BookOpen",
    features: ["Monthly reconciliation", "Expense tracking", "Simple monthly reports"],
    details: [
      "Monthly bank and card reconciliation",
      "Expense categorization and tracking",
      "P&L, balance sheet, and cash flow reports",
      "Receipt capture and organization",
      "Automatic invoice reminders",
      "Tax-ready records at year end",
    ],
    pricing: "From $299/month",
    orderIndex: 3,
    link: "/bookkeeping",
    linkLabel: "See bookkeeping plans",
    highlight: true,
  },
  {
    title: "Rapid Refunds",
    description: "Up to $7,000 advanced the same day your return is accepted.",
    descriptionLong:
      "Get up to $7,000 advanced the same day your return is accepted. No waiting weeks for the IRS.",
    tagline: "Your money, same day",
    icon: "Zap",
    features: ["Same-day advance", "Direct deposit", "Terms and eligibility apply"],
    details: [
      "Same-day advance up to $7,000",
      "Based on your expected refund",
      "Direct deposit to your bank",
      "Transparent terms, no hidden fees",
      "Available to individuals and businesses",
    ],
    pricing: "Call for details",
    orderIndex: 4,
    link: null,
    linkLabel: null,
    highlight: false,
  },
];

// Descriptions the old seed (seed.ts / setup-sql.ts) put in the services
// table. A service row is only overwritten with the live copy above while
// its description still matches one of these. If an admin has edited a
// service, its description differs and the row is left alone.
export const OLD_SEED_DESCRIPTIONS: Record<string, string> = {
  "Individual Tax Returns":
    "Comprehensive tax preparation for individuals including W-2 employees and 1099 contractors. Maximize your refund with expert filing.",
  "Business Taxes":
    "Full-service tax preparation for LLCs, corporations, and partnerships. Keep your business compliant and tax-efficient.",
  "Monthly Bookkeeping":
    "Monthly bookkeeping. Clean books every month, so you always know what you made, and tax time is a folder, not a shoebox.",
  "Rapid Refunds":
    "Get your tax refund fast with our rapid refund processing. Up to $7,000 advanced the same day your return is accepted by the IRS.",
};

// New columns added to the services table by the CMS (Dec 2026).
const SERVICE_COLUMNS: Array<{ name: string; ddl: string }> = [
  { name: "tagline", ddl: "varchar(500)" },
  { name: "descriptionLong", ddl: "text" },
  { name: "details", ddl: "json" },
  { name: "link", ddl: "varchar(500)" },
  { name: "linkLabel", ddl: "varchar(255)" },
  { name: "highlight", ddl: "boolean DEFAULT false" },
];

type Db = MySql2Database<typeof schema>;

function firstRows(result: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(result)) return [];
  // mysql2 execute returns [rows, fields]; drizzle returns rows directly.
  if (Array.isArray(result[0])) return result[0] as Array<Record<string, unknown>>;
  return result as Array<Record<string, unknown>>;
}

/**
 * Create the siteContent table and the new services columns if missing.
 * Safe to run on every boot and on an already-migrated database.
 */
export async function ensureSiteContentSchema(db: Db): Promise<void> {
  await db.execute(
    sql.raw(
      "CREATE TABLE IF NOT EXISTS `siteContent` (" +
        "`key` varchar(191) NOT NULL, " +
        "`value` text NOT NULL DEFAULT '', " +
        "`label` varchar(255), " +
        "`updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, " +
        "PRIMARY KEY (`key`)" +
        ")"
    )
  );

  for (const col of SERVICE_COLUMNS) {
    const result = await db.execute(
      sql`SELECT COUNT(*) AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'services' AND COLUMN_NAME = ${col.name}`
    );
    const count = Number(firstRows(result)[0]?.c ?? 0);
    if (count === 0) {
      await db.execute(sql.raw(`ALTER TABLE \`services\` ADD COLUMN \`${col.name}\` ${col.ddl}`));
      console.log(`Site content setup: added services.${col.name}`);
    }
  }
}

export interface SeedSiteContentResult {
  siteContentKeys: number;
  servicesSynced: string[];
  servicesSkipped: string[];
}

/**
 * Seed the siteContent defaults and sync the four service rows to the
 * live page copy. Never overwrites an existing site_content value, and
 * never overwrites a service an admin has already edited.
 */
export async function seedSiteContent(db: Db): Promise<SeedSiteContentResult> {
  for (const d of SITE_CONTENT_DEFAULTS) {
    await db
      .insert(schema.siteContent)
      .values(d)
      .onDuplicateKeyUpdate({ set: { label: d.label } });
  }

  const existing = await db.select().from(schema.services);
  const synced: string[] = [];
  const skipped: string[] = [];

  for (const live of SERVICE_LIVE_COPY) {
    const row = existing.find((r) => r.title === live.title);
    const values = {
      title: live.title,
      description: live.description,
      descriptionLong: live.descriptionLong,
      tagline: live.tagline,
      icon: live.icon,
      features: live.features,
      details: live.details,
      pricing: live.pricing,
      orderIndex: live.orderIndex,
      link: live.link,
      linkLabel: live.linkLabel,
      highlight: live.highlight,
      isActive: true,
    };
    if (!row) {
      await db.insert(schema.services).values(values);
      synced.push(live.title);
    } else if (row.description === OLD_SEED_DESCRIPTIONS[live.title]) {
      await db
        .update(schema.services)
        .set({ ...values, updatedAt: new Date() })
        .where(eq(schema.services.id, row.id));
      synced.push(live.title);
    } else {
      skipped.push(live.title);
    }
  }

  return {
    siteContentKeys: SITE_CONTENT_DEFAULTS.length,
    servicesSynced: synced,
    servicesSkipped: skipped,
  };
}
