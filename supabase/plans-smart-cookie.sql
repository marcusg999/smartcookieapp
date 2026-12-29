-- ═════════════════════════════════════════════════════════════════════════════
-- Smart Cookie's meal-box plans and box minimum, from Hannah's order form
-- ($30 a box, 5–10 meals a week, 4-meal minimum).
--
-- Safe for staging and production, and safe to run again. Either:
--   SUPABASE_DB_URL='<direct connection string>' pnpm db:plans      (terminal)
-- or paste this whole file into Supabase → SQL Editor and click Run.
-- It is one statement (a DO block), like supabase/menu-smart-cookie.sql.
--
-- What it does:
--   1. Adds two weekly plans for the household: 5 meal boxes ($150) and
--      10 meal boxes ($300), extra boxes $30 each. A plan that already exists
--      (same slug) is left exactly as the owner last edited it.
--   2. Retires the sample plans from the demo data ("3 Lunches / week / child",
--      "5 Lunches / week / child", "Monthly Family Bundle"): archived, never
--      deleted, so anyone already on one keeps it.
--   3. Raises the two demo delivery zones' minimum order to $120 (four boxes),
--      only while they still have the demo's sample minimum. Real zones the
--      owner created are never touched.
-- The matching wording ("dinner", softer allergy wording) is in
-- supabase/wording-smart-cookie.sql.
-- ═════════════════════════════════════════════════════════════════════════════

do $plans$
begin
  insert into public.plans (name, slug, description_rich, audience, billing_interval, meals_per_interval, allowance_unit,
                            price_cents, price_per_extra_meal_cents, includes_snacks, snacks_per_interval,
                            max_skips_per_month, rollover_unused, max_rollover, auto_fill_strategy, sort_order) values
    ('5 meal boxes a week', 'five-boxes-week',
     '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Five dinners or breakfasts every week, $30 a box. Each box feeds two small children."}]}]}',
     'family', 'week', 5, 'per_household', 15000, 3000, false, 0, 2, false, 0, 'favorites', 1),
    ('10 meal boxes a week', 'ten-boxes-week',
     '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Ten dinners or breakfasts every week, $30 a box. Each box feeds two small children."}]}]}',
     'family', 'week', 10, 'per_household', 30000, 3000, false, 0, 2, false, 0, 'favorites', 2)
  on conflict (slug) do nothing;

  update public.plans set archived_at = now(), is_active = false
  where slug in ('3-lunches-week', '5-lunches-week', 'monthly-family-bundle') and archived_at is null;

  update public.delivery_zones set min_order_cents = 12000
  where (id = 'd1000000-0000-4000-8000-000000000001' and min_order_cents = 2500)
     or (id = 'd1000000-0000-4000-8000-000000000002' and min_order_cents = 3000);
end
$plans$;
