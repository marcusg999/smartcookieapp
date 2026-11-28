-- Group 3d: structured ingredients per meal, for the cook list's ingredient
-- roll-up (portions × amount per portion, per day and for the week). Each
-- ingredient has one unit, so totals add up without unit conversion. The
-- free-text menu_items.ingredients (shown to families) is unchanged.

create table public.ingredients (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  unit text not null check (unit in ('g', 'kg', 'ml', 'l', 'oz', 'lb', 'each', 'cup', 'tbsp', 'tsp')),
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index ingredients_name_unit_uq on public.ingredients (lower(btrim(name)), unit);

create table public.menu_item_ingredients (
  menu_item_id uuid not null references public.menu_items (id) on delete cascade,
  ingredient_id uuid not null references public.ingredients (id) on delete restrict,
  quantity numeric(10, 3) not null check (quantity > 0 and quantity < 100000),
  primary key (menu_item_id, ingredient_id)
);
create index menu_item_ingredients_ingredient_id_fk_idx on public.menu_item_ingredients (ingredient_id);

alter table public.ingredients enable row level security;
alter table public.menu_item_ingredients enable row level security;
revoke all on public.ingredients, public.menu_item_ingredients from anon;

-- Kitchen, ops and the owner read them (the cook list); only the owner edits.
create policy "Staff read ingredients (AAL2)" on public.ingredients
  for select to authenticated using (public.is_staff_aal2());
create policy "Owner manages ingredients (AAL2)" on public.ingredients
  for all to authenticated using (public.is_owner_aal2()) with check (public.is_owner_aal2());
create policy "Staff read meal ingredients (AAL2)" on public.menu_item_ingredients
  for select to authenticated using (public.is_staff_aal2());
create policy "Owner manages meal ingredients (AAL2)" on public.menu_item_ingredients
  for all to authenticated using (public.is_owner_aal2()) with check (public.is_owner_aal2());
