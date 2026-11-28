import { describe, expect, it } from "vitest";

import { fillPlaceholders, legalVars } from "./legal";

const text = (m: Record<string, string>) => (k: string) => m[k] ?? "";

describe("legal placeholders", () => {
  it("fills text nodes and leaves links alone", () => {
    const vars = legalVars(
      text({ "legal.legal_name": "Smart Cookie LLC", "legal.mailing_address": "1 Main St" }),
      { business_name: "Smart Cookie", contact_email: "hi@example.com" },
      "2026-12-01T12:00:00Z",
    );
    const out = fillPlaceholders(
      {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "{{legal_name}} at {{ mailing_address }}, {{contact_email}}, from {{effective_date}}. {{other}}",
              },
              { type: "text", text: "mail", marks: [{ type: "link", attrs: { href: "mailto:{{contact_email}}" } }] },
            ],
          },
        ],
      },
      vars,
    );
    const p = out!.content![0]!.content!;
    expect(p[0]!.text).toBe("Smart Cookie LLC at 1 Main St, hi@example.com, from December 1, 2026. {{other}}");
    expect(p[1]!.marks![0]!.attrs!.href).toBe("mailto:{{contact_email}}");
  });

  it("falls back to the business name and settings when legal details are unfilled", () => {
    const vars = legalVars(
      text({ "legal.legal_name": "[Business legal name]", "legal.contact_email": "[email]" }),
      {
        business_name: "Smart Cookie",
        contact_email: "hello@example.com",
      },
      null,
    );
    expect(vars.legal_name).toBe("Smart Cookie");
    expect(vars.contact_email).toBe("hello@example.com");
    expect(vars.effective_date).toBe("");
  });
});
