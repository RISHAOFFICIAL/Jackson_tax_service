# Jackson Tax Service, Website Content CMS

Built December 2026. Lets an admin edit website text from Admin Dashboard
> Content tab, without code changes or redeploys. Nothing is deployed by
this change alone; see Deploy below.

## What is editable

| Section | Fields | Where it shows |
|---|---|---|
| Homepage hero | Badge, heading line 1, heading line 2, subtext | Homepage hero |
| Announcement banner | Text, on/off | Gold bar above the header on every page (hidden when off or blank) |
| Contact info and hours | Phone, email, address lines 1-2, hours | Header call button, footer, Contact page, mobile call bar |
| Services (4) | Title, tagline, price, short description, long description, homepage bullets, Services page details, link, link label, highlight, show/hide | Homepage service cards and Services page |

Everything else on the site (About, Bookkeeping, Resources, FAQs,
testimonials, student portal) is still hardcoded and untouched.

## How it works

- New table `siteContent`: one row per editable text, keyed by a fixed key
  (for example `hero.headingLine1`, `contact.phone`,
  `announcement.enabled`). Admin writes go through the admin-only tRPC
  procedure `admin.updateSiteContent`; the key list is whitelisted.
- Services use the existing `services` table, extended with six columns:
  `tagline`, `descriptionLong`, `details` (JSON), `link`, `linkLabel`,
  `highlight`. Admin writes go through `admin.updateService` (already
  existed, extended with the new fields). A new admin query
  `admin.getAllServices` lists every service including inactive ones.
- Public reads: `public.getSiteContent` and the existing
  `public.getServices`.
- Fallback rule: every public page merges database values over the
  hardcoded live copy in `client/src/lib/site-content.ts`. If the database
  is empty, unreachable, or a field is blank, the page renders exactly
  what it rendered before this change. Clearing a field in the admin never
  renders an empty page.
- The services table previously held generic seed copy that differed from
  the live pages. The CMS seed syncs the four service rows to the live
  page copy, but only while a row still holds the old seed description.
  Once an admin edits a service, later seeds and server restarts leave it
  alone.

## Files

Server:
- `server/src/db/schema.ts`: `siteContent` table, new `services` columns.
- `server/src/db/site-content.ts`: shared module. Holds the live copy
  defaults, the old-seed guard values, idempotent DDL
  (`ensureSiteContentSchema`) and seeding (`seedSiteContent`).
- `server/src/db/setup.ts`: runs the CMS setup on every server boot
  (idempotent, never fails startup).
- `server/src/db/seed-site-content.ts`: standalone seed script
  (`npm run cms:seed`).
- `server/src/trpc/routers/public.ts`: `public.getSiteContent`.
- `server/src/trpc/routers/admin.ts`: `admin.getAllServices`,
  `admin.updateSiteContent`, extended `admin.updateService`.
- `server/src/seed.ts`: the four service seed rows now match the live
  page copy (fresh `npm run seed` renders what the live site shows).

Client:
- `client/src/lib/site-content.ts`: defaults, `useSiteContent`,
  `useServices`, list parsing, icon mapping.
- `client/src/components/admin/ContentTab.tsx`: the editor UI.
- `client/src/pages/AdminDashboard.tsx`: new Content tab.
- `client/src/pages/Home.tsx`, `Services.tsx`, `Contact.tsx`,
  `client/src/components/layout/Header.tsx`, `Footer.tsx`, `Layout.tsx`:
  read from the CMS with hardcoded fallback. No styling changed.

## Deploy (do not run yet without the owner go-ahead)

Local only so far. Nothing has been pushed or deployed. To put the CMS
live, from the repo root on a machine with the Hostinger credentials:

1. `git pull` on the deploy machine is NOT enough; commit and push this
   work first, then pull it on the server (or deploy per HOSTINGER_DEPLOY.md).
2. `npm install` (root workspace; pulls in nothing new, no new packages
   were added).
3. `npm run build -w client` to rebuild the frontend.
4. Restart the server process (`pm2 restart jackson-tax`, or the
   hosting panel restart). On startup the CMS tables, columns, and seed
   data are created automatically and the four service rows are synced to
   the live copy. No separate migration command is needed. If you prefer
   to seed without restarting, run `npm run cms:seed` from `server/`
   instead (same result, safe to repeat).
5. Verify: open https://ajackstax.com and confirm the homepage, Services
   page, and Contact page look unchanged. Log in as admin, open the
   Content tab, change the announcement text, turn the banner on, save,
   and reload the homepage to see the gold bar. Turn it off again.
6. `npm run db:push` is NOT required and NOT recommended here: there is
   no drizzle.config.ts in the repo, and the startup setup already
   performs the DDL. `setup-sql.ts` was deliberately left untouched; it
   is the first-boot dump for a brand-new database, and the startup CMS
   setup covers its gaps.

## Notes and open decisions

- The live copy contains an em dash (hero subtext, two service
  descriptions) and an en dash (office hours). They were reproduced
  verbatim in the seed so nothing visibly changes. Removing them is an
  owner decision for AJ.
- The announcement banner is off by default (empty text, enabled false).
- No create/delete for services yet: the tab edits the four existing
  services and can hide one. Adding a service is a small follow-up.
- The About, Bookkeeping, and Resources pages still have hardcoded phone
  and email. Wiring them to the same contact keys is a small follow-up.
- Admin edits take effect on the next page load (public queries are
  cached for five minutes in the browser).
- `client/src/lib/site-content.ts` still holds the hardcoded live copy as
  the fallback. If AJ ever changes the site design, update the fallback
  there too so a database outage never shows stale text.
