# Group 2: finishing touches before launch

What was built after Phase 10, how to test it, and known gaps.

## 2a. Sign-in, sign-up and reset wording from the CMS

- Every word on `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password` and `/pilot-code`, including errors from the server, comes from content blocks `auth.*` (Admin → Content → Site text → "Sign in & sign up"). Defaults are in `lib/content/auth-registry.ts`.
- Server actions use `authMessages()` (`lib/auth/auth-messages.ts`), which falls back to the launch wording if a block is empty.
- The password-strength meter shows CMS wording for its score and hints (`passwordStrength()` now returns hint codes).
- `app/(auth)` and `components/auth` are now covered by the "no hard-coded copy" test.

## 2b. Price-change notice (California Automatic Renewal Law)

- Plan builder → "Move current subscribers at their next renewal" calls `schedule_plan_price_change()`: each live subscriber is emailed straight away (`subscription_price_change` template), and the new price applies at their first renewal at least N days later (Settings → Email → "Price change notice", 7–30, default 14).
- A job every 15 minutes (`/api/cron/subscriptions`, Netlify `cron-subscriptions`, Vercel cron) switches due subscriptions in Stripe without proration. Cancelling first drops the pending change.

## 2c. Plan rollover

- Plans with "roll over unused meals" carry a week's unused meals (up to the plan maximum) into the family's next week that isn't skipped, when the week is closed. Rolled-over meals are a household-wide bonus used once each child's weekly share is spent, in the SQL pricing and the client preview alike.

## 2d. Charging auto-filled plan orders

- Auto-filled orders that still owe money (a delivery fee or extras) are charged off-session to the plan's saved card, once per order, by the same 15-minute job. A failure leaves "Pay now" and emails the family a payment reminder. Skipped in Stripe mock mode.

## 2e. Pilot mode for Google, Apple and email-link sign-ups

- In pilot mode, a new account without a valid invite code is created **pending**: a profile only, with no role and no household. After signing in, the person is sent to `/pilot-code` to enter their code (`redeem_pilot_code()`, rate-limited, Zod-validated); the account is then set up as a pilot household.
- `requireUser()` and `postSignInDestination()` send pending accounts to `/pilot-code`.

## Also in this group

- **Backup codes:** Account → Security → "Generate new backup codes" (needs a fresh authenticator code; the old set stops working).
- **Legal pages and footer:** the footer has Explore, Company and Legal columns plus a copyright line. Policy pages ship in `bootstrap.sql` (source: `scripts/legal/pages.md`, `pnpm legal:seed`): Terms of Service, Privacy Policy (CCPA notice at collection), Automatic Renewal Terms, Refund & Cancellation, Allergy Policy, Food Safety & Reheating, School Ordering Terms, Accessibility, Cookie Notice. `{{legal_name}}`, `{{contact_email}}` etc. are filled from Content → Legal details and Settings. The page editor chooses each page's footer column and order. Sign-up shows "By creating an account, you agree to our Terms of Service and acknowledge our Privacy Policy."
- **How-to guides:** colorful PDFs built from real app screens. Family guide: `public/guides/smart-cookie-family-guide.pdf`, linked from the home page ("New here?"), the welcome page and the footer. Staff guide: `docs/guides/smart-cookie-owner-guide.pdf`, served to signed-in staff at `/admin/guide` (sidebar link). Words: `scripts/guides/content.mjs`; screens: `pnpm guides:screens` (local only); build: `pnpm guides:build`.
- **Video scripts:** `docs/guides/video-family.md` and `video-owner.md`, generated from the same words: scene timings, voiceover, on-screen text, callouts, palette and a Higgsfield prompt starter.
- **Bug fix:** Admin → Plans was always empty (and a customer's plan name was missing) because `subscriptions` has two foreign keys to `plans`; the queries now name `subscriptions_plan_id_fkey`.

## How to test

- `pnpm db:test`: `supabase/tests/group2.test.sql` (rollover, price-change notice and email, due changes, cancel drops change, auto-charge queue, pending pilot accounts and redeeming) and `legal.test.sql` (footer columns through `pages_public`, drafts hidden, read-only for anon).
- `pnpm test`: rollover pricing, placeholder filling, guarded server actions, no hard-coded copy.
- `e2e/legal-guides.spec.ts`: footer Legal links, every policy page loads with no `{{…}}` left, sign-up consent links, family guide PDF, staff guide is staff-only, Plans list regression.

## Known gaps

- The policies are a careful starting point, not legal advice: a California lawyer should review them before launch.
- The Automatic Renewal Terms say "at least 14 days"; if the owner sets the notice period lower in Settings, that page must be edited to match.
- Signing up "as a school" with Google/Apple while pilot mode is on leaves a pending account that becomes a parent account after the code; the school can then be requested from the account.
- Guide screenshots show demo data and must be refreshed by hand after big UI changes.
- The video itself isn't made here; the scripts are ready for Higgsfield.
