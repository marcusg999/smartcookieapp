-- Group 2 (pgTAP): plan rollover, California price-change notice, charging
-- auto-filled plan orders, and pilot accounts that sign up without a code.
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

create function pg_temp.mk_user(p_id uuid, p_email text, p_code text default null) returns void language sql as $$
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data,
                          raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email, '', now(), '{}',
          case when p_code is null then '{}'::jsonb else jsonb_build_object('pilot_code', p_code) end, now(), now());
$$;
create function pg_temp.act_as(p_id uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end; $$;
create function pg_temp.reset_role() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end; $$;
grant execute on all functions in schema pg_temp to authenticated, anon;
create temp table fx (k text primary key, v uuid);
grant select on fx to authenticated, anon;

-- Owner and a plan family.
select pg_temp.mk_user('2b000000-0000-4000-8000-000000000001', 'owner-g2@test.local');
insert into public.user_roles (user_id, role) values ('2b000000-0000-4000-8000-000000000001', 'owner');
select pg_temp.mk_user('2b000000-0000-4000-8000-000000000002', 'family-g2@test.local');
insert into fx select 'hh', household_id from public.household_members where user_id = '2b000000-0000-4000-8000-000000000002';
insert into public.plans (id, name, slug, meals_per_interval, allowance_unit, price_cents, rollover_unused, max_rollover)
  values ('2b100000-0000-4000-8000-000000000001', 'G2 Five', 'g2-five', 5, 'per_household', 2000, true, 2);
insert into public.subscriptions (id, household_id, plan_id, status, quantity, stripe_subscription_id, current_period_end)
  values ('2b200000-0000-4000-8000-000000000001', (select v from fx where k = 'hh'), '2b100000-0000-4000-8000-000000000001',
          'active', 1, 'sub_g2_test', now() + interval '3 days');

-- ─── 1. Rollover ────────────────────────────────────────────────────────────
insert into public.menu_weeks (id, week_start, status) values
  ('2b300000-0000-4000-8000-000000000001', '2033-01-03', 'published'),
  ('2b300000-0000-4000-8000-000000000002', '2033-01-10', 'published'),
  ('2b300000-0000-4000-8000-000000000003', '2033-01-17', 'published');
-- Week 1: 2 of 5 meals used (3 unused, plan keeps at most 2). Week 2 is skipped.
insert into public.subscription_allowances (subscription_id, menu_week_id, meals_allowed, meals_used, skipped) values
  ('2b200000-0000-4000-8000-000000000001', '2b300000-0000-4000-8000-000000000001', 5, 2, false),
  ('2b200000-0000-4000-8000-000000000001', '2b300000-0000-4000-8000-000000000002', 0, 0, true);
update public.menu_weeks set status = 'closed' where id = '2b300000-0000-4000-8000-000000000001';
select is((select rolled_out from public.subscription_allowances where menu_week_id = '2b300000-0000-4000-8000-000000000001'), 2,
  'closing a week rolls unused meals out, capped at the plan maximum');
select is((select rolled_over_in from public.subscription_allowances where menu_week_id = '2b300000-0000-4000-8000-000000000002'), 0,
  'a skipped week receives no rollover');
select is((select rolled_over_in from public.subscription_allowances where menu_week_id = '2b300000-0000-4000-8000-000000000003'), 2,
  'the next week that isn''t skipped receives the meals');
update public.menu_weeks set status = 'published' where id = '2b300000-0000-4000-8000-000000000001';
update public.menu_weeks set status = 'closed' where id = '2b300000-0000-4000-8000-000000000001';
select is((select rolled_over_in from public.subscription_allowances where menu_week_id = '2b300000-0000-4000-8000-000000000003'), 2,
  'closing a week again doesn''t roll meals over twice');
update public.plans set rollover_unused = false where id = '2b100000-0000-4000-8000-000000000001';
insert into public.subscription_allowances (subscription_id, menu_week_id, meals_allowed, meals_used)
  values ('2b200000-0000-4000-8000-000000000001', '2b300000-0000-4000-8000-000000000003', 5, 0)
  on conflict (subscription_id, menu_week_id) do update set meals_allowed = 5;
select is(public._apply_week_rollover('2b300000-0000-4000-8000-000000000003'), 0, 'plans without rollover carry nothing');
update public.plans set rollover_unused = true where id = '2b100000-0000-4000-8000-000000000001';
select pg_temp.act_as('2b000000-0000-4000-8000-000000000002');
select throws_ok($$ select public._apply_week_rollover('2b300000-0000-4000-8000-000000000001') $$, '42501', null,
  'families can''t run the rollover');
select pg_temp.reset_role();

-- ─── 2. Price-change notice ─────────────────────────────────────────────────
select pg_temp.act_as('2b000000-0000-4000-8000-000000000002', 'aal2');
select throws_ok($$ select public.schedule_plan_price_change('2b100000-0000-4000-8000-000000000001', 'price_x', 2000, 1) $$,
  '42501', null, 'families can''t schedule price changes');
select pg_temp.act_as('2b000000-0000-4000-8000-000000000001', 'aal1');
select throws_ok($$ select public.schedule_plan_price_change('2b100000-0000-4000-8000-000000000001', 'price_x', 2000, 1) $$,
  '42501', null, 'the owner needs AAL2 to schedule a price change');
select pg_temp.act_as('2b000000-0000-4000-8000-000000000001', 'aal2');
select is(public.schedule_plan_price_change('2b100000-0000-4000-8000-000000000001', 'price_g2_new', 2000, 2400), 1,
  'the owner schedules the change for each live subscriber');
select pg_temp.reset_role();
select ok((select price_change_effective_on >= now() + interval '14 days'
           from public.subscriptions where id = '2b200000-0000-4000-8000-000000000001'),
  'the new price starts at the first renewal at least 14 days after the notice');
select is((select pending_unit_cents from public.subscriptions where id = '2b200000-0000-4000-8000-000000000001'), 2400,
  'the pending price is recorded');
select is((select count(*)::int from public.notifications_log
           where template_key = 'subscription_price_change' and to_address = 'family-g2@test.local'), 1,
  'the family is emailed the notice straight away');
select is((select (payload ->> 'old_cents')::int || '/' || (payload ->> 'new_cents') from public.notifications_log
           where template_key = 'subscription_price_change' and to_address = 'family-g2@test.local'), '2000/2400',
  'the notice carries the old and new amounts');
select is((select count(*)::int from public.due_price_changes()), 0, 'nothing is due during the notice period');
update public.subscriptions set price_change_effective_after = now() - interval '1 minute'
  where id = '2b200000-0000-4000-8000-000000000001';
select is((select pending_price_id from public.due_price_changes()), 'price_g2_new', 'once the notice period passes it is due');
select public.mark_price_change_applied('2b200000-0000-4000-8000-000000000001', 'price_g2_new');
select is((select count(*)::int from public.due_price_changes()), 0, 'an applied change is no longer due');
update public.subscriptions set pending_price_id = 'price_g2_later', price_change_applied_at = null
  where id = '2b200000-0000-4000-8000-000000000001';
update public.subscriptions set cancel_at_period_end = true where id = '2b200000-0000-4000-8000-000000000001';
select is((select pending_price_id from public.subscriptions where id = '2b200000-0000-4000-8000-000000000001'), null,
  'cancelling the plan drops a pending price change');
update public.subscriptions set cancel_at_period_end = false where id = '2b200000-0000-4000-8000-000000000001';
select pg_temp.act_as('2b000000-0000-4000-8000-000000000002');
select throws_ok($$ select * from public.due_price_changes() $$, '42501', null, 'families can''t list due price changes');
select pg_temp.reset_role();

-- ─── 3. Charging auto-filled orders ─────────────────────────────────────────
insert into public.orders (id, household_id, menu_week_id, source, status, subtotal_cents, delivery_fee_cents, total_cents)
  values ('2b400000-0000-4000-8000-000000000001', (select v from fx where k = 'hh'), '2b300000-0000-4000-8000-000000000003',
          'subscription', 'pending_payment', 0, 500, 500);
select is((select amount_cents from public.autofill_orders_to_charge() where order_id = '2b400000-0000-4000-8000-000000000001'), 500,
  'an auto-filled plan order that owes a fee is queued for charging');
update public.orders set placed_by = '2b000000-0000-4000-8000-000000000002' where id = '2b400000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.autofill_orders_to_charge() where order_id = '2b400000-0000-4000-8000-000000000001'), 0,
  'orders the family placed themselves are not auto-charged');
