import { createHmac, randomUUID } from "node:crypto";

/**
 * Test-only Resend webhook secret (Standard Webhooks format: "whsec_" +
 * base64 key). playwright.config passes it to the e2e server.
 */
export const RESEND_WEBHOOK_SECRET =
  process.env.RESEND_WEBHOOK_SECRET ?? `whsec_${Buffer.from("e2e-only-resend-webhook-secret-000").toString("base64")}`;

/** Signs a payload the way Resend does (svix-id / svix-timestamp / svix-signature). */
export function signResendEvent(body: string, id = `msg_${randomUUID()}`, secret = RESEND_WEBHOOK_SECRET) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const signature = createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest("base64");
  return {
    "svix-id": id,
    "svix-timestamp": timestamp,
    "svix-signature": `v1,${signature}`,
    "content-type": "application/json",
  };
}
