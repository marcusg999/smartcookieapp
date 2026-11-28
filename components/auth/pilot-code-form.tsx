"use client";

import { useActionState } from "react";

import { redeemPilotCode } from "@/app/(auth)/pilot-code/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useAuthCopy } from "./auth-copy";
import { FieldError, FormMessage } from "./form-message";

export function PilotCodeForm() {
  const t = useAuthCopy();
  const [state, action, pending] = useActionState(redeemPilotCode, null);
  const error = state && !state.ok ? state.fieldErrors?.code : undefined;
  return (
    <form action={action} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="code">{t("invite_code")}</Label>
        <Input
          id="code"
          name="code"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          required
          maxLength={40}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "code-error" : undefined}
        />
        <FieldError id="code-error" message={error} />
      </div>
      {state && !error ? <FormMessage state={state} /> : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {t("pilot_submit")}
      </Button>
    </form>
  );
}
