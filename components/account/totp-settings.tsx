"use client";

import { useActionState, useState } from "react";

import { removeTotpFactor } from "@/app/admin/mfa/actions";
import { useAuthCopy } from "@/components/auth/auth-copy";
import { FormMessage } from "@/components/auth/form-message";
import { TotpChallenge } from "@/components/mfa/totp-challenge";
import { NewBackupCodes } from "@/components/mfa/recovery-codes";
import { TotpEnroll } from "@/components/mfa/totp-enroll";
import { Button } from "@/components/ui/button";

/** Optional TOTP for parents; staff see it too (they can't remove their last factor). */
export function TotpSettings({ factorId, aal }: { factorId: string | null; aal: "aal1" | "aal2" }) {
  const t = useAuthCopy();
  const [enrolling, setEnrolling] = useState(false);
  const [state, action, pending] = useActionState(removeTotpFactor, null);

  if (!factorId) {
    return enrolling ? (
      <TotpEnroll doneHref="/account/security" />
    ) : (
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">{t("mfa_settings_off")}</p>
        <Button type="button" variant="outline" onClick={() => setEnrolling(true)}>
          {t("mfa_settings_setup")}
        </Button>
      </div>
    );
  }

  if (aal !== "aal2") {
    return (
      <div className="space-y-2">
        <p className="text-sm">{t("mfa_settings_locked")}</p>
        <TotpChallenge factorId={factorId} doneHref="/account/security" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <form action={action} className="space-y-2">
        <p className="text-sm">{t("mfa_settings_on")}</p>
        <input type="hidden" name="factorId" value={factorId} />
        <FormMessage state={state} />
        <Button type="submit" variant="outline" disabled={pending}>
          {t("mfa_remove")}
        </Button>
      </form>
      <NewBackupCodes factorId={factorId} />
    </div>
  );
}
