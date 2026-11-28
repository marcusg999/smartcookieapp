-- Group 2: plan rollover, California price-change notice, charging
-- auto-filled plan orders, and pilot mode for Google/Apple/magic-link sign-up.

-- ═════════════════════════════════════════════════════════════════════════════
-- 1. Plan rollover (plans.rollover_unused / max_rollover). When a week closes,
-- meals a plan family didn't use carry into their next non-skipped week (up
-- to the plan's maximum). They're a household-wide bonus, used once a child's
-- regular weekly share is spent (see _write_family_order below).
-- ═════════════════════════════════════════════════════════════════════════════
alter table public.subscription_allowances
  add column rolled_out integer not null default 0 check (rolled_out >= 0),
  add column rollover_done_at timestamptz;

create function public._apply_week_rollover(p_week uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  w public.menu_weeks;
  a record;
  v_carry integer;
  v_target uuid;
  v_n integer := 0;
begin
  select * into w from public.menu_weeks where id = p_week;
  for a in
    select sa.*, p.max_rollover
    from public.subscription_allowances sa
    join public.subscriptions s on s.id = sa.subscription_id
    join public.plans p on p.id = s.plan_id
    where sa.menu_week_id = p_week and sa.rollover_done_at is null
      and p.rollover_unused and p.max_rollover > 0
      and s.status in ('active', 'trialing', 'past_due')
    for update of sa
  loop
    v_carry := case when a.skipped then 0
                    else least(greatest(a.meals_allowed + a.rolled_over_in - a.meals_used, 0), a.max_rollover) end;
    if v_carry > 0 then
      -- The family's next week that isn't skipped (looking up to four weeks ahead).
      select mw.id into v_target
      from public.menu_weeks mw
      where mw.week_start > w.week_start
        and not exists (select 1 from public.subscription_allowances x
                        where x.subscription_id = a.subscription_id and x.menu_week_id = mw.id and x.skipped)
      order by mw.week_start
      limit 1;
      if v_target is not null and (select week_start from public.menu_weeks where id = v_target) <= w.week_start + 28 then
        insert into public.subscription_allowances (subscription_id, menu_week_id, rolled_over_in)
          values (a.subscription_id, v_target, v_carry)
          on conflict (subscription_id, menu_week_id) do update
            set rolled_over_in = least(public.subscription_allowances.rolled_over_in + excluded.rolled_over_in, a.max_rollover);
        v_n := v_n + 1;
      else
        v_carry := 0;
      end if;
    end if;
    update public.subscription_allowances set rolled_out = v_carry, rollover_done_at = now() where id = a.id;
  end loop;
  return v_n;
end;
$$;

create function public.trg_week_closed_rollover()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'closed' and old.status is distinct from 'closed' then
    perform public._apply_week_rollover(new.id);
  end if;
  return new;
end;
$$;
create trigger menu_weeks_rollover after update of status on public.menu_weeks
  for each row execute function public.trg_week_closed_rollover();

-- Rolled-over meals are used once each child's weekly share is spent.
create or replace function public._write_family_order(p_household uuid, p_menu_week uuid, p_items jsonb, p_fulfillment fulfillment_method, p_address uuid, p_discount_code text, p_allergies_confirmed boolean, p_notes text, p_replace_order uuid, p_system boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_bonus integer := 0;
  v_extra integer := 0;
  v_late boolean := false;
  v_user uuid := (select auth.uid());
  s public.site_settings;
  w public.menu_weeks;
  v_sub public.subscriptions;
  v_plan public.plans;
  v_existing public.orders;
  v_item jsonb;
  v_child public.children;
  v_menu public.menu_items;
  v_week_item public.menu_week_items;
  v_zone public.delivery_zones;
  v_addr public.addresses;
  v_disc public.discount_codes;
  v_order uuid;
  v_qty integer;
  v_date date;
  v_price integer;
  v_blocking text;
  v_override uuid;
  v_reserved integer;
  v_meal_share integer := 0;
  v_snack_share integer := 0;
  v_children integer := 0;
  v_pool_meals integer := 0;      -- household-wide cap (share × subscription quantity)
  v_pool_snacks integer := 0;
  v_credit integer := 0;
  v_balance integer := 0;
  v_total integer := 0;
  v_net_paid integer := 0;
  v_skipped boolean := false;
  v_unit_key text;
  v_used jsonb := '{}'::jsonb;    -- allowance used so far, keyed by child id (or 'household')
  v_snack_used jsonb := '{}'::jsonb;
  v_left integer;
  v_covered integer;
  v_gross integer := 0;           -- every line at its menu price (fee / minimum thresholds)
  v_subtotal integer := 0;        -- what the family pays for meals
  v_any_covered boolean := false;
  v_fee integer := 0;
  v_discount integer := 0;
  v_tax integer := 0;
  v_rate integer;
  v_line_count integer := 0;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 100 then
    raise exception 'Add at least one meal' using errcode = 'check_violation';
  end if;
  if not p_system and not coalesce(p_allergies_confirmed, false) then
    raise exception 'Please confirm each child''s allergies before placing the order' using errcode = 'check_violation';
  end if;

  select * into s from public.site_settings where id;
  if not p_system and not s.ordering_enabled then
    raise exception 'Ordering is paused right now' using errcode = 'check_violation';
  end if;

  -- Lock the week, then its menu rows, so two parents can't both take the
  -- last portion. Order of locks is always week → items.
  select * into w from public.menu_weeks where id = p_menu_week for update;
  -- Phase 8: an owner-approved late-order exception reopens the week for
  -- this household only, until it expires.
  v_late := not p_system and public._late_exception_active(p_household, p_menu_week);
  if w.id is null or (w.status <> 'published' and not (w.status = 'closed' and v_late)) then
    raise exception 'This week''s menu isn''t open for orders' using errcode = 'check_violation';
  end if;
  if not p_system and ((w.ordering_opens_at is not null and now() < w.ordering_opens_at)
     or (now() >= public.menu_week_cutoff(w.id) and not v_late)) then
    raise exception 'Ordering for this week is closed' using errcode = 'check_violation';
  end if;
  perform 1 from public.menu_week_items where menu_week_id = w.id for update;

  -- Modify: same household, same week, still open.
  if p_replace_order is not null then
    select * into v_existing from public.orders where id = p_replace_order for update;
    if v_existing.id is null or v_existing.household_id is distinct from p_household or v_existing.menu_week_id <> w.id
       or v_existing.status not in ('pending_payment', 'paid') then
      raise exception 'This order can''t be changed any more' using errcode = 'check_violation';
    end if;
    delete from public.order_items where order_id = v_existing.id;
  end if;

  -- Fulfillment: delivery needs a household address inside an active zone.
  if p_fulfillment = 'delivery' then
    select * into v_addr from public.addresses where id = p_address and household_id = p_household;
    if v_addr.id is null then
      raise exception 'Choose a delivery address' using errcode = 'check_violation';
    end if;
    select * into v_zone from public.delivery_zones z
      where z.is_active and z.archived_at is null and v_addr.zip = any (z.zip_codes)
      order by z.sort_order limit 1;
    if v_zone.id is null then
      raise exception 'We don''t deliver to % yet', v_addr.zip using errcode = 'check_violation';
    end if;
  end if;

  -- Subscription allowance for this week (skipped weeks have none).
  v_sub := public._live_subscription(p_household);
  if v_sub.id is not null then
    select * into v_plan from public.plans where id = v_sub.plan_id;
    select count(*) into v_children from public.children where household_id = p_household and archived_at is null;
    v_meal_share := public.plan_weekly_share(v_plan.meals_per_interval, v_plan.billing_interval);
    v_snack_share := case when v_plan.includes_snacks then public.plan_weekly_share(v_plan.snacks_per_interval, v_plan.billing_interval) else 0 end;
    insert into public.subscription_allowances (subscription_id, menu_week_id, meals_allowed, snacks_allowed)
      values (v_sub.id, w.id,
              v_meal_share * case when v_plan.allowance_unit = 'per_child' then greatest(v_sub.quantity, 1) else 1 end,
              v_snack_share * case when v_plan.allowance_unit = 'per_child' then greatest(v_sub.quantity, 1) else 1 end)
      on conflict (subscription_id, menu_week_id) do update
        set meals_allowed = excluded.meals_allowed, snacks_allowed = excluded.snacks_allowed
      returning skipped into v_skipped;
    perform 1 from public.subscription_allowances where subscription_id = v_sub.id and menu_week_id = w.id for update;
    if v_skipped then
      v_meal_share := 0;
      v_snack_share := 0;
    end if;
    -- The plan pays for `quantity` children: per-child shares, capped in total.
    v_pool_meals := v_meal_share * case when v_plan.allowance_unit = 'per_child' then greatest(v_sub.quantity, 1) else 1 end;
    v_pool_snacks := v_snack_share * case when v_plan.allowance_unit = 'per_child' then greatest(v_sub.quantity, 1) else 1 end;

    -- Allowance already used this week by the household's OTHER live orders.
    select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) into v_used from (
      select case when v_plan.allowance_unit = 'per_child' then coalesce(oi.child_id::text, 'household') else 'household' end as k,
             sum(oi.quantity) as n
      from public.order_items oi join public.orders o on o.id = oi.order_id
      left join public.menu_items m on m.id = oi.menu_item_id
      where o.household_id = p_household and o.menu_week_id = w.id and oi.covered_by_subscription
        and o.status in ('pending_payment', 'paid', 'invoiced', 'fulfilled') and not coalesce(m.is_snack, false)
      group by 1) t;
    select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) into v_snack_used from (
      select case when v_plan.allowance_unit = 'per_child' then coalesce(oi.child_id::text, 'household') else 'household' end as k,
             sum(oi.quantity) as n
      from public.order_items oi join public.orders o on o.id = oi.order_id
      left join public.menu_items m on m.id = oi.menu_item_id
      where o.household_id = p_household and o.menu_week_id = w.id and oi.covered_by_subscription
        and o.status in ('pending_payment', 'paid', 'invoiced', 'fulfilled') and coalesce(m.is_snack, false)
      group by 1) t;
    v_pool_meals := greatest(v_pool_meals - coalesce((select sum(value::integer) from jsonb_each_text(v_used)), 0), 0);
    v_pool_snacks := greatest(v_pool_snacks - coalesce((select sum(value::integer) from jsonb_each_text(v_snack_used)), 0), 0);
    -- Rolled-over meals (plans with rollover): a household-wide bonus used
    -- once a child's regular weekly share is spent. Bonus already used by the
    -- household's other orders is what they took beyond each share.
    if not coalesce(v_skipped, false) then
      select coalesce(rolled_over_in, 0) into v_bonus from public.subscription_allowances
        where subscription_id = v_sub.id and menu_week_id = w.id;
      v_bonus := greatest(coalesce(v_bonus, 0)
        - coalesce((select sum(greatest(value::integer - v_meal_share, 0)) from jsonb_each_text(v_used)), 0), 0);
    end if;
  end if;

  if v_existing.id is not null then
    v_order := v_existing.id;
    update public.orders
      set fulfillment = p_fulfillment,
          address_snapshot = case when v_addr.id is not null then jsonb_build_object(
            'line1', v_addr.line1, 'line2', v_addr.line2, 'city', v_addr.city, 'state', v_addr.state,
            'zip', v_addr.zip, 'delivery_notes', v_addr.delivery_notes) end,
          delivery_zone_id = v_zone.id, notes = left(p_notes, 1000)
      where id = v_order;
  else
    insert into public.orders (household_id, menu_week_id, source, status, fulfillment, address_snapshot, delivery_zone_id,
                               placed_at, placed_by, notes)
    values (
      p_household, w.id, 'a_la_carte', 'pending_payment', p_fulfillment,
      case when v_addr.id is not null then jsonb_build_object(
        'line1', v_addr.line1, 'line2', v_addr.line2, 'city', v_addr.city, 'state', v_addr.state,
        'zip', v_addr.zip, 'delivery_notes', v_addr.delivery_notes) end,
      v_zone.id, now(), v_user, left(p_notes, 1000)
    )
    returning id into v_order;
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := coalesce((v_item ->> 'quantity')::integer, 1);
    if v_qty < 1 or v_qty > 20 then
      raise exception 'Quantity must be between 1 and 20' using errcode = 'check_violation';
    end if;

    select * into v_child from public.children
      where id = (v_item ->> 'child_id')::uuid and household_id = p_household and archived_at is null;
    if v_child.id is null then
      raise exception 'Unknown child' using errcode = 'check_violation';
    end if;
    if p_fulfillment = 'school_dropoff' and v_child.school_id is null then
      raise exception 'School drop-off needs a school on %''s profile', v_child.first_name using errcode = 'check_violation';
    end if;

    select * into v_week_item from public.menu_week_items
      where menu_week_id = w.id and menu_item_id = (v_item ->> 'menu_item_id')::uuid and available_for in ('families', 'both');
    select * into v_menu from public.menu_items where id = v_week_item.menu_item_id and is_active and archived_at is null;
    if v_week_item.id is null or v_menu.id is null then
      raise exception 'That meal isn''t on this week''s menu' using errcode = 'check_violation';
    end if;

    v_date := nullif(v_item ->> 'delivery_date', '')::date;
    if v_date is null or not (v_date = any (w.delivery_dates)) then
      raise exception 'Pick a delivery day from this week''s menu' using errcode = 'check_violation';
    end if;
    if p_fulfillment = 'delivery' and not (extract(isodow from v_date)::smallint = any (v_zone.delivery_weekdays)) then
      raise exception 'We don''t deliver to your area on that day' using errcode = 'check_violation';
    end if;

    -- Allergy block (CLAUDE.md §6), re-checked at placement every time.
    v_blocking := public._blocking_allergens(v_child.id, v_menu.id);
    if v_blocking is not null then
      raise exception 'ALLERGY_BLOCK: % can''t have %: it contains %', v_child.first_name, v_menu.name, v_blocking
        using errcode = 'P0001', hint = 'allergy_block';
    end if;
    select o.id into v_override from public.allergy_overrides o
      where o.child_id = v_child.id and o.menu_item_id = v_menu.id and o.revoked_at is null;

    -- Capacity across every live order for this week (rows are locked above).
    if v_week_item.capacity is not null then
      select coalesce(sum(oi.quantity), 0) into v_reserved
        from public.order_items oi join public.orders o on o.id = oi.order_id
        where o.menu_week_id = w.id and oi.menu_item_id = v_menu.id
          and o.status in ('pending_payment', 'paid', 'invoiced', 'fulfilled');
      if v_reserved + v_qty > v_week_item.capacity then
        raise exception '% is sold out this week', v_menu.name using errcode = 'check_violation';
      end if;
    end if;

    v_price := coalesce(v_week_item.price_override_cents, v_menu.base_price_cents);
    v_gross := v_gross + v_price * v_qty;

    -- Allowance: how many of these units does the plan cover?
    v_covered := 0;
    if v_sub.id is not null then
      v_unit_key := case when v_plan.allowance_unit = 'per_child' then v_child.id::text else 'household' end;
      if v_menu.is_snack then
        v_left := least(greatest(v_snack_share - coalesce((v_snack_used ->> v_unit_key)::integer, 0), 0), v_pool_snacks);
        v_covered := least(v_left, v_qty);
        v_pool_snacks := v_pool_snacks - v_covered;
        v_snack_used := v_snack_used || jsonb_build_object(v_unit_key, coalesce((v_snack_used ->> v_unit_key)::integer, 0) + v_covered);
      else
        v_left := least(greatest(v_meal_share - coalesce((v_used ->> v_unit_key)::integer, 0), 0), v_pool_meals);
        v_covered := least(v_left, v_qty);
        v_pool_meals := v_pool_meals - v_covered;
        if v_covered < v_qty and v_bonus > 0 then
          v_extra := least(v_bonus, v_qty - v_covered);
          v_covered := v_covered + v_extra;
          v_bonus := v_bonus - v_extra;
        end if;
        v_used := v_used || jsonb_build_object(v_unit_key, coalesce((v_used ->> v_unit_key)::integer, 0) + v_covered);
      end if;
    end if;

    -- Covered units and paid extras are separate lines (the kitchen sees one
    -- meal either way; billing sees what's included and what's an add-on).
    if v_covered > 0 then
      v_any_covered := true;
      insert into public.order_items (order_id, child_id, classroom_id, menu_item_id, delivery_date, quantity, unit_price_cents,
                                      currency, item_name, allergens_contained, may_contain, badges, covered_by_subscription,
                                      allergy_override_id)
      select v_order, v_child.id, v_child.classroom_id, v_menu.id, v_date, v_covered, 0, v_menu.currency, v_menu.name,
             snap.contains, snap.may, snap.badges, true, v_override
      from (select
        coalesce((select array_agg(a.name order by a.sort_order) from public.menu_item_allergens mia
          join public.allergens a on a.id = mia.allergen_id where mia.menu_item_id = v_menu.id and mia.presence = 'contains'), '{}') as contains,
        coalesce((select array_agg(a.name order by a.sort_order) from public.menu_item_allergens mia
          join public.allergens a on a.id = mia.allergen_id where mia.menu_item_id = v_menu.id and mia.presence = 'may_contain'), '{}') as may,
        coalesce((select array_agg(b.name order by b.sort_order) from public.menu_item_badges mib
          join public.dietary_badges b on b.id = mib.badge_id where mib.menu_item_id = v_menu.id), '{}') as badges) snap;
      v_line_count := v_line_count + 1;
    end if;
    if v_qty - v_covered > 0 then
      v_subtotal := v_subtotal + v_price * (v_qty - v_covered);
      insert into public.order_items (order_id, child_id, classroom_id, menu_item_id, delivery_date, quantity, unit_price_cents,
                                      currency, item_name, allergens_contained, may_contain, badges, covered_by_subscription,
                                      allergy_override_id)
      select v_order, v_child.id, v_child.classroom_id, v_menu.id, v_date, v_qty - v_covered, v_price, v_menu.currency, v_menu.name,
             snap.contains, snap.may, snap.badges, false, v_override
      from (select
        coalesce((select array_agg(a.name order by a.sort_order) from public.menu_item_allergens mia
          join public.allergens a on a.id = mia.allergen_id where mia.menu_item_id = v_menu.id and mia.presence = 'contains'), '{}') as contains,
        coalesce((select array_agg(a.name order by a.sort_order) from public.menu_item_allergens mia
          join public.allergens a on a.id = mia.allergen_id where mia.menu_item_id = v_menu.id and mia.presence = 'may_contain'), '{}') as may,
        coalesce((select array_agg(b.name order by b.sort_order) from public.menu_item_badges mib
          join public.dietary_badges b on b.id = mib.badge_id where mib.menu_item_id = v_menu.id), '{}') as badges) snap;
      v_line_count := v_line_count + 1;
    end if;
  end loop;

  -- Delivery fee and minimum use the full menu value, so a subscriber whose
  -- meals are included still qualifies for free delivery.
  if p_fulfillment = 'delivery' then
    if not v_any_covered and v_gross < v_zone.min_order_cents then
      raise exception 'The minimum order for delivery to your area is $%', to_char(v_zone.min_order_cents / 100.0, 'FM999990.00')
        using errcode = 'check_violation';
    end if;
    v_fee := case when v_zone.free_over_cents is not null and v_gross >= v_zone.free_over_cents then 0 else v_zone.fee_cents end;
  end if;

  -- Discount code: on the meals the family pays for (never the fee).
  if nullif(btrim(p_discount_code), '') is not null then
    select * into v_disc from public.discount_codes
      where code = upper(btrim(p_discount_code)) and is_active
        and (expires_at is null or expires_at > now())
        and (max_redemptions is null or times_redeemed < max_redemptions)
      for update;
    if v_disc.id is null or coalesce(v_disc.applies_to ->> 'scope', 'all') <> 'all' then
      raise exception 'That discount code isn''t valid' using errcode = 'check_violation';
    end if;
    v_discount := case when v_disc.type = 'percent' then (v_subtotal * v_disc.value) / 100 else least(v_disc.value, v_subtotal) end;
    if v_existing.id is null or v_existing.discount_cents = 0 then
      update public.discount_codes set times_redeemed = times_redeemed + 1 where id = v_disc.id;
    end if;
  end if;

  -- Tax: a flat rate from settings when enabled. With Stripe Tax on, the app
  -- asks Stripe after placement and records it (stripe_set_order_tax).
  if coalesce((s.tax_settings ->> 'enabled')::boolean, false) and not coalesce((s.tax_settings ->> 'use_stripe_tax')::boolean, false) then
    v_rate := coalesce((s.tax_settings ->> 'rate_bps')::integer, 0);
    v_tax := round((v_subtotal - v_discount) * v_rate / 10000.0)::integer;
  end if;

  v_total := v_subtotal + v_fee + v_tax - v_discount;

  -- Account credit (owner-issued, refunds-as-credit) pays first. Re-pricing a
  -- changed order puts back what it used before, then takes what it needs now.
  if v_existing.id is not null and v_existing.credit_cents > 0 then
    insert into public.account_credits (household_id, amount_cents, reason, order_id, created_by)
      values (p_household, v_existing.credit_cents, 'Returned from changed order ' || v_existing.order_number, v_order,
              coalesce(v_user, v_existing.placed_by));
  end if;
  select coalesce(sum(amount_cents), 0) into v_balance from public.account_credits where household_id = p_household;
  v_credit := least(greatest(v_balance, 0), v_total);
  if v_credit > 0 then
    insert into public.account_credits (household_id, amount_cents, reason, order_id, created_by)
      values (p_household, -v_credit, 'Applied to order', v_order,
              coalesce(v_user, (select primary_user_id from public.households where id = p_household)));
  end if;

  v_net_paid := coalesce(v_existing.amount_paid_cents, 0) - coalesce(v_existing.amount_refunded_cents, 0);

  update public.orders
    set subtotal_cents = v_subtotal, delivery_fee_cents = v_fee, discount_cents = v_discount, tax_cents = v_tax,
        credit_cents = v_credit,
        total_cents = v_total - v_credit,
        source = case when v_any_covered then 'subscription'::public.order_source else 'a_la_carte'::public.order_source end,
        allergy_confirmed_at = case when p_system then allergy_confirmed_at else now() end,
        allergy_confirmed_by = case when p_system then allergy_confirmed_by else v_user end,
        -- Paid means: what's been collected (net of refunds) covers the new total.
        -- The app charges or refunds any difference through Stripe (Phase 6).
        status = case when v_net_paid >= v_total - v_credit then 'paid'::public.order_status
                      else 'pending_payment'::public.order_status end,
        payment_version = case when v_existing.id is not null then payment_version + 1 else payment_version end,
        -- Unpaid new orders hold capacity for 30 minutes (expire_pending_orders).
        expires_at = case when v_net_paid = 0 and v_total - v_credit > 0 and not p_system then now() + interval '30 minutes' end
    where id = v_order;

  if v_sub.id is not null then
    perform public._recount_allowance(v_sub.id, w.id);
  end if;
  return v_order;
