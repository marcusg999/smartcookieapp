"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { fail, type ActionResult } from "@/lib/auth/action-result";
import { audit } from "@/lib/auth/audit";
import { authMessages } from "@/lib/auth/auth-messages";
import { getUser, postSignInDestination } from "@/lib/auth/guards";
import { rateLimit } from "@/lib/ratelimit";
import { createClient } from "@/lib/supabase/server";

const codeSchema = z
  .string()
  .trim()
  .min(4)
  .max(40)
  .regex(/^[A-Za-z0-9-]+$/);

/**
 * Group 2e: a pilot-mode account created with Google, Apple or an email link
 * has no role until it redeems an invite code. redeem_pilot_code() runs as
 * the signed-in user and re-checks pilot mode, the code and its email lock.
 */
export async function redeemPilotCode(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const m = await authMessages();
  const user = await getUser();
  if (!user) redirect("/sign-in");
  if (!(await rateLimit("codeCheck", user.id)).success) return fail("rate_limited", m("msg_rate_limited"));

  const parsed = codeSchema.safeParse(formData.get("code"));
  if (!parsed.success) return fail("validation", m("pilot_invalid"), { code: m("pilot_invalid") });

  const supabase = await createClient();
  const { data: ok, error } = await supabase.rpc("redeem_pilot_code", { p_code: parsed.data });
  if (error || !ok) {
    await audit("auth.pilot_code_rejected", { entityType: "user", entityId: user.id });
    return fail("validation", m("pilot_invalid"), { code: m("pilot_invalid") });
  }
  await audit("auth.pilot_code_redeemed", { entityType: "user", entityId: user.id });
  // The new parent role must be in the token before the next page's checks.
  await supabase.auth.refreshSession();
  redirect(await postSignInDestination("/welcome"));
}
