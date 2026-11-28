import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { resendEventSchema, toEmailEventArgs } from "./delivery";

const base = { created_at: "2026-12-01T10:00:00.000Z", data: { email_id: "em_1", to: ["a@example.com"] } };

describe("Resend delivery events", () => {
  it("maps a bounce with its type and detail", () => {
    const e = resendEventSchema.parse({
      ...base,
      type: "email.bounced",
      data: { ...base.data, bounce: { type: "Permanent", subType: "General", message: "no mailbox" } },
    });
    expect(toEmailEventArgs("msg_1", e)).toEqual({
      p_event_id: "msg_1",
      p_type: "email.bounced",
      p_provider_id: "em_1",
      p_occurred_at: "2026-12-01T10:00:00.000Z",
      p_to: ["a@example.com"],
      p_bounce_type: "Permanent",
      p_detail: "Permanent · General · no mailbox",
    });
  });

  it("ignores opens and clicks", () => {
    expect(toEmailEventArgs("msg_2", resendEventSchema.parse({ ...base, type: "email.opened" }))).toBeNull();
    expect(toEmailEventArgs("msg_3", resendEventSchema.parse({ ...base, type: "email.clicked" }))).toBeNull();
  });

  it("uses now for an unparseable timestamp and caps the detail", () => {
    const e = resendEventSchema.parse({
      ...base,
      created_at: "not a date",
      type: "email.failed",
      data: { ...base.data, failed: { reason: "x".repeat(400) } },
    });
    const args = toEmailEventArgs("msg_4", e)!;
    expect(Number.isNaN(Date.parse(args.p_occurred_at))).toBe(false);
    expect(args.p_detail).toHaveLength(300);
  });
});
