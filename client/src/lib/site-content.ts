import { FileText, Building2, BookOpen, Zap, type LucideIcon } from "lucide-react";
import { trpc } from "./trpc-client";

/**
 * Site content CMS, client side.
 *
 * Public pages read the database through `useSiteContent` and
 * `useServices`, and always merge over the hardcoded live copy below.
 * If the database is empty, unreachable, or a field is blank, the page
 * renders exactly what it renders today. Nothing here changes the look.
 *
 * The values below are the current live copy from the pages. NOTE: the
 * live copy itself contains an em dash (hero subtext) and an en dash
 * (office hours). They are reproduced verbatim on purpose.
 */

export const SITE_CONTENT_DEFAULTS: Record<string, string> = {
  "hero.badge": "Serving Metro Detroit since 2020",
  "hero.headingLine1": "Taxes done right,",
  "hero.headingLine2": "without the stress.",
  "hero.subtext":
    "Expert tax preparation and year-round bookkeeping for individuals and businesses in Ferndale, Michigan — and clients everywhere, virtually.",
  "contact.phone": "313-427-4856",
  "contact.email": "ajackstaxservice@gmail.com",
  "contact.addressLine1": "1938 Burdette",
  "contact.addressLine2": "Ferndale, MI 48220",
  "contact.hours": "Mon–Fri, 9 AM – 5 PM",
  "announcement.text": "",
  "announcement.enabled": "false",
};

/** Read site content from the CMS, merged over the live copy defaults. */
export function useSiteContent() {
  const query = trpc.public.getSiteContent.useQuery(undefined, {
    staleTime: 5 * 60 * 1000,
  });
  const content: Record<string, string> = { ...SITE_CONTENT_DEFAULTS };
  if (query.data) {
    for (const row of query.data) {
      if (row.key in content && row.value != null) {
        content[row.key] = row.value;
      }
    }
  }
  return { content, isLoading: query.isLoading };
}

