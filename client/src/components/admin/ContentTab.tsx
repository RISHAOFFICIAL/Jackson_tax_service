import { useState, useEffect } from "react";
import { Loader2, Megaphone, Phone, LayoutTemplate, ListChecks, Save, CheckCircle } from "lucide-react";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { Input, Textarea } from "../ui/Input";
import { getTrpcClient } from "../../lib/trpc-client";
import { SITE_CONTENT_DEFAULTS, parseStringList } from "../../lib/site-content";

interface EditableService {
  id: number;
  title: string;
  tagline: string;
  pricing: string;
  description: string;
  descriptionLong: string;
  featuresText: string;
  detailsText: string;
  link: string;
  linkLabel: string;
  highlight: boolean;
  isActive: boolean;
}

const FIELD_LABELS: Record<string, string> = {
  "hero.badge": "Badge above the heading",
  "hero.headingLine1": "Heading, first line",
  "hero.headingLine2": "Heading, second line",
  "hero.subtext": "Subtext under the heading",
  "announcement.text": "Banner text",
  "contact.phone": "Phone",
  "contact.email": "Email",
  "contact.addressLine1": "Address, line 1",
  "contact.addressLine2": "Address, line 2",
  "contact.hours": "Office hours",
};

const HERO_KEYS = ["hero.badge", "hero.headingLine1", "hero.headingLine2", "hero.subtext"];
const CONTACT_KEYS = ["contact.phone", "contact.email", "contact.addressLine1", "contact.addressLine2", "contact.hours"];

function linesToText(list: string[]): string {
  return list.join("\n");
}

function textToLines(text: string): string[] {
  return text.split("\n").map((s) => s.trim()).filter((s) => s !== "");
}

/**
 * Content tab for the admin dashboard. Lets an admin edit the website
 * text stored in the CMS (homepage hero, announcement banner, contact
 * info, and the services list). Writes go through the admin-only tRPC
 * procedures. Public pages fall back to the hardcoded live copy when a
 * value is blank, so clearing a field never renders an empty page.
 */
