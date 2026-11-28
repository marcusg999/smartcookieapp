"use server";

import { z } from "zod";

import { fail, type ActionResult } from "@/lib/auth/action-result";
import { audit } from "@/lib/auth/audit";
import { authMessages } from "@/lib/auth/auth-messages";
import { getUser, hasRecentReauth } from "@/lib/auth/guards";
import { clearFailures, isLockedOut, recordFailure } from "@/lib/auth/lockout";
import { createClient } from "@/lib/supabase/server";

/** Start TOTP enrollment: returns the QR code (SVG data URL) and the secret for manual entry. */
export async function startTotpEnrollment(): Promise<
  ActionResult<{ factorId: string; qrCode: string; secret: string }>
> {
  const m = await authMessages();
  const user = await getUser();
  if (!user) return fail("unauthorized", m("mfa_msg_sign_in_again"));
  const supabase = await createClient();

  // Remove abandoned, unverified TOTP factors so enrollment can restart cleanly.
  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const factor of factors?.all ?? []) {
    if (factor.factor_type === "totp" && factor.status === "unverified") {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: `Authenticator ${new Date().toISOString().slice(0, 10)}`,
  });
  if (error || !data) return fail("unknown", m("mfa_msg_start_failed"));
  return { ok: true, data: { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret } };
}

const verifySchema = z.object({
  factorId: z.uuid(),
  code: z.string().regex(/^\d{6}$/),
  purpose: z.enum(["enroll", "challenge", "step_up"]),
});

/**
 * Verify a TOTP code (enrollment, sign-in challenge, or step-up). Runs on the
 * server so failed attempts count toward the lockout and are audited. On
 * success the session is upgraded to AAL2 and the cookie is refreshed.
 */
export async function verifyTotp(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const m = await authMessages();
  const user = await getUser();
  if (!user) return fail("unauthorized", m("mfa_msg_sign_in_again"));

  const parsed = verifySchema.safeParse({
    factorId: formData.get("factorId"),
    code: String(formData.get("code") ?? "").replace(/\s/g, ""),
    purpose: formData.get("purpose"),
  });
  if (!parsed.success) {
    return fail("validation", m("mfa_msg_code_format"), {
      code: m("mfa_msg_code_format"),
    });
  }
  if (await isLockedOut("mfa", user.id)) return fail("locked", m("mfa_msg_locked"));

  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId: parsed.data.factorId,
    code: parsed.data.code,
  });
  if (error) {
    await recordFailure("mfa", user.id);
    await audit("auth.mfa_failed", {
      entityType: "user",
      entityId: user.id,
      metadata: { purpose: parsed.data.purpose },
    });
    return fail("unauthorized", m("mfa_msg_code_wrong"), {
      code: m("mfa_msg_code_wrong_field"),
    });
  }

  await clearFailures("mfa", user.id);
  await audit(parsed.data.purpose === "enroll" ? "auth.mfa_enrolled" : "auth.mfa_verified", {
    entityType: "user",
    entityId: user.id,
    metadata: { factor: "totp", purpose: parsed.data.purpose },
  });
  return { ok: true };
}

/** One-time backup codes, shown once after enrolling TOTP. Requires AAL2. */
export async function generateRecoveryCodes(): Promise<ActionResult<{ codes: string[] }>> {
  const m = await authMessages();
  const user = await getUser();
  if (!user || user.aal !== "aal2") return fail("step_up_required", m("mfa_msg_verify_first"));
  const supabase = await createClient();
  const status = await supabase.auth.mfa.recoveryCodes.getStatus();
  // Replacing existing codes voids the old ones: ask for a fresh code first
  // (right after enrolling, the user has just verified one).
  if (status.data && !hasRecentReauth(user)) return fail("step_up_required", m("mfa_msg_code_first"));
  const result = status.data
    ? await supabase.auth.mfa.recoveryCodes.regenerate()
    : await supabase.auth.mfa.recoveryCodes.generate({ friendlyName: "Recovery codes" });
  if (result.error?.code === "mfa_recovery_codes_enroll_not_enabled") {
    // Recovery codes are a project setting (hosted dashboard); the local CLI can't enable them.
    return fail("unknown", m("mfa_msg_codes_off"));
  }
  if (result.error || !result.data) {
    return fail("unknown", m("mfa_msg_codes_failed"));
  }
  await audit("auth.mfa_recovery_codes_generated", { entityType: "user", entityId: user.id });
  return { ok: true, data: { codes: result.data.codes } };
}

/** Sign-in challenge with a backup code instead of the authenticator app. */
export async function verifyRecoveryCode(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const m = await authMessages();
  const user = await getUser();
  if (!user) return fail("unauthorized", m("mfa_msg_sign_in_again"));
  const code = String(formData.get("recoveryCode") ?? "").trim();
  if (code.length < 6 || code.length > 64) return fail("validation", m("mfa_msg_backup_format"));
  if (await isLockedOut("mfa", user.id)) return fail("locked", m("mfa_msg_locked"));

  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.recoveryCodes.verify({ code });
  if (error) {
    await recordFailure("mfa", user.id);
    await audit("auth.mfa_failed", { entityType: "user", entityId: user.id, metadata: { purpose: "recovery_code" } });
    return fail("unauthorized", m("mfa_msg_backup_wrong"));
  }
  await clearFailures("mfa", user.id);
  await supabase.auth.refreshSession();
  await audit("auth.mfa_verified", { entityType: "user", entityId: user.id, metadata: { factor: "recovery_code" } });
  return { ok: true };
}

/** Remove a TOTP factor (account security page). Staff can't remove their last factor. */
export async function removeTotpFactor(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const m = await authMessages();
  const user = await getUser();
  if (!user) return fail("unauthorized", m("mfa_msg_sign_in_again"));
  if (user.aal !== "aal2") return fail("step_up_required", m("mfa_msg_verify_first"));
  const factorId = z.uuid().safeParse(formData.get("factorId"));
  if (!factorId.success) return fail("validation", m("mfa_msg_unknown_factor"));

  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const verifiedTotp = (factors?.totp ?? []).filter((f) => f.status === "verified");
  const isStaffUser = user.roles.some((r) => r === "kitchen" || r === "ops" || r === "owner");
  if (isStaffUser && verifiedTotp.length <= 1) {
    return fail("forbidden", m("mfa_msg_keep_one"));
  }
  const { error } = await supabase.auth.mfa.unenroll({ factorId: factorId.data });
  if (error) return fail("unknown", m("mfa_msg_remove_failed"));
  await supabase.auth.refreshSession();
  // CLAUDE.md §5.7: an MFA change signs out every other session.
  await supabase.auth.signOut({ scope: "others" });
  await audit("auth.mfa_disabled", { entityType: "user", entityId: user.id, metadata: { factor: "totp" } });
  return { ok: true, message: m("mfa_msg_removed") };
}
