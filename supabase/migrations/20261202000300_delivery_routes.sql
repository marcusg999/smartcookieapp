-- Group 4e: delivery routes. Ops assign each manifest stop (one family
-- delivery, or one school) to a driver and set the order of stops. Drivers
-- don't need accounts; ops share the route (Google Maps link / print).

create table public.drivers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  phone text check (char_length(phone) <= 32),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- stop_key is the manifest's key: 'home:<order id>' or 'school:<organization id>'.
create table public.route_stops (
  delivery_date date not null,
  stop_key text not null check (stop_key ~ '^(home|school):[0-9a-f-]{36}$'),
  driver_id uuid references public.drivers (id) on delete set null,
  position integer check (position between 0 and 10000),
  updated_at timestamptz not null default now(),
  primary key (delivery_date, stop_key)
);
create index route_stops_driver_id_fk_idx on public.route_stops (driver_id);

alter table public.drivers enable row level security;
alter table public.route_stops enable row level security;
revoke all on public.drivers, public.route_stops from anon;
create policy "Ops and owner manage drivers (AAL2)" on public.drivers
  for all to authenticated using (public.is_ops_or_owner_aal2()) with check (public.is_ops_or_owner_aal2());
create policy "Ops and owner manage routes (AAL2)" on public.route_stops
  for all to authenticated using (public.is_ops_or_owner_aal2()) with check (public.is_ops_or_owner_aal2());
