import Link from "next/link";

import { PageHeader, StatusPill } from "@/components/admin/page-header";
import { requireStaffAAL2 } from "@/lib/auth/guards";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { formatInZone } from "@/lib/time";

import { Suppressions } from "./suppressions";

export const metadata = { title: "Emails" };

export default async function EmailsPage() {
  await requireStaffAAL2(["owner"]);
  const supabase = await createClient();
  const [{ data }, { data: stopped }, { data: settings }] = await Promise.all([
    supabase.from("email_templates").select("key, subject, is_active, updated_at").order("key"),
    supabase
      .from("email_suppressions")
      .select("recipient_hash, reason, detail, last_event_at")
      .is("cleared_at", null)
      .order("last_event_at", { ascending: false })
      .limit(50),
    supabase.from("site_settings").select("timezone").eq("id", true).maybeSingle(),
  ]);
  const tz = (settings?.timezone as string | undefined) ?? "America/Los_Angeles";
  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader
        title="Emails"
        description="The emails customers receive (order confirmations, reminders, invoices). Edit the words; the design stays consistent."
      />
      <ul className="space-y-2">
        {(data ?? []).map((t) => (
          <li key={t.key}>
            <Link
              href={`/admin/content/emails/${t.key}`}
              className="flex items-center justify-between gap-3 rounded-xl border-2 border-ink bg-paper p-4 shadow-ink-sm hover:-translate-y-0.5"
            >
              <span>
                <span className="block font-bold capitalize">{t.key.replace(/_/g, " ")}</span>
                <span className="text-sm text-muted-foreground">{t.subject}</span>
              </span>
              <StatusPill status={t.is_active ? "active" : "archived"} label={t.is_active ? "On" : "Off"} />
            </Link>
          </li>
        ))}
      </ul>
      <Suppressions
        tracking={Boolean(env.RESEND_WEBHOOK_SECRET)}
        rows={(stopped ?? []).map((r) => ({
          recipient_hash: r.recipient_hash as string,
          reason: r.reason as string,
          detail: (r.detail as string | null) ?? null,
          last_event_at: r.last_event_at as string,
          when: formatInZone(r.last_event_at as string, tz),
        }))}
      />
    </div>
  );
}
