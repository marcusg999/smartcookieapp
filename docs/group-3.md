# Group 3: delivery tracking, two-step wording, passkey test, ingredient roll-up, faster home page

What was built, how to test it, and known gaps. The site stays a staging/demo
until Hannah reviews it and connects her own Stripe account.

## 3a. Email delivery tracking

- `POST /api/webhooks/resend`: verifies the Standard Webhooks signature with the Resend SDK (`svix-*` headers, `RESEND_WEBHOOK_SECRET`), validates with Zod, and records each event once (`resend_events`).
- The email log (Admin → Content → Emails → an email → "Recently sent") now shows **delivered**, **bounced**, **complained** (marked as spam) and **failed**, with the reason. A status only moves forward, whatever order Resend delivers events in.
- **Suppression** (`email_suppressions`, keyed by the address's SHA-256 hash, so no readable address is stored):
  - a permanent bounce, or an address Resend suppresses: no more email of any kind;
  - a spam complaint: no more menu or reminder emails (order, payment and security emails still go), and that account's optional email preferences are turned off.
- Admin → Content → Emails → "Addresses we've stopped emailing": the owner can check an address and click "Send to this address again". The change is audited.
- The worker skips suppressed addresses before sending.
- Setup: `docs/go-live.md` §3 (webhook URL, events, secret). Without the secret, the endpoint answers 503 and nothing changes.

## 3b. Staff two-step pages from the CMS

- Every word on `/admin/mfa/enroll`, `/admin/mfa/challenge`, the "Confirm it's you" dialog, backup codes and the authenticator section of Account → Security is now in Content → Site text → "Two-step sign-in" (`auth.mfa_*`), with server messages through `authMessages()`.
- `components/mfa` and `app/admin/mfa` are covered by the "no hard-coded copy" test.
- **Fix found on the way:** a content key missing from the database (e.g. right after a deploy that adds it, before `bootstrap.sql` runs) now shows its launch wording instead of an empty label. The owner's edits, even empty ones, still win.

## 3c. Automated passkey test

- `e2e/passkeys.spec.ts` uses Chromium's virtual authenticator to add a passkey, sign out, sign in with the passkey only, then remove it and check that it no longer works. It runs locally (relying party `localhost`, tagged `@local-only`).

## 3d. Ingredient roll-up on the cook list

- New tables: `ingredients` (each with one unit: g, kg, ml, l, oz, lb, each, cup, tbsp, tsp) and `menu_item_ingredients` (amount per portion). Kitchen, ops and the owner can read them; only the owner edits them.
- Menu → Items → a meal → **Ingredients for the cook list**: amounts for one portion. Typing a name reuses an existing ingredient.
- The cook list adds an **Ingredients** section: the whole week (the shopping list) and each day, as portions × amount. Large amounts are shown in kg / l / lb. Meals with no ingredients yet are listed, so totals are never silently short. Download it with **Ingredients CSV**.
- The roll-up uses the same meals as the cook list (paid, no unresolved allergy conflicts). Allergy-modified portions use the same recipe.
- The demo data has ingredients for four meals: mac & cheese, broccoli bake, teriyaki chicken and quesadilla.

## 3e. Faster home page

- The browser Sentry SDK (~120 KB) no longer loads with every page. It loads after the page is idle, only when a real DSN is configured. Error boundaries load it on demand to report. With the placeholder DSN (staging) it never downloads.
- Lighthouse, mobile with simulated slow 4G, median of 5 runs on the same machine, before → after:
  - score 90 → 93
  - largest paint 3.48 s → 3.23 s
  - blocking time 86 → 46 ms
  - page weight 461 → 396 KB
- I also tried dropping the italic body font; it made no consistent difference, so it stays.

## Also

- Public lists (plans, FAQs, testimonials, footer pages) no longer cache an empty result for an hour when the database briefly errors.
- Instagram link: https://www.instagram.com/smartcookielosangeles.

## How to test

- `pnpm db:test`: `group3_email.test.sql` and `group3_ingredients.test.sql`.
- `pnpm test`: `lib/email/delivery.test.ts`, the ingredient roll-up in `lib/kitchen/logic.test.ts`, no hard-coded copy, guarded server actions.
- e2e:
  - `e2e/email-delivery.spec.ts`: signed webhooks, retries, bounce leading to suppression and a skipped send, ignored events;
  - `e2e/passkeys.spec.ts`;
  - `e2e/kitchen.spec.ts`: the owner adds an ingredient, and the cook list and CSV total it.

## Known gaps

- Delivery tracking needs real Resend email first. On the staging demo (`re_dummy`) nothing is sent, so nothing is tracked.
- Ingredients have no cost, supplier or pack size yet (shopping is in recipe units), and the cook list PDF doesn't include them (the CSV and screen do).
- The passkey test needs the local stack; CI runs it with the local Supabase, not against staging.
