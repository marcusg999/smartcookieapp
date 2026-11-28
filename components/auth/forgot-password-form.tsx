"use client";

import { useActionState } from "react";

import { requestPasswordReset } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { FormMessage } from "./form-message";
import { Turnstile } from "./turnstile";
import { useAuthCopy } from "./auth-copy";

export function ForgotPasswordForm() {
  const t = useAuthCopy();
  const [state, action, pending] = useActionState(requestPasswordReset, null);
  return (
    <form action={action} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="email">{t("email")}</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <Turnstile action="password_reset" />
      <FormMessage state={state} />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? t("sending") : t("send_reset")}
      </Button>
    </form>
  );
}
