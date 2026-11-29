-- Group 4d: version history for email wording. Every save keeps the wording
-- it replaced, so the owner can look back and restore an earlier version.
-- The last 30 versions per email are kept.

create table public.email_template_versions (
  id uuid primary key default gen_random_uuid(),
  template_key text not null references public.email_templates (key) on delete cascade,
  subject text not null,
  preheader text,
  body_rich jsonb not null,
  cta_label text,
  is_active boolean not null,
  saved_at timestamptz not null default now(),
  replaced_by uuid references auth.users (id) on delete set null
);
create index email_template_versions_key_idx on public.email_template_versions (template_key, saved_at desc);
create index email_template_versions_replaced_by_fk_idx on public.email_template_versions (replaced_by);
alter table public.email_template_versions enable row level security;
revoke all on public.email_template_versions from anon, authenticated;
grant select on public.email_template_versions to authenticated;
create policy "Owner reads email template versions (AAL2)" on public.email_template_versions
  for select to authenticated using (public.is_owner_aal2());
-- No write policies: only the trigger below adds versions.

create function public.trg_email_template_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (old.subject, old.preheader, old.body_rich, old.cta_label, old.is_active)
     is distinct from (new.subject, new.preheader, new.body_rich, new.cta_label, new.is_active) then
    insert into public.email_template_versions (template_key, subject, preheader, body_rich, cta_label, is_active, saved_at, replaced_by)
      values (old.key, old.subject, old.preheader, old.body_rich, old.cta_label, old.is_active, old.updated_at, (select auth.uid()));
    delete from public.email_template_versions v
      where v.template_key = old.key
        and v.id not in (select id from public.email_template_versions where template_key = old.key order by saved_at desc limit 30);
  end if;
  return new;
end;
$$;
revoke execute on function public.trg_email_template_version() from public, anon, authenticated;
create trigger email_templates_version before update on public.email_templates
  for each row execute function public.trg_email_template_version();
