# Staging on Netlify + Supabase (demo for Hannah)

A short path to a staging site Hannah can click through. The full production runbook is `docs/go-live.md`; this file covers what's different on Netlify and what a demo needs.

## 1. Supabase (staging project)

1. Database → Extensions: turn on **pg_cron** (and `pgcrypto`, usually on already) before pushing migrations.
2. Push the schema and load reference data:
   ```bash
   pnpm exec supabase link --project-ref <staging-ref>
   ```
   ```bash
   git pull
   ```
   ```bash
   pnpm exec supabase db push --remote
   ```
   (Newer Supabase CLIs target the local database unless you pass `--remote`. It asks for the database password; don't paste that anywhere else.)
   ```bash
   SUPABASE_DB_URL='<staging direct connection string>' pnpm db:bootstrap
   ```
3. **Demo data (staging only, optional but recommended for the walkthrough)**: Smart Cookie's real menu first, then weeks, plans, zones, a school, sample families and an order for the kitchen views.

   ```bash
   SUPABASE_DB_URL='<staging direct connection string>' pnpm db:menu
   ```

   ```bash
   psql '<staging direct connection string>' -v ON_ERROR_STOP=1 -f supabase/seed.sql
   ```

   No terminal? Paste all of `supabase/menu-smart-cookie.sql` into Supabase → **SQL Editor** and click **Run** instead (paste the file itself, not the command above).

   Then the meal-box plans and $120 minimum, and the dinner / allergy wording (same two ways each: the `pnpm` command, or paste `supabase/plans-smart-cookie.sql`, then `supabase/wording-smart-cookie.sql`, into the SQL Editor):

   ```bash
   SUPABASE_DB_URL='<staging direct connection string>' pnpm db:plans
   ```

   ```bash
   SUPABASE_DB_URL='<staging direct connection string>' pnpm db:wording
   ```

   **Staging already has the old sample meals?** Run only `pnpm db:menu`, `pnpm db:plans` and `pnpm db:wording` (above), or paste each file into the SQL Editor. `db:menu` retires the sample meals and puts the real menu on the current and upcoming weeks; past orders keep their details.
   Then **delete the seed accounts right away**: their password and TOTP secret are published in this repo, so on a public URL anyone could sign in as the owner.

   ```bash
   psql '<staging direct connection string>' -c "delete from auth.users where email like '%@smartcookie.test';"
   ```

   The demo menu, families' households and orders stay (households become "closed", which is fine for a demo).

4. Authentication → URL configuration: **Site URL** = your Netlify URL (e.g. `https://smartcookie-staging.netlify.app`); **Redirect URLs**: `https://smartcookie-staging.netlify.app/**`.
5. Authentication → Hooks: enable **Custom Access Token** → `public.custom_access_token_hook`. **Required**: without it staff tokens carry no role, and every `/admin` page (including the authenticator setup) shows a blank page / "not found".
6. Authentication → Settings: email confirmations on, minimum password 12 (letters + digits), leaked-password protection on, MFA (TOTP) on.
7. Authentication → Email templates: paste the files from `supabase/templates/`.
8. **Email for sign-up/magic links**: Supabase's built-in mailer only sends a couple of emails an hour. Either set up Resend SMTP (go-live §1), or for the demo create accounts in Authentication → Users → Add user (auto-confirm) and sign in with a password.

## 2. Netlify

1. New site from the GitHub repo, branch `main` (or a `staging` branch). `netlify.toml` sets the build (`pnpm build`, Node 22); Next.js is handled by Netlify's adapter automatically.
2. Site configuration → Environment variables (the app checks them at startup):

   | Variable                                                           | Staging value                                                                                           |
   | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
   | `NEXT_PUBLIC_APP_ENV`                                              | `staging`                                                                                               |
   | `NEXT_PUBLIC_SITE_URL`                                             | your Netlify URL                                                                                        |
   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | staging project (Settings → API)                                                                        |
   | `SUPABASE_SECRET_KEY`                                              | staging secret key (server only)                                                                        |
   | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`          | Stripe **test** keys (`pk_test_…`, `sk_test_…`). With `sk_test_dummy` payments run in mock mode instead |
   | `STRIPE_WEBHOOK_SECRET`                                            | from the test-mode webhook (step 3)                                                                     |
   | `RESEND_API_KEY`                                                   | `re_dummy` (no app emails sent) or a real Resend key + `EMAIL_FROM`                                     |
   | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`           | Cloudflare's test keys from `.env.example`, or a real Turnstile widget for the Netlify domain           |
   | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`               | the `.env.example` placeholders (in-memory rate limits on staging) or a real Upstash database           |
   | `NEXT_PUBLIC_SENTRY_DSN`                                           | placeholder from `.env.example`, or a Sentry staging project                                            |
   | `CRON_SECRET`                                                      | 32+ random characters                                                                                   |
   | `RESEND_WEBHOOK_SECRET` (optional)                                 | the Resend webhook's signing secret (`whsec_…`), only once real email is set up; leave unset otherwise  |

   **Placeholder formats that pass the startup check** (staging demo without real services):

   | Variable                                                                             | Placeholder                                                                        |
   | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
   | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` / `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | `pk_test_dummy` / `sk_test_dummy` / `whsec_dummy` (payments run in mock mode)      |
   | `RESEND_API_KEY`                                                                     | `re_dummy` (no app emails are sent)                                                |
   | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`                                                     | `1x00000000000000000000AA` (Cloudflare's always-pass test key, exactly as written) |
   | `TURNSTILE_SECRET_KEY`                                                               | `1x0000000000000000000000000000000AA`                                              |
   | `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`                                | `https://example.upstash.io` / `dummy`                                             |
   | `NEXT_PUBLIC_SENTRY_DSN`                                                             | `https://examplePublicKey@o0.ingest.us.sentry.io/0`                                |
   | `SUPABASE_SECRET_KEY`                                                                | the real staging key (starts `sb_secret_` or `eyJ`)                                |
   - Empty values fail the build: every variable needs a value.
   - `NEXT_PUBLIC_*` values are baked in at build time: **redeploy** after changing one (a wrong Turnstile site key shows "Please complete the security check").
   - Netlify's secret scanner fails the build when placeholder values appear in the output. While placeholders are used, add `SECRETS_SCAN_OMIT_KEYS` = `TURNSTILE_SECRET_KEY,UPSTASH_REDIS_REST_TOKEN,RESEND_API_KEY`. Remove it once real keys are set.
   - "Site not found" on the Netlify URL means no deploy has succeeded yet.

3. Stripe (test mode) → Developers → Webhooks → add `https://<netlify-url>/api/webhooks/stripe` with the events listed in go-live §2; copy the signing secret into `STRIPE_WEBHOOK_SECRET`; redeploy.
4. **Scheduled jobs**: Netlify ignores `vercel.json`. `netlify/functions/cron-*.mts` are Netlify Scheduled Functions that call the job routes with `CRON_SECRET` (email worker every minute, school invoices and payment health daily). Check they appear under Logs → Functions after the first deploy. The database jobs (cutoff, reminders, auto-fill) run inside Supabase with `pg_cron`.
5. Rate limits use Netlify's trusted `x-nf-client-connection-ip` header.

## 3. Owner account for Hannah

1. Authentication → Users → Add user: Hannah's email, a strong password, auto-confirm (or let her sign up at `/sign-up` if SMTP is set).
2. Make her the owner:
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=<staging url> SUPABASE_SECRET_KEY=<staging secret> pnpm owner:bootstrap hannah@example.com
   ```
3. She signs in at `/sign-in`, is sent to set up her authenticator app (TOTP), and lands in `/admin`.
4. Optional: a demo parent account (Add user, auto-confirm) to show ordering.

## 4. Load or refresh the legal pages and guides

- `pnpm db:bootstrap` (again) adds the new policy pages (Terms, Privacy, Automatic Renewal, Food Safety, School Terms, Accessibility, Cookies) and refreshes any that were never published. Pages the owner already published are left alone.
- Admin → Content → Site text → **Legal details**: fill in the legal business name, mailing address and privacy email; every policy uses them.
- The family how-to guide is served from `/guides/smart-cookie-family-guide.pdf`; the staff guide from `/admin/guide` (staff only).

## 5. Check before the demo

- `https://<netlify-url>/api/health` returns `{"ok":true,…}`.
- Public site, `/menu`, `/plans`, `/sign-in` load.
- As a parent: onboarding → order → allergy confirmation → pay with test card `4242 4242 4242 4242`.
- As Hannah: Admin → This Week, Kitchen → Cook list / Labels, Content (edit and publish a heading), Pilot.

## Netlify notes

- Function time limit: Netlify's default for server routes is short (10 s, raisable on paid plans). Fine for a demo; the monthly school-invoice job can take longer with many schools, so raise the limit or move to Vercel for production if needed.
- Preview deploys get their own URLs: add them to Supabase's redirect allow-list if you want sign-in to work there.