end;
$function$;

-- ═════════════════════════════════════════════════════════════════════════════
-- 2. Price changes for existing subscribers (California Automatic Renewal Law:
-- notice before a price change). When the owner moves a plan's subscribers
-- to a new price, each one is emailed straight away, and the new price only
-- applies at the first renewal at least N days later (Settings → Email,
-- 7–30, default 14). A daily job switches them in Stripe once the notice
-- period has passed.
-- ═════════════════════════════════════════════════════════════════════════════
alter table public.subscriptions
  add column pending_price_id text,
  add column pending_unit_cents integer check (pending_unit_cents >= 0),
  add column price_change_notified_at timestamptz,
  add column price_change_effective_after timestamptz,
  add column price_change_effective_on timestamptz,
  add column price_change_applied_at timestamptz;
update public.site_settings
  set email_settings = email_settings || '{"price_change_notice_days": 14}'::jsonb
  where not email_settings ? 'price_change_notice_days';

create function public.schedule_plan_price_change(p_plan uuid, p_price_id text, p_old_cents integer, p_new_cents integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_days integer := least(greatest(coalesce(((select email_settings from public.site_settings where id) ->> 'price_change_notice_days')::integer, 14), 7), 30);
  v_after timestamptz := now() + make_interval(days => v_days);
  p public.plans;
  s record;
  v_step interval;
  v_eff timestamptz;
  v_n integer := 0;
begin
  if not (public.is_trusted_writer() or public.is_owner_aal2()) then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  select * into p from public.plans where id = p_plan;
  v_step := case p.billing_interval when 'week' then interval '7 days' when 'two_weeks' then interval '14 days' else interval '1 month' end;
  for s in
    select sub.* from public.subscriptions sub
    where sub.plan_id = p_plan and sub.status in ('active', 'trialing', 'past_due')
      and sub.current_period_end is not null and not sub.cancel_at_period_end
  loop
    v_eff := s.current_period_end;
    while v_eff < v_after + interval '1 day' loop
      v_eff := v_eff + v_step;
    end loop;
    update public.subscriptions
      set pending_price_id = p_price_id, pending_unit_cents = p_new_cents, price_change_notified_at = now(),
          price_change_effective_after = v_after, price_change_effective_on = v_eff, price_change_applied_at = null
      where id = s.id;
    if s.household_id is not null then
      perform public.queue_email('subscription_price_change', (select email from public._household_contact(s.household_id)),
        jsonb_build_object('subscription_id', s.id, 'plan_name', p.name, 'old_cents', p_old_cents * greatest(s.quantity, 1),
                           'new_cents', p_new_cents * greatest(s.quantity, 1), 'effective_on', v_eff, 'quantity', s.quantity),
        'price_change:' || s.id || ':' || p_price_id, s.household_id, null,
        (select user_id from public._household_contact(s.household_id)));
    end if;
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

-- For the daily job (service role): changes whose notice period has passed.
create function public.due_price_changes()
returns table (subscription_id uuid, stripe_subscription_id text, pending_price_id text)
language sql
stable
security definer
set search_path = ''
as $$
  select id, stripe_subscription_id, pending_price_id from public.subscriptions
  where pending_price_id is not null and price_change_applied_at is null and stripe_subscription_id is not null
    and now() >= price_change_effective_after and status in ('active', 'trialing', 'past_due');
$$;

create function public.mark_price_change_applied(p_subscription uuid, p_price_id text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.subscriptions set price_change_applied_at = now(), pending_price_id = null
  where id = p_subscription and pending_price_id = p_price_id;
$$;

-- A plan that's cancelled before the change applies drops it.
create function public.trg_subscription_drop_price_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.pending_price_id is not null and (new.cancel_at_period_end or new.status in ('canceled', 'incomplete_expired')) then
    new.pending_price_id := null;
  end if;
  return new;
end;
$$;
create trigger subscriptions_drop_price_change before update on public.subscriptions
  for each row execute function public.trg_subscription_drop_price_change();

-- ═════════════════════════════════════════════════════════════════════════════
-- 3. Auto-filled plan orders that still owe money (a delivery fee or extras)
-- are charged to the plan's saved card by a job instead of waiting for "Pay
-- now". One attempt per order; a failure leaves "Pay now" and emails the family.
-- ═════════════════════════════════════════════════════════════════════════════
alter table public.orders add column auto_charge_attempted_at timestamptz;

create function public.autofill_orders_to_charge()
returns table (order_id uuid, household_id uuid, amount_cents integer, currency text, stripe_subscription_id text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, o.household_id, (o.total_cents - o.amount_paid_cents)::integer, o.currency, s.stripe_subscription_id
  from public.orders o
  join public.menu_weeks w on w.id = o.menu_week_id
  join lateral (
    select sub.stripe_subscription_id from public.subscriptions sub
    where sub.household_id = o.household_id and sub.status in ('active', 'trialing') and sub.stripe_subscription_id is not null
    order by sub.created_at desc limit 1
  ) s on true
  where o.status = 'pending_payment' and o.placed_by is null and o.source = 'subscription'
    and o.total_cents > o.amount_paid_cents and o.auto_charge_attempted_at is null
    and w.status in ('published', 'closed');
$$;

-- ═════════════════════════════════════════════════════════════════════════════
-- 4. Pilot mode for Google, Apple and magic-link sign-ups (no code field in
-- those flows). A new account without a valid code is created "pending": a
-- profile only, no role and no household, so it can't order or see anything.
-- After signing in, the person enters their code on /pilot-code; that
-- redeems it and sets the account up. Password sign-up still checks the
-- code on the form first.
-- ═════════════════════════════════════════════════════════════════════════════
alter table public.profiles add column pilot_pending boolean not null default false;

-- Role + household (parent) or organization (school), from the sign-up details.
create function public._provision_new_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  u auth.users;
  v_meta jsonb;
  v_name text;
  v_org_name text;
  v_org_id uuid;
  v_household uuid;
begin
  select * into u from auth.users where id = p_user;
  v_meta := coalesce(u.raw_user_meta_data, '{}'::jsonb);
  v_name := nullif(btrim(left(coalesce(v_meta ->> 'full_name', v_meta ->> 'name'), 120)), '');
  v_org_name := nullif(btrim(left(v_meta ->> 'organization_name', 120)), '');
  if exists (select 1 from public.user_roles where user_id = p_user) then
    return;
  end if;
  if v_meta ->> 'account_type' = 'school' and v_org_name is not null and char_length(v_org_name) >= 2 then
    insert into public.organizations (name, created_by) values (v_org_name, p_user) returning id into v_org_id;
    insert into public.user_roles (user_id, role, organization_id) values (p_user, 'school_admin', v_org_id);
  else
    insert into public.user_roles (user_id, role) values (p_user, 'parent');
    insert into public.households (name, primary_user_id)
      values (coalesce(split_part(v_name, ' ', 1) || '''s household', 'My household'), p_user)
      returning id into v_household;
    insert into public.household_members (household_id, user_id, role) values (v_household, p_user, 'owner');
  end if;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_name text := nullif(btrim(left(coalesce(v_meta ->> 'full_name', v_meta ->> 'name'), 120)), '');
  v_code text := upper(btrim(coalesce(v_meta ->> 'pilot_code', '')));
  v_pending boolean := false;
begin
  if new.invited_at is null and (select pilot_mode from public.site_settings where id) then
    update public.pilot_invites
      set used_by = new.id, used_at = now()
      where v_code <> '' and code = v_code and used_at is null and (email is null or lower(email) = lower(new.email));
    v_pending := not found;
  end if;
  insert into public.profiles (id, full_name, pilot_pending) values (new.id, v_name, v_pending);
  if not v_pending then
    perform public._provision_new_user(new.id);
  end if;
  return new;
end;
$$;

-- The signed-in person redeems an invite code (or, if pilot mode has been
-- turned off since they signed up, just finishes setting up).
create function public.redeem_pilot_code(p_code text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_email text;
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = 'insufficient_privilege';
  end if;
  if not coalesce((select pilot_pending from public.profiles where id = v_user), false) then
    return true;
  end if;
  if (select pilot_mode from public.site_settings where id) then
    select email into v_email from auth.users where id = v_user;
    update public.pilot_invites
      set used_by = v_user, used_at = now()
      where code = upper(btrim(coalesce(p_code, ''))) and used_at is null
        and (email is null or lower(email) = lower(v_email));
    if not found then
      return false;
    end if;
  end if;
  update public.profiles set pilot_pending = false where id = v_user;
  perform public._provision_new_user(v_user);
  -- A pilot invite makes the new household a pilot household.
  update public.households h set is_pilot = true
    where h.id in (select household_id from public.household_members where user_id = v_user)
      and exists (select 1 from public.pilot_invites where used_by = v_user);
  return true;
end;
$$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Email template and privileges
-- ═════════════════════════════════════════════════════════════════════════════
insert into public.email_templates (key, subject, preheader, body_rich, cta_label) values
  ('subscription_price_change', 'Your {{plan_name}} plan price is changing on {{effective_date}}', 'You can keep, change or cancel your plan before then.',
   '{"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "Hi {{first_name}}, we''re letting you know ahead of time: from your renewal on {{effective_date}}, your {{plan_name}} plan will be {{new_amount}} per billing period (it''s {{old_amount}} now)."}]}, {"type": "paragraph", "content": [{"type": "text", "text": "Nothing changes before then. If you''d rather not continue at the new price, you can cancel any time before {{effective_date}} on your Plan page and you won''t be charged the new amount."}]}]}',
   'Review my plan')
on conflict (key) do nothing;

revoke execute on function public._apply_week_rollover(uuid), public.trg_week_closed_rollover(),
  public.schedule_plan_price_change(uuid, text, integer, integer), public.due_price_changes(),
  public.mark_price_change_applied(uuid, text), public.trg_subscription_drop_price_change(),
  public.autofill_orders_to_charge(), public._provision_new_user(uuid), public.redeem_pilot_code(text)
  from public, anon, authenticated;
grant execute on function public.schedule_plan_price_change(uuid, text, integer, integer), public.redeem_pilot_code(text)
  to authenticated;
grant execute on function public.due_price_changes(), public.mark_price_change_applied(uuid, text),
  public.autofill_orders_to_charge(), public._apply_week_rollover(uuid) to service_role;
