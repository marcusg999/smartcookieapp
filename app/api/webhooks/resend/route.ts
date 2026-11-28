import { NextResponse } from "next/server";
import { Resend } from "resend";

import { resendEventSchema, toEmailEventArgs } from "@/lib/email/delivery";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * Resend delivery webhooks (Group 3a): delivered, bounced, marked as spam,
 * failed. 1. Verify the signature on the RAW body (Standard Webhooks, via
 * the Resend SDK); reject anything else. 2. record_email_event() claims the
 * event id first, so a retried delivery is a no-op. A failure returns 500 so
 * Resend retries.
 */
export async function POST(request: Request) {
  if (!env.RESEND_WEBHOOK_SECRET) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const raw = await request.text();
  if (raw.length > 64_000) return NextResponse.json({ error: "Too large" }, { status: 413 });
  // Resend sends svix-* headers; the Standard Webhooks names are accepted too.
  const header = (name: string) => request.headers.get(`svix-${name}`) ?? request.headers.get(`webhook-${name}`);
  const id = header("id");
  const timestamp = header("timestamp");
  const signature = header("signature");
  let verified: unknown;
  try {
    if (!id || !timestamp || !signature) throw new Error("missing signature headers");
    // Verification is local (no API call): the key passed here is never used.
    verified = new Resend(env.RESEND_API_KEY).webhooks.verify({
      payload: raw,
      headers: { id, timestamp, signature },
      webhookSecret: env.RESEND_WEBHOOK_SECRET,
    });
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const parsed = resendEventSchema.safeParse(verified);
  if (!parsed.success) return NextResponse.json({ ok: true, ignored: "unrecognised payload" });
  const args = toEmailEventArgs(id!, parsed.data);
  if (!args) return NextResponse.json({ ok: true, ignored: parsed.data.type });

  // Service role: webhooks have no user session; the verified signature is
  // the authentication, and only record_email_event() is called.
  const { data, error } = await createAdminClient().rpc("record_email_event", args);
  if (error) {
    console.error("resend webhook failed", { type: args.p_type, code: error.code });
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, result: data });
}
