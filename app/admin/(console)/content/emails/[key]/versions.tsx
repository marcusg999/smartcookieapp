"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { ConfirmButton } from "@/components/admin/confirm";
import { Button } from "@/components/ui/button";

import { restoreEmailVersion } from "../actions";

type Version = { id: string; subject: string; when: string; active: boolean };

/** Earlier wording of this email, newest first (Group 4d). */
export function EmailVersions({ templateKey, versions }: { templateKey: string; versions: Version[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <section aria-labelledby="versions-h" className="rounded-2xl border-2 border-ink bg-paper p-4">
      <h2 id="versions-h" className="mb-1 font-display text-xl font-bold">
        Earlier versions
      </h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Each save keeps the wording it replaced (the last 30). Restoring puts it back; today&apos;s wording is kept as a
        version too.
      </p>
      {versions.length ? (
        <ul className="divide-y divide-ink/20">
          {versions.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span>
                <span className="block font-semibold">{v.subject}</span>
                <span className="text-muted-foreground">
                  {v.when}
                  {v.active ? "" : " · was turned off"}
                </span>
              </span>
              <ConfirmButton
                trigger={
                  <Button size="sm" variant="outline" disabled={pending}>
                    Restore
                  </Button>
                }
                title="Restore this version?"
                body="The email's subject, text and button go back to this version. You can restore today's wording later from this list."
                confirmLabel="Restore"
                destructive={false}
                onConfirm={() =>
                  start(async () => {
                    const r = await restoreEmailVersion({ key: templateKey, versionId: v.id });
                    toast[r.ok ? "success" : "error"](r.message ?? (r.ok ? "Restored." : "That didn't work."));
                    if (r.ok) router.refresh();
                  })
                }
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No earlier versions yet. They appear after the first save.</p>
      )}
    </section>
  );
}
