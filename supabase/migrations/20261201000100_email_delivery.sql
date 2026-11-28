-- Group 3a: email delivery tracking. Resend reports what happened to each
-- email after "sent" (delivered, bounced, marked as spam, failed). The
-- webhook (app/api/webhooks/resend) records it here, idempotently, and
-- addresses that hard-bounce or complain are suppressed so we stop sending
-- to them (protects the sending domain's reputation).

alter table public.notifications_log
  add column delivered_at timestamptz,
  add column bounced_at timestamptz,
  add column complained_at timestamptz,
  add column delayed_at timestamptz,
  add column delivery_detail text check (char_length(delivery_detail) <= 300),
  add column last_event_at timestamptz;
alter table public.notifications_log drop constraint notifications_log_status_check;
alter table public.notifications_log add constraint notifications_log_status_check
  check (status in ('queued', 'sending', 'sent', 'delivered', 'bounced', 'complained', 'failed', 'skipped'));
create index notifications_log_provider_id_idx on public.notifications_log (provider_id) where provider_id is not null;

-- Addresses we no longer send to. Keyed by the same SHA-256 hash as the log,
-- so no readable address is kept. 'hard_bounce' and 'suppressed' stop every
-- email; 'complaint' stops marketing email only (menus, reminders).
create table public.email_suppressions (
  recipient_hash text primary key check (recipient_hash ~ '^[0-9a-f]{64}$'),
  reason text not null check (reason in ('hard_bounce', 'complaint', 'suppressed')),
  detail text check (char_length(detail) <= 300),
  first_seen_at timestamptz not null default now(),
  last_event_at timestamptz not null default now(),
  cleared_at timestamptz,
  cleared_by uuid references auth.users (id) on delete set null
);
create index email_suppressions_cleared_by_fk_idx on public.email_suppressions (cleared_by);
alter table public.email_suppressions enable row level security;
revoke all on public.email_suppressions from anon, authenticated;
grant select on public.email_suppressions to authenticated;
create policy "Ops and owner read suppressions (AAL2)" on public.email_suppressions
  for select to authenticated using (public.is_ops_or_owner_aal2());
-- No insert/update/delete policies: the webhook writes through
-- record_email_event() (service role) and the owner clears through
-- clear_email_suppression().

-- Webhook idempotency: every delivered event id, once.
create table public.resend_events (
  id text primary key check (char_length(id) between 1 and 200),
  type text not null,
  received_at timestamptz not null default now()
);
alter table public.resend_events enable row level security;
revoke all on public.resend_events from anon, authenticated;

create function public._email_hash(p_address text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(extensions.digest(lower(btrim(p_address)), 'sha256'), 'hex');
$$;

-- Applies one verified Resend event. Returns 'duplicate', 'unknown' (no log
-- row for this email; suppression still applies) or 'applied'.
create function public.record_email_event(
  p_event_id text, p_type text, p_provider_id text, p_occurred_at timestamptz, p_to text[],
  p_bounce_type text default null, p_detail text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_log public.notifications_log;
  v_detail text := left(p_detail, 300);
  v_reason text;
  v_addr text;
begin
  insert into public.resend_events (id, type) values (p_event_id, p_type) on conflict (id) do nothing;
  if not found then
    return 'duplicate';
  end if;

  select * into v_log from public.notifications_log where provider_id = p_provider_id limit 1 for update;
  if v_log.id is not null then
    update public.notifications_log set
      delivered_at = case when p_type = 'email.delivered' then coalesce(delivered_at, p_occurred_at) else delivered_at end,
      bounced_at = case when p_type = 'email.bounced' then coalesce(bounced_at, p_occurred_at) else bounced_at end,
      complained_at = case when p_type = 'email.complained' then coalesce(complained_at, p_occurred_at) else complained_at end,
      delayed_at = case when p_type = 'email.delivery_delayed' then coalesce(delayed_at, p_occurred_at) else delayed_at end,
      delivery_detail = coalesce(v_detail, delivery_detail),
      last_event_at = greatest(coalesce(last_event_at, p_occurred_at), p_occurred_at),
      -- Status only moves forward, whatever order events arrive in:
      -- sent → delivered → complained; a bounce or failure beats delivered.
      status = case
        when p_type = 'email.complained' then 'complained'
        when p_type = 'email.bounced' and status not in ('complained') then 'bounced'
        when p_type in ('email.failed', 'email.suppressed') and status not in ('complained', 'bounced', 'delivered') then 'failed'
        when p_type = 'email.delivered' and status in ('sending', 'sent') then 'delivered'
        else status end,
      error = case when p_type in ('email.bounced', 'email.failed', 'email.suppressed') then coalesce(v_detail, error) else error end
    where id = v_log.id;
  end if;

  v_reason := case
    when p_type = 'email.bounced' and lower(coalesce(p_bounce_type, '')) = 'permanent' then 'hard_bounce'
    when p_type = 'email.complained' then 'complaint'
    when p_type = 'email.suppressed' then 'suppressed'
  end;
  if v_reason is not null then
    foreach v_addr in array coalesce(p_to, '{}') loop
      continue when v_addr is null or btrim(v_addr) = '';
      insert into public.email_suppressions (recipient_hash, reason, detail, first_seen_at, last_event_at)
        values (public._email_hash(v_addr), v_reason, v_detail, p_occurred_at, p_occurred_at)
        on conflict (recipient_hash) do update set
          -- A hard bounce outranks a complaint; a cleared address is suppressed again.
          reason = case when public.email_suppressions.reason = 'hard_bounce' and public.email_suppressions.cleared_at is null
                        then 'hard_bounce' else excluded.reason end,
          detail = excluded.detail, last_event_at = excluded.last_event_at, cleared_at = null, cleared_by = null;
      -- Someone who marked us as spam gets no optional email from now on.
      if v_reason = 'complaint' then
        update public.email_preferences set menu_published = false, cutoff_reminders = false
          where user_id in (select id from auth.users where lower(email) = lower(btrim(v_addr)));
      end if;
    end loop;
  end if;
  return case when v_log.id is null then 'unknown' else 'applied' end;
end;
$$;

-- For the email worker (service role): is this address suppressed, and why?
create function public.email_suppression_reason(p_address text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select reason from public.email_suppressions
  where recipient_hash = public._email_hash(p_address) and cleared_at is null;
$$;

-- The owner lifts a suppression (e.g. the family fixed their mailbox).
create function public.clear_email_suppression(p_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before public.email_suppressions;
begin
  if not public.is_owner_aal2() then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  select * into v_before from public.email_suppressions where recipient_hash = p_hash and cleared_at is null for update;
  if v_before.recipient_hash is null then
    raise exception 'Not suppressed' using errcode = 'no_data_found';
  end if;
  -- The calling server action (adminAction) writes the audit entry.
  update public.email_suppressions set cleared_at = now(), cleared_by = (select auth.uid()) where recipient_hash = p_hash;
end;
$$;

revoke execute on function public._email_hash(text), public.record_email_event(text, text, text, timestamptz, text[], text, text),
  public.email_suppression_reason(text), public.clear_email_suppression(text) from public, anon, authenticated;
grant execute on function public.record_email_event(text, text, text, timestamptz, text[], text, text),
  public.email_suppression_reason(text) to service_role;
grant execute on function public.clear_email_suppression(text) to authenticated;
