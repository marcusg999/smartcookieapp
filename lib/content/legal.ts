import type { RichNode } from "@/lib/validation/rich-text";

export type LegalVars = Record<
  "legal_name" | "business_name" | "contact_email" | "contact_phone" | "mailing_address" | "effective_date",
  string
>;

const PLACEHOLDER =
  /\{\{\s*(legal_name|business_name|contact_email|contact_phone|mailing_address|effective_date)\s*\}\}/g;

/** Replaces {{placeholders}} in a page's text (never in link targets). Unknown names are left as written. */
export function fillPlaceholders(doc: RichNode | null, vars: LegalVars): RichNode | null {
  if (!doc) return doc;
  const walk = (n: RichNode): RichNode => ({
    ...n,
    ...(typeof n.text === "string" ? { text: n.text.replace(PLACEHOLDER, (_, k: keyof LegalVars) => vars[k]) } : {}),
    ...(n.content ? { content: n.content.map(walk) } : {}),
  });
  return walk(doc);
}

const filled = (v: string | null | undefined) => (v && v.trim() && !/^\[.*\]$/.test(v.trim()) ? v.trim() : "");

/** Values for the placeholders: the Legal details content, falling back to Site settings. */
export function legalVars(
  text: (key: string) => string,
  settings: { business_name?: string | null; contact_email?: string | null; contact_phone?: string | null } | null,
  publishedAt: string | null,
  timezone = "America/Los_Angeles",
): LegalVars {
  const business = settings?.business_name || "Smart Cookie";
  return {
    business_name: business,
    legal_name: filled(text("legal.legal_name")) || business,
    contact_email: filled(text("legal.contact_email")) || settings?.contact_email || text("legal.contact_email"),
    contact_phone: filled(text("legal.contact_phone")) || settings?.contact_phone || "",
    mailing_address: text("legal.mailing_address"),
    effective_date: publishedAt
      ? new Date(publishedAt).toLocaleDateString("en-US", { timeZone: timezone, dateStyle: "long" })
      : "",
  };
}