update public.orders set placed_by = null, auto_charge_attempted_at = now() where id = '2b400000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.autofill_orders_to_charge() where order_id = '2b400000-0000-4000-8000-000000000001'), 0,
  'each order is charged at most once');
select pg_temp.act_as('2b000000-0000-4000-8000-000000000002');
select throws_ok($$ select * from public.autofill_orders_to_charge() $$, '42501', null, 'families can''t list orders to charge');
select pg_temp.reset_role();

-- ─── 4. Pilot accounts without a code ───────────────────────────────────────
update public.site_settings set pilot_mode = true;
select pg_temp.mk_user('2b000000-0000-4000-8000-000000000003', 'google-g2@test.local');
select ok((select pilot_pending from public.profiles where id = '2b000000-0000-4000-8000-000000000003'),
  'a pilot-mode sign-up without a code is pending');
select is((select count(*)::int from public.user_roles where user_id = '2b000000-0000-4000-8000-000000000003')
          + (select count(*)::int from public.household_members where user_id = '2b000000-0000-4000-8000-000000000003'), 0,
  'a pending account has no role and no household');
select pg_temp.act_as('2b000000-0000-4000-8000-000000000001', 'aal2');
create temp table codes as select public.create_pilot_invite('google-g2@test.local', null) as code;
select pg_temp.act_as('2b000000-0000-4000-8000-000000000003');
select is(public.redeem_pilot_code('SC-XXXX-XXXX'), false, 'a wrong code is refused');
select pg_temp.reset_role();
grant select on codes to authenticated;
select pg_temp.act_as('2b000000-0000-4000-8000-000000000003');
select is(public.redeem_pilot_code((select lower(code) from codes)), true, 'the invite code (any case) is accepted');
select pg_temp.reset_role();
select ok(exists (select 1 from public.user_roles where user_id = '2b000000-0000-4000-8000-000000000003' and role = 'parent')
          and (select h.is_pilot from public.households h join public.household_members m on m.household_id = h.id
               where m.user_id = '2b000000-0000-4000-8000-000000000003'),
  'redeeming sets up a parent account in a pilot household');
update public.site_settings set pilot_mode = false;

select * from finish();
rollback;
