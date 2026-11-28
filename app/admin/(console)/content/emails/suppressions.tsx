"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Field } from "@/components/admin/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { clearSuppression, lookupSuppression } from "./actions";

type Row = { recipient_hash: string; reason: string; detail: string | null; last_event_at: string; when: string };

const REASON: Record<string, string> = {
  hard_bounce: "Bounced (address doesn't exist)",
  complaint: "Marked our email as spam (menus and reminders stopped)",
  suppressed: "Blocked by the email service",
};

/** Addresses we've stopped emailing, and a way to check or lift one (Group 3a). */
export function Suppressions({ rows, tracking }: { rows: Row[]; tracking: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [found, setFound] = useState<{ hash: string; reason: string | null; detail: string | null } | null>(null);
  const [pending, start] = useTransition();

  const clear = (hash: string) =>
    start(async () => {
      const r = await clearSuppression({ hash });
      toast[r.ok ? "success" : "error"](r.message ?? (r.ok ? "Done." : "That didn't work."));
      if (r.ok) {
        setFound(null);
        router.refresh();
      }
    });

  return (
    <section aria-labelledby="supp-h" className="mt-8 space-y-4 rounded-2xl border-2 border-ink bg-paper p-4">
      <div>
        <h2 id="supp-h" className="font-display text-xl font-bold">
          Addresses we&apos;ve stopped emailing
        </h2>
        <p className="text-sm text-muted-foreground">
          {tracking
            ? "When an email bounces or someone marks it as spam, we stop sending to that address to protect your sender reputation. Order and security emails still go to people who marked spam."
            : "Delivery tracking is off: add the Resend webhook (see docs/go-live.md) to see bounces and spam reports here."}
        </p>
      </div>

      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await lookupSuppression({ email });
            if (!r.ok) return void toast.error(r.message);
            setFound(r.data ?? null);
          });
        }}
      >
        <Field id="supp-email" label="Check an email address" className="flex-1">
          <Input id="supp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Button type="submit" variant="outline" disabled={pending || !email}>
          Check
        </Button>
      </form>
      {found ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-ink p-3"
        >
          <span>
            {found.reason ? (
              <>
                <b>Stopped:</b> {REASON[found.reason] ?? found.reason}
                {found.detail ? <span className="text-muted-foreground"> · {found.detail}</span> : null}
              </>
            ) : (
              "Emails are going to this address normally."
            )}
          </span>
          {found.reason ? (
            <Button size="sm" onClick={() => clear(found.hash)} disabled={pending}>
              Send to this address again
            </Button>
          ) : null}
        </div>
      ) : null}

      {rows.length ? (
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Stopped addresses">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b-2 border-ink">
                <th className="py-2 pr-3">Address (hashed)</th>
                <th className="py-2 pr-3">Why</th>
                <th className="py-2 pr-3">When</th>
                <th className="py-2">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.recipient_hash} className="border-b border-ink/20">
                  <td className="py-2 pr-3 font-mono text-xs">{r.recipient_hash.slice(0, 12)}</td>
                  <td className="py-2 pr-3">
                    {REASON[r.reason] ?? r.reason}
                    {r.detail ? <span className="block text-xs text-muted-foreground">{r.detail}</span> : null}
                  </td>
                  <td className="py-2 pr-3 whitespace-nowrap">{r.when}</td>
                  <td className="py-2 text-right">
                    <Button size="sm" variant="ghost" onClick={() => clear(r.recipient_hash)} disabled={pending}>
                      Send again
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No stopped addresses.</p>
      )}
    </section>
  );
}
