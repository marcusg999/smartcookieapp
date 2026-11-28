import "server-only";

import { z } from "zod";

/**
 * Resend webhook events we record (Group 3a). The SDK's types list more
 * (opened, clicked, received…); those are ignored: we don't track opens or
 * clicks.
 */
export const TRACKED_EVENTS = [
  "email.sent",
  "email.delivered",
  "email.delivery_delayed",
  "email.bounced",
  "email.complained",
  "email.failed",
  "email.suppressed",
] as const;

export const resendEventSchema = z.object({
  type: z.string().max(60),
  created_at: z.string().max(40),
  data: z
    .object({
      email_id: z.string().min(1).max(200),
      created_at: z.string().max(40).optional(),
      to: z.array(z.string().max(320)).max(50).default([]),
      bounce: z
        .object({
          type: z.string().max(60),
          subType: z.string().max(60).optional(),
          message: z.string().max(500).optional(),
        })
        .optional(),
      failed: z.object({ reason: z.string().max(500) }).optional(),
      suppressed: z.object({ type: z.string().max(60).optional(), message: z.string().max(500).optional() }).optional(),
    })
    .passthrough(),
});
export type ResendEvent = z.infer<typeof resendEventSchema>;

/** Arguments for record_email_event() from a verified event, or null to ignore it. */
export function toEmailEventArgs(eventId: string, event: ResendEvent) {
  if (!(TRACKED_EVENTS as readonly string[]).includes(event.type)) return null;
  const occurred = Date.parse(event.created_at);
  const detail =
    event.type === "email.bounced"
      ? [event.data.bounce?.type, event.data.bounce?.subType, event.data.bounce?.message].filter(Boolean).join(" · ")
      : event.type === "email.failed"
        ? event.data.failed?.reason
        : event.type === "email.suppressed"
          ? (event.data.suppressed?.message ?? event.data.suppressed?.type)
          : undefined;
  return {
    p_event_id: eventId,
    p_type: event.type,
    p_provider_id: event.data.email_id,
    p_occurred_at: new Date(Number.isNaN(occurred) ? Date.now() : occurred).toISOString(),
    p_to: event.data.to,
    p_bounce_type: event.data.bounce?.type ?? null,
    p_detail: detail ? detail.slice(0, 300) : null,
  };
}