/** A tel: link for a display phone number such as 313-427-4856. */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^0-9+]/g, "")}`;
}

/** Normalize a JSON list column that may come back as an array, a JSON
 * string (older seed data stored stringified JSON), or null. */
export function parseStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((v): v is string => typeof v === "string");
  }
  if (typeof value === "string" && value.trim() !== "") {
    try {
      const parsed: unknown = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.filter((v): v is string => typeof v === "string");
      }
    } catch {
      // Not JSON, treat it as one line of text.
    }
    return [value];
  }
  return [];
}

/** Use the fallback when a CMS value is missing or blank. */
function orFallback(value: string | null | undefined, fallback: string): string {
  return value != null && value.trim() !== "" ? value : fallback;
}

export interface CmsService {
  id: number;
  title: string;
  tagline: string;
  description: string;
  descriptionLong: string;
  pricing: string;
  icon: LucideIcon;
  features: string[];
  details: string[];
  link: string | null;
  linkLabel: string | null;
  highlight: boolean;
  orderIndex: number;
  isActive: boolean;
}

export const SERVICE_ICONS: Record<string, LucideIcon> = {
  FileText,
  Building2,
  BookOpen,
  Zap,
};

/** Hardcoded live copy of the four services, in CMS shape. Used whenever
 * the database has no service rows (or a field is blank). */
export const DEFAULT_SERVICES: CmsService[] = [
  {
    id: 0,
    title: "Individual Tax Returns",
    tagline: "For W-2 employees and 1099 contractors",
    description: "W-2 employees and 1099 contractors. Every deduction you deserve, none you don't.",
    descriptionLong:
      "Comprehensive preparation that finds every deduction and credit you're entitled to — nothing left on the table.",
    pricing: "Starting at $150",
    icon: FileText,
    features: ["W-2 & 1099 filing", "Self-employment income", "Deduction optimization"],
    details: [
      "W-2 and 1099 income reporting",
      "Self-employment and gig income",
      "Itemized vs. standard deduction analysis",
      "Child tax, education, and dependent credits",
      "Michigan and multi-state returns",
      "E-filing with direct deposit",
    ],
    link: null,
    linkLabel: null,
    highlight: false,
    orderIndex: 1,
    isActive: true,
  },
  {
    id: 0,
    title: "Business Taxes",
    tagline: "For LLCs, corporations, and partnerships",
    description: "LLCs, S-corps, and partnerships. Stay compliant and keep more of what you earn.",
    descriptionLong:
      "Full-service business tax preparation and planning that keeps you compliant and keeps more money in the business.",
    pricing: "Starting at $350",
    icon: Building2,
    features: ["Entity returns (1120, 1120-S, 1065)", "Quarterly estimates", "Year-round planning"],
    details: [
      "LLC, S-corp (1120-S), C-corp (1120), and partnership (1065) returns",
      "Quarterly estimated tax planning",
      "Business deduction maximization",
      "Payroll tax compliance",
      "Entity structure guidance",
      "Year-round advisory access",
    ],
    link: null,
    linkLabel: null,
    highlight: false,
    orderIndex: 2,
    isActive: true,
  },
  {
    id: 0,
    title: "Monthly Bookkeeping",
    tagline: "Monthly bookkeeping, handled for you",
    description: "Clean books every month, tax-ready year end.",
    descriptionLong:
      "Clean books every month, so you always know what you made — and tax time is a folder, not a shoebox.",
    pricing: "From $299/month",
    icon: BookOpen,
    features: ["Monthly reconciliation", "Expense tracking", "Simple monthly reports"],
    details: [
      "Monthly bank and card reconciliation",
      "Expense categorization and tracking",
      "P&L, balance sheet, and cash flow reports",
      "Receipt capture and organization",
      "Automatic invoice reminders",
      "Tax-ready records at year end",
    ],
    link: "/bookkeeping",
    linkLabel: "See bookkeeping plans",
    highlight: true,
    orderIndex: 3,
    isActive: true,
  },
  {
    id: 0,
    title: "Rapid Refunds",
    tagline: "Your money, same day",
    description: "Up to $7,000 advanced the same day your return is accepted.",
    descriptionLong:
      "Get up to $7,000 advanced the same day your return is accepted. No waiting weeks for the IRS.",
    pricing: "Call for details",
    icon: Zap,
    features: ["Same-day advance", "Direct deposit", "Terms and eligibility apply"],
    details: [
      "Same-day advance up to $7,000",
      "Based on your expected refund",
      "Direct deposit to your bank",
      "Transparent terms, no hidden fees",
      "Available to individuals and businesses",
    ],
    link: null,
    linkLabel: null,
    highlight: false,
    orderIndex: 4,
    isActive: true,
  },
];

/** Read the services list from the CMS, merged over the live copy.
 * Returns the hardcoded list when the database has no active rows or
 * the request fails, so the pages never render empty. */
export function useServices() {
  const query = trpc.public.getServices.useQuery(undefined, {
    staleTime: 5 * 60 * 1000,
  });

  if (!query.data || query.data.length === 0) {
    return { services: DEFAULT_SERVICES, isLoading: query.isLoading };
  }

  const services: CmsService[] = query.data
    .filter((row) => row.isActive !== false)
    .map((row) => {
      const fallback =
        DEFAULT_SERVICES.find((d) => d.title === row.title) ?? DEFAULT_SERVICES[0];
      const features = parseStringList(row.features);
      const details = parseStringList(row.details);
      return {
        id: row.id,
        title: orFallback(row.title, fallback.title),
        tagline: orFallback(row.tagline, fallback.tagline),
        description: orFallback(row.description, fallback.description),
        descriptionLong: orFallback(row.descriptionLong, fallback.descriptionLong),
        pricing: orFallback(row.pricing, fallback.pricing),
        icon: SERVICE_ICONS[row.icon ?? ""] ?? fallback.icon,
        features: features.length > 0 ? features : fallback.features,
        details: details.length > 0 ? details : fallback.details,
        link: row.link && row.link.trim() !== "" ? row.link : fallback.link,
        linkLabel:
          row.linkLabel && row.linkLabel.trim() !== "" ? row.linkLabel : fallback.linkLabel,
        highlight: row.highlight ?? fallback.highlight,
        orderIndex: row.orderIndex ?? fallback.orderIndex,
        isActive: row.isActive ?? true,
      };
    })
    .sort((a, b) => a.orderIndex - b.orderIndex);

  return { services: services.length > 0 ? services : DEFAULT_SERVICES, isLoading: query.isLoading };
}
