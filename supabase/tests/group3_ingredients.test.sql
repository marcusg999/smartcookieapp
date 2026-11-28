-- Group 3d (pgTAP): ingredients per meal: staff read, only the owner writes.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

create function pg_temp.act_as(p_id uuid, p_aal text default 'aal2') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end; $$;
grant execute on all functions in schema pg_temp to authenticated;

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '', now(), '{}', '{}', now(), now()
from (values ('3d000000-0000-4000-8000-000000000001'::uuid, 'owner-g3d@test.local'),
             ('3d000000-0000-4000-8000-000000000002'::uuid, 'kitchen-g3d@test.local'),
             ('3d000000-0000-4000-8000-000000000003'::uuid, 'parent-g3d@test.local')) u(id, email);
insert into public.user_roles (user_id, role) values
  ('3d000000-0000-4000-8000-000000000001', 'owner'), ('3d000000-0000-4000-8000-000000000002', 'kitchen');
insert into public.menu_items (id, name, slug, base_price_cents) values ('3d100000-0000-4000-8000-000000000001', 'G3D Meal', 'g3d-meal', 900);
insert into public.ingredients (id, name, unit) values ('3d200000-0000-4000-8000-000000000001', 'G3D Rice', 'g');
insert into public.menu_item_ingredients values ('3d100000-0000-4000-8000-000000000001', '3d200000-0000-4000-8000-000000000001', 75);

select throws_ok($$ insert into public.ingredients (name, unit) values ('g3d rice ', 'g') $$, '23505', null,
  'the same ingredient and unit can''t be added twice (case and spaces ignored)');

select pg_temp.act_as('3d000000-0000-4000-8000-000000000002');
select is((select quantity from public.menu_item_ingredients where menu_item_id = '3d100000-0000-4000-8000-000000000001'), 75.000::numeric,
  'kitchen staff read meal ingredients');
select throws_ok($$ insert into public.ingredients (name, unit) values ('Kitchen add', 'g') $$, '42501', null, 'kitchen staff can''t add ingredients');
update public.menu_item_ingredients set quantity = 1;
select is((select quantity from public.menu_item_ingredients where menu_item_id = '3d100000-0000-4000-8000-000000000001'), 75.000::numeric,
  'kitchen staff can''t change amounts');

select pg_temp.act_as('3d000000-0000-4000-8000-000000000002', 'aal1');
select is((select count(*)::int from public.ingredients where name = 'G3D Rice'), 0, 'staff below AAL2 see nothing');

select pg_temp.act_as('3d000000-0000-4000-8000-000000000003');
select is((select count(*)::int from public.menu_item_ingredients), 0, 'parents see nothing');

select pg_temp.act_as('3d000000-0000-4000-8000-000000000001');
select lives_ok($$ update public.menu_item_ingredients set quantity = 80 where menu_item_id = '3d100000-0000-4000-8000-000000000001' $$,
  'the owner at AAL2 edits amounts');

set local role anon;
select throws_ok($$ select * from public.ingredients $$, '42501', null, 'anon can''t read ingredients');

select * from finish();
rollback;