export default function ContentTab({ token }: { token: string | null }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState<Record<string, string>>({ ...SITE_CONTENT_DEFAULTS });
  const [services, setServices] = useState<EditableService[]>([]);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const client = getTrpcClient(token);
        const [rows, svcRows] = await Promise.all([
          client.public.getSiteContent.query(),
          client.admin.getAllServices.query(),
        ]);
        if (cancelled) return;
        const next: Record<string, string> = { ...SITE_CONTENT_DEFAULTS };
        for (const row of rows) {
          if (row.key in next && row.value != null) next[row.key] = row.value;
        }
        setDraft(next);
        setServices(
          svcRows.map((row) => ({
            id: row.id,
            title: row.title ?? "",
            tagline: row.tagline ?? "",
            pricing: row.pricing ?? "",
            description: row.description ?? "",
            descriptionLong: row.descriptionLong ?? "",
            featuresText: linesToText(parseStringList(row.features)),
            detailsText: linesToText(parseStringList(row.details)),
            link: row.link ?? "",
            linkLabel: row.linkLabel ?? "",
            highlight: row.highlight ?? false,
            isActive: row.isActive ?? true,
          }))
        );
      } catch (err: any) {
        if (!cancelled) setError(err.message || "Failed to load website content");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const setField = (key: string, value: string) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setNotice("");
  };

  const saveKeys = async (section: string, keys: string[]) => {
    if (!token) return;
    setSaving(section);
    setError("");
    setNotice("");
    try {
      const client = getTrpcClient(token);
      for (const key of keys) {
        await client.admin.updateSiteContent.mutate({ key, value: draft[key] ?? "" });
      }
      setNotice("Saved. The live site updates on the next page load.");
    } catch (err: any) {
      setError(err.message || "Failed to save");
    } finally {
      setSaving(null);
    }
  };

  const saveAnnouncement = async () => {
    await saveKeys("announcement", ["announcement.text", "announcement.enabled"]);
  };

  const updateServiceField = (id: number, field: keyof EditableService, value: string | boolean) => {
    setServices((prev) => prev.map((s) => (s.id === id ? { ...s, [field]: value } : s)));
    setNotice("");
  };

  const saveService = async (svc: EditableService) => {
    if (!token) return;
    const section = `service-${svc.id}`;
    setSaving(section);
    setError("");
    setNotice("");
    try {
      const client = getTrpcClient(token);
      await client.admin.updateService.mutate({
        id: svc.id,
        data: {
          title: svc.title,
          tagline: svc.tagline,
          pricing: svc.pricing,
          description: svc.description,
          descriptionLong: svc.descriptionLong,
          features: textToLines(svc.featuresText),
          details: textToLines(svc.detailsText),
          link: svc.link.trim() === "" ? undefined : svc.link.trim(),
          linkLabel: svc.linkLabel.trim() === "" ? undefined : svc.linkLabel.trim(),
          highlight: svc.highlight,
          isActive: svc.isActive,
        },
      });
      setNotice(`Saved "${svc.title}". The live site updates on the next page load.`);
    } catch (err: any) {
      setError(err.message || "Failed to save service");
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-8 h-8 text-gold animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-700">{error}</div>
      )}
      {notice && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-green-700 flex items-center gap-2">
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          {notice}
        </div>
      )}

      {/* Homepage hero */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-primary flex items-center gap-2">
            <LayoutTemplate className="w-5 h-5 text-gold-dark" />
            Homepage hero
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            The big heading at the top of the homepage. The second line shows in gold.
          </p>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          {HERO_KEYS.map((key) =>
            key === "hero.subtext" ? (
              <Textarea
                key={key}
                label={FIELD_LABELS[key]}
                value={draft[key] ?? ""}
                onChange={(e) => setField(key, e.target.value)}
              />
            ) : (
              <Input
                key={key}
                label={FIELD_LABELS[key]}
                value={draft[key] ?? ""}
                onChange={(e) => setField(key, e.target.value)}
              />
            )
          )}
          <Button onClick={() => saveKeys("hero", HERO_KEYS)} disabled={saving === "hero"}>
            <Save className="w-4 h-4 mr-2" />
            {saving === "hero" ? "Saving..." : "Save hero"}
          </Button>
        </CardContent>
      </Card>

      {/* Announcement banner */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-primary flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-gold-dark" />
            Announcement banner
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            A gold bar across the top of every page. Turn it on only when there is something to announce.
          </p>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          <Input
            label={FIELD_LABELS["announcement.text"]}
            value={draft["announcement.text"] ?? ""}
            onChange={(e) => setField("announcement.text", e.target.value)}
            placeholder="Example: Now booking 2025 tax appointments"
          />
          <label className="flex items-center gap-2.5 text-sm font-medium text-primary cursor-pointer">
            <input
              type="checkbox"
              checked={draft["announcement.enabled"] === "true"}
              onChange={(e) => setField("announcement.enabled", e.target.checked ? "true" : "false")}
              className="w-5 h-5 accent-[#b8860b]"
            />
            Show the banner on the site
          </label>
          <Button onClick={saveAnnouncement} disabled={saving === "announcement"}>
            <Save className="w-4 h-4 mr-2" />
            {saving === "announcement" ? "Saving..." : "Save banner"}
          </Button>
        </CardContent>
      </Card>

      {/* Contact info */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-primary flex items-center gap-2">
            <Phone className="w-5 h-5 text-gold-dark" />
            Contact info and hours
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Shown in the header, footer, and Contact page. The phone number also drives the call buttons.
          </p>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          {CONTACT_KEYS.map((key) => (
            <Input
              key={key}
              label={FIELD_LABELS[key]}
              value={draft[key] ?? ""}
              onChange={(e) => setField(key, e.target.value)}
            />
          ))}
          <Button onClick={() => saveKeys("contact", CONTACT_KEYS)} disabled={saving === "contact"}>
            <Save className="w-4 h-4 mr-2" />
            {saving === "contact" ? "Saving..." : "Save contact info"}
          </Button>
        </CardContent>
      </Card>

      {/* Services */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-primary flex items-center gap-2">
            <ListChecks className="w-5 h-5 text-gold-dark" />
            Services
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Each service shows on the homepage and the Services page. Short description and bullet list are for
            the homepage card; long description, tagline, and detail list are for the Services page. Put one
            bullet per line.
          </p>
        </CardHeader>
        <CardContent className="p-6 space-y-8">
          {services.map((svc) => (
            <div key={svc.id} className="border border-line rounded-2xl p-5 space-y-5">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h3 className="font-bold text-primary text-lg">{svc.title || "Untitled service"}</h3>
                <label className="flex items-center gap-2 text-sm font-medium text-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={svc.isActive}
                    onChange={(e) => updateServiceField(svc.id, "isActive", e.target.checked)}
                    className="w-5 h-5 accent-[#b8860b]"
                  />
                  Show on site
                </label>
              </div>
              <div className="grid sm:grid-cols-2 gap-5">
                <Input
                  label="Title"
                  value={svc.title}
                  onChange={(e) => updateServiceField(svc.id, "title", e.target.value)}
                />
                <Input
                  label="Price"
                  value={svc.pricing}
                  onChange={(e) => updateServiceField(svc.id, "pricing", e.target.value)}
                />
              </div>
              <Input
                label="Tagline (Services page)"
                value={svc.tagline}
                onChange={(e) => updateServiceField(svc.id, "tagline", e.target.value)}
              />
              <Textarea
                label="Short description (homepage card)"
                value={svc.description}
                onChange={(e) => updateServiceField(svc.id, "description", e.target.value)}
              />
              <Textarea
                label="Long description (Services page)"
                value={svc.descriptionLong}
                onChange={(e) => updateServiceField(svc.id, "descriptionLong", e.target.value)}
              />
              <div className="grid sm:grid-cols-2 gap-5">
                <Textarea
                  label="Homepage bullets (one per line)"
                  value={svc.featuresText}
                  onChange={(e) => updateServiceField(svc.id, "featuresText", e.target.value)}
                />
                <Textarea
                  label="Services page details (one per line)"
                  value={svc.detailsText}
                  onChange={(e) => updateServiceField(svc.id, "detailsText", e.target.value)}
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-5">
                <Input
                  label="Link (optional, example: /bookkeeping)"
                  value={svc.link}
                  onChange={(e) => updateServiceField(svc.id, "link", e.target.value)}
                />
                <Input
                  label="Link label (optional)"
                  value={svc.linkLabel}
                  onChange={(e) => updateServiceField(svc.id, "linkLabel", e.target.value)}
                />
              </div>
              <label className="flex items-center gap-2.5 text-sm font-medium text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={svc.highlight}
                  onChange={(e) => updateServiceField(svc.id, "highlight", e.target.checked)}
                  className="w-5 h-5 accent-[#b8860b]"
                />
                Highlight this service on the Services page
              </label>
              <Button onClick={() => saveService(svc)} disabled={saving === `service-${svc.id}`}>
                <Save className="w-4 h-4 mr-2" />
                {saving === `service-${svc.id}` ? "Saving..." : `Save ${svc.title || "service"}`}
              </Button>
            </div>
          ))}
          {services.length === 0 && (
            <p className="text-center text-gray-500 py-8">
              No services found in the database. The site is showing the built-in list.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
