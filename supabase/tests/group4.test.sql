-- Group 4 (pgTAP): school "delivered" email.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

create function pg_temp.act_as(p_id uuid, p_aal text default 'aal2') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end; $$;
create function pg_temp.reset_role() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end; $$;
grant execute on all functions in schema pg_temp to authenticated;

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '4b000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'ops-g4@test.local', '', now(), '{}', '{}', now(), now());
insert into public.user_roles (user_id, role) values ('4b000000-0000-4000-8000-000000000001', 'ops');

create temp table fx as
  select r.organization_id as org from public.user_roles r join auth.users u on u.id = r.user_id
  where u.email = 'school@smartcookie.test' and r.role = 'school_admin' limit 1;
grant select on fx to authenticated;
insert into public.menu_weeks (id, week_start, status) values ('4b300000-0000-4000-8000-000000000001', '2034-01-02', 'published');
insert into public.orders (id, organization_id, menu_week_id, status, fulfillment, delivery_date, total_cents) values
  ('4b400000-0000-4000-8000-000000000001', (select org from fx), '4b300000-0000-4000-8000-000000000001', 'invoiced', 'school_dropoff', '2034-01-02', 0),
  ('4b400000-0000-4000-8000-000000000002', (select org from fx), '4b300000-0000-4000-8000-000000000001', 'invoiced', 'school_dropoff', '2034-01-02', 0);
insert into public.order_items (order_id, item_name, quantity, unit_price_cents, delivery_date) values
  ('4b400000-0000-4000-8000-000000000001', 'Mac', 12, 0, '2034-01-02'),
  ('4b400000-0000-4000-8000-000000000002', 'Wrap', 8, 0, '2034-01-02');

select pg_temp.act_as('4b000000-0000-4000-8000-000000000001');
select is(public.mark_delivered(array['4b400000-0000-4000-8000-000000000001'::uuid], '2034-01-02', true), 1, 'ops mark the first classroom order delivered');
select is(public.mark_delivered(array['4b400000-0000-4000-8000-000000000002'::uuid], '2034-01-02', true), 1, 'and the second one');
select pg_temp.reset_role();

select is((select count(*)::int from public.notifications_log
           where template_key = 'school_delivered' and organization_id = (select org from fx) and to_address = 'school@smartcookie.test'),
  1, 'the school admin gets one delivered email for the day, not one per classroom order');
select is((select (payload ->> 'meal_count')::int from public.notifications_log
           where template_key = 'school_delivered' and organization_id = (select org from fx) limit 1),
  20, 'it counts every meal delivered to the school that day');
select is((select count(*)::int from public.notifications_log n join auth.users u on u.email = n.to_address
           join public.user_roles r on r.user_id = u.id and r.role = 'school_staff'
           where n.template_key = 'school_delivered'), 0, 'school staff (not admins) aren''t emailed');

-- Group 4d: email wording versions.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '4d000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'owner-g4d@test.local', '', now(), '{}', '{}', now(), now());
insert into public.user_roles (user_id, role) values ('4d000000-0000-4000-8000-000000000001', 'owner');
create temp table orig as select subject from public.email_templates where key = 'order_delivered';
grant select on orig to authenticated;

select pg_temp.act_as('4d000000-0000-4000-8000-000000000001');
update public.email_templates set subject = 'G4D new subject' where key = 'order_delivered';
select is((select subject from public.email_template_versions where template_key = 'order_delivered' order by saved_at desc limit 1),
  (select subject from orig), 'saving keeps the wording it replaced');
select is((select replaced_by from public.email_template_versions where template_key = 'order_delivered' order by saved_at desc limit 1),
  '4d000000-0000-4000-8000-000000000001'::uuid, 'and who replaced it');
update public.email_templates set is_active = is_active where key = 'order_delivered';
select is((select count(*)::int from public.email_template_versions where template_key = 'order_delivered'), 1,
  'a save that changes nothing adds no version');
select throws_ok($$ insert into public.email_template_versions (template_key, subject, body_rich, is_active)
                    values ('order_delivered', 'x', '{}', true) $$, '42501', null, 'versions can''t be written directly');
select pg_temp.reset_role();
do $$ begin for i in 1..35 loop update public.email_templates set subject = 'G4D v' || i where key = 'order_delivered'; end loop; end $$;
select is((select count(*)::int from public.email_template_versions where template_key = 'order_delivered'), 30,
  'only the last 30 versions are kept');
select pg_temp.act_as('4b000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.email_template_versions), 0, 'ops staff can''t read email versions');
select pg_temp.reset_role();

-- Group 4e: drivers and routes are ops/owner only.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '4e000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'kitchen-g4e@test.local', '', now(), '{}', '{}', now(), now());
insert into public.user_roles (user_id, role) values ('4e000000-0000-4000-8000-000000000001', 'kitchen');
select pg_temp.act_as('4b000000-0000-4000-8000-000000000001');
select lives_ok($$ insert into public.drivers (id, name) values ('4e100000-0000-4000-8000-000000000001', 'G4E Driver');
                   insert into public.route_stops (delivery_date, stop_key, driver_id, position)
                   values ('2034-01-02', 'school:' || (select org from fx), '4e100000-0000-4000-8000-000000000001', 0) $$,
  'ops add a driver and assign a stop');
select pg_temp.act_as('4e000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.drivers) + (select count(*)::int from public.route_stops), 0,
  'kitchen staff can''t see drivers or routes');
select throws_ok($$ insert into public.drivers (name) values ('Kitchen driver') $$, '42501', null, 'kitchen staff can''t add drivers');
select pg_temp.reset_role();

select * from finish();
rollback;
