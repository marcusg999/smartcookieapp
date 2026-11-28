import { randomUUID } from "node:crypto";

import { expect, test } from "./support/fixtures";
import { drainEmailQueueFully } from "./support/cron";
import { signResendEvent } from "./support/resend";
import { admin } from "./support/supabase";

// Group 3a: Resend delivery webhooks → email log statuses and suppression.
// Uses the test-only webhook secret set by playwright.config (local only).
test.skip(({ isMobile }) => isMobile, "API flow, runs once");

const event = (type: string, emailId: string, to: string, extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    type,
    created_at: new Date().toISOString(),
    data: {
      email_id: emailId,
      created_at: new Date().toISOString(),
      to: [to],
      from: "a@b.c",
      subject: "s",
      message_id: "m",
      ...extra,
    },
  });

test("delivery reports update the log; a hard bounce stops further email to that address @local-only", async ({
  request,
}) => {
  const to = `bounce-${randomUUID().slice(0, 8)}@example.com`;
  const emailId = `em_${randomUUID()}`;
  // Service role: fixture only (a sent email as the worker would record it).
  await admin
    .from("notifications_log")
    .insert({ to_address: to, template_key: "order_confirmation", status: "sent", provider_id: emailId });

  // Unsigned or wrongly signed requests are rejected.
  const body = event("email.delivered", emailId, to);
  expect(
    (
      await request.post("/api/webhooks/resend", { data: body, headers: { "content-type": "application/json" } })
    ).status(),
  ).toBe(400);
  const forged = signResendEvent(body, undefined, `whsec_${Buffer.from("wrong-secret").toString("base64")}`);
  expect((await request.post("/api/webhooks/resend", { data: body, headers: forged })).status()).toBe(400);

  // Delivered, and the same delivery retried.
  const headers = signResendEvent(body);
  const first = await request.post("/api/webhooks/resend", { data: body, headers });
  expect(first.status()).toBe(200);
  expect((await first.json()).result).toBe("applied");
  expect((await (await request.post("/api/webhooks/resend", { data: body, headers })).json()).result).toBe("duplicate");
  const { data: delivered } = await admin
    .from("notifications_log")
    .select("status, delivered_at")
    .eq("provider_id", emailId)
    .single();
  expect(delivered).toMatchObject({ status: "delivered" });
  expect(delivered!.delivered_at).not.toBeNull();

  // A permanent bounce marks it bounced and suppresses the address.
  const bounce = event("email.bounced", emailId, to, {
    bounce: { type: "Permanent", subType: "General", message: "No such mailbox" },
  });
  expect(
    (await request.post("/api/webhooks/resend", { data: bounce, headers: signResendEvent(bounce) })).status(),
  ).toBe(200);
  const { data: bounced } = await admin
    .from("notifications_log")
    .select("status, delivery_detail")
    .eq("provider_id", emailId)
    .single();
  expect(bounced).toMatchObject({ status: "bounced", delivery_detail: "Permanent · General · No such mailbox" });

  // The next email to that address is skipped instead of sent.
  const { data: queued } = await admin
    .from("notifications_log")
    .insert({ to_address: to, template_key: "order_confirmation", status: "queued" })
    .select("id")
    .single();
  await drainEmailQueueFully();
  const { data: after } = await admin.from("notifications_log").select("status, error").eq("id", queued!.id).single();
  expect(after).toMatchObject({ status: "skipped", error: "address suppressed (hard_bounce)" });
});

test("events we don't track are acknowledged and ignored @local-only", async ({ request }) => {
  const body = event("email.opened", `em_${randomUUID()}`, "x@example.com");
  const res = await request.post("/api/webhooks/resend", { data: body, headers: signResendEvent(body) });
  expect(res.status()).toBe(200);
  expect((await res.json()).ignored).toBe("email.opened");
});
