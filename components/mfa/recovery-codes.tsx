"use client";

import { Copy, Download } from "lucide-react";
import { useState, useTransition } from "react";

import { generateRecoveryCodes } from "@/app/admin/mfa/actions";
import { Button } from "@/components/ui/button";

import { TotpChallenge } from "./totp-challenge";

/** Backup codes shown once, with copy and download. */
export function RecoveryCodesList({ codes }: { codes: string[] }) {
  return (
    <div className="space-y-3">
      <p className="text-sm">
        Save these backup codes somewhere safe. Each works once if you lose your phone. You won&apos;t see them again.
      </p>
      <ul className="grid grid-cols-2 gap-2 rounded-md border bg-muted p-3 font-mono text-sm" aria-label="Backup codes">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => navigator.clipboard.writeText(codes.join("\n"))}
        >
          <Copy aria-hidden="true" /> Copy
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            const url = URL.createObjectURL(new Blob([codes.join("\n")], { type: "text/plain" }));
            const a = Object.assign(document.createElement("a"), {
              href: url,
              download: "smart-cookie-backup-codes.txt",
            });
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          <Download aria-hidden="true" /> Download
        </Button>
      </div>
    </div>
  );
}

/**
 * Account security: replace the backup codes (the old set stops working).
 * Needs a fresh authenticator code first, like other sensitive changes.
 */
export function NewBackupCodes({ factorId }: { factorId: string }) {
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsCode, setNeedsCode] = useState(false);
  const [pending, startTransition] = useTransition();

  const generate = () =>
    startTransition(async () => {
      setError(null);
      const result = await generateRecoveryCodes();
      if (result.ok && result.data) {
        setNeedsCode(false);
        setCodes(result.data.codes);
      } else if (!result.ok && result.error === "step_up_required") {
        setNeedsCode(true);
      } else {
        setError(result.ok ? null : result.message);
      }
    });

  if (codes) return <RecoveryCodesList codes={codes} />;
  if (needsCode) {
    return (
      <div className="space-y-2">
        <p className="text-sm">Enter a code from your authenticator app to create new backup codes.</p>
        <TotpChallenge factorId={factorId} purpose="step_up" onVerified={generate} />
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        Lost your backup codes, or used most of them? Create a new set. Your old codes will stop working.
      </p>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="button" variant="outline" onClick={generate} disabled={pending}>
        Generate new backup codes
      </Button>
    </div>
  );
}
