-- Legal pages and the footer (pgTAP): what anon can read through pages_public.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into public.pages (slug, title, body_draft, is_published, footer_group, footer_order)
  values ('draft-policy', 'Draft policy', '{"type":"doc"}', false, 'legal', 1);
insert into public.pages (slug, title, body_draft, body_published, is_published, published_at, footer_group, footer_order)
  values ('test-legal', 'Test legal', '{"type":"doc"}', '{"type":"doc"}', true, now(), 'legal', 3);

select throws_ok($$ insert into public.pages (slug, title, footer_group) values ('bad-group', 'Bad', 'sidebar') $$,
  '23514', null, 'footer_group only accepts company, legal or hidden');

set local role anon;
select is((select footer_group from public.pages_public where slug = 'test-legal'), 'legal', 'anon sees a published page''s footer column');
select is((select footer_order from public.pages_public where slug = 'test-legal'), 3::smallint, 'and its order');
select is((select count(*)::int from public.pages_public where slug = 'draft-policy'), 0, 'unpublished pages stay hidden');
select throws_ok($$ select body_draft from public.pages limit 1 $$, '42501', null, 'anon can''t read the pages table directly');
select throws_ok($$ update public.pages_public set title = 'x' $$, null::char(5), null, 'anon can''t write through the view');
reset role;

select * from finish();
rollback;
