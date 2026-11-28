-- Group 3a (pgTAP): email delivery tracking and suppression.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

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
values ('00000000-0000-0000-0000-000000000000', '3a000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'owner-g3@test.local', '', now(), '{}', '{}', now(), now()),
       ('00000000-0000-0000-0000-000000000000', '3a000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'Spam-Clicker@test.local', '', now(), '{}', '{}', now(), now());
insert into public.user_roles (user_id, role) values ('3a000000-0000-4000-8000-000000000001', 'owner');
insert into public.email_preferences (user_id, menu_published, cutoff_reminders) values ('3a000000-0000-4000-8000-000000000002', true, true)
  on conflict (user_id) do update set menu_published = true, cutoff_reminders = true;

insert into public.notifications_log (id, to_address, template_key, status, provider_id)
values ('3a100000-0000-4000-8000-000000000001', 'gone@test.local', 'order_confirmation', 'sent', 'em_g3_1'),
       ('3a100000-0000-4000-8000-000000000002', 'spam-clicker@test.local', 'menu_published', 'sent', 'em_g3_2');

-- Delivered, then the same event again (retry), then an older bounce report.
select is(public.record_email_event('evt_1', 'email.delivered', 'em_g3_1', now(), array['gone@test.local']), 'applied', 'a delivery report is applied');
select is((select status from public.notifications_log where provider_id = 'em_g3_1'), 'delivered', 'the email is marked delivered');
select is(public.record_email_event('evt_1', 'email.delivered', 'em_g3_1', now(), array['gone@test.local']), 'duplicate', 'a retried event is a no-op');
select is(public.record_email_event('evt_2', 'email.bounced', 'em_g3_1', now() - interval '1 minute', array['gone@test.local'], 'Permanent', 'Permanent · General · mailbox does not exist'),
  'applied', 'a bounce arriving out of order is applied');
select is((select status from public.notifications_log where provider_id = 'em_g3_1'), 'bounced', 'a bounce beats delivered');
select is(public.email_suppression_reason('GONE@test.local '), 'hard_bounce', 'a hard bounce suppresses the address (case and spaces ignored)');
select is(public.record_email_event('evt_3', 'email.bounced', 'em_none', now(), array['soft@test.local'], 'Transient', 'mailbox full'), 'unknown',
  'an event for an email we did not log is still recorded');
select is(public.email_suppression_reason('soft@test.local'), null, 'a soft bounce does not suppress');

-- A spam complaint: marketing stops, preferences are turned off.
select public.record_email_event('evt_4', 'email.complained', 'em_g3_2', now(), array['spam-clicker@test.local']);
select is((select status from public.notifications_log where provider_id = 'em_g3_2'), 'complained', 'the email is marked complained');
select is(public.email_suppression_reason('spam-clicker@test.local'), 'complaint', 'the address is suppressed for marketing');
select ok((select not menu_published and not cutoff_reminders from public.email_preferences where user_id = '3a000000-0000-4000-8000-000000000002'),
  'optional emails are turned off for that account');

-- Access.
select pg_temp.act_as('3a000000-0000-4000-8000-000000000002');
select throws_ok($$ select public.record_email_event('evt_x', 'email.delivered', 'em_g3_1', now(), '{}') $$, '42501', null,
  'only the webhook (service role) records events');
select is((select count(*)::int from public.email_suppressions), 0, 'families can''t see suppressions');
select throws_ok($$ select public.clear_email_suppression(public._email_hash('gone@test.local')) $$, '42501', null,
  'families can''t clear a suppression');
select pg_temp.act_as('3a000000-0000-4000-8000-000000000001', 'aal2');
select lives_ok($$ select public.clear_email_suppression(encode(extensions.digest('gone@test.local', 'sha256'), 'hex')) $$,
  'the owner at AAL2 can clear a suppression');
select pg_temp.reset_role();
select is(public.email_suppression_reason('gone@test.local'), null, 'a cleared address receives email again');

select * from finish();
rollback;
