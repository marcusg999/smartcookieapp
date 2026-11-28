-- Legal pages in the footer. Each owner-managed page says where it is
-- listed: the "Legal" column, the "Company" column, or nowhere (linked from
-- elsewhere only). Page text may use {{placeholders}} filled in from Site
-- settings and the Legal details content (see lib/content/legal.ts).
alter table public.pages
  add column footer_group text not null default 'company' check (footer_group in ('company', 'legal', 'hidden')),
  add column footer_order smallint not null default 0;

update public.pages set footer_group = 'legal', footer_order = case slug
    when 'terms' then 1 when 'privacy' then 2 when 'refunds' then 4 when 'allergy-policy' then 5 else 9 end
  where slug in ('terms', 'privacy', 'refunds', 'allergy-policy');

drop view public.pages_public;
drop function public._pages_public();
create function public._pages_public()
returns table (slug text, title text, seo_title text, seo_description text, og_image text, body jsonb,
               published_at timestamptz, footer_group text, footer_order smallint)
language sql stable security definer set search_path = ''
as $$
  select slug, title, seo_title, seo_description, og_image, body_published, published_at, footer_group, footer_order
  from public.pages
  where is_published and archived_at is null and body_published is not null;
$$;
create view public.pages_public with (security_invoker = true) as select * from public._pages_public();
revoke all on function public._pages_public() from public, anon, authenticated;
grant execute on function public._pages_public() to anon, authenticated, service_role;
revoke all on public.pages_public from anon, authenticated;
grant select on public.pages_public to anon, authenticated;
