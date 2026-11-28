-- Group 4b: a "delivered" email for schools. When ops mark a school's stop
-- delivered, the school's admins get one email per school per delivery day
-- (classroom orders for the same day are counted together).

create or replace function public.mark_delivered(p_orders uuid[], p_date date, p_delivered boolean)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders;
  v_email text;
  v_n integer := 0;
  v_days date[];
  v_meals integer;
  v_admin record;
begin
  if not public.is_ops_or_owner_aal2() then
    raise exception 'Only ops or the owner can mark deliveries' using errcode = 'insufficient_privilege';
  end if;
  for o in select * from public.orders where id = any (p_orders) for update loop
    if not p_delivered then
      delete from public.deliveries where order_id = o.id and delivery_date = p_date;
      continue;
    end if;
    insert into public.deliveries (order_id, delivery_date, delivered_by)
      values (o.id, p_date, (select auth.uid()))
      on conflict (order_id, delivery_date) do nothing;
    if not found then
      continue;
    end if;
    v_n := v_n + 1;
    if o.household_id is not null then
      select u.email into v_email from public.households h join auth.users u on u.id = h.primary_user_id where h.id = o.household_id;
      if v_email is not null then
        insert into public.notifications_log (to_address, template_key, status, household_id, payload)
          values (v_email, 'order_delivered', 'queued', o.household_id,
                  jsonb_build_object('order_id', o.id, 'delivery_date', p_date));
      end if;
    elsif o.organization_id is not null then
      -- Meals delivered to this school today, across its classroom orders.
      select coalesce(sum(oi.quantity), 0)::integer into v_meals
        from public.order_items oi join public.orders x on x.id = oi.order_id
        where x.organization_id = o.organization_id and coalesce(oi.delivery_date, x.delivery_date) = p_date
          and x.status not in ('cancelled', 'draft');
      for v_admin in
        select distinct u.id, u.email from public.user_roles r join auth.users u on u.id = r.user_id
        where r.organization_id = o.organization_id and r.role = 'school_admin' and u.email is not null
      loop
        -- One per admin per school per day; a second classroom order the same day doesn't re-send.
        perform public.queue_email('school_delivered', v_admin.email,
          jsonb_build_object('delivery_date', p_date, 'meal_count', v_meals),
          'school_delivered:' || o.organization_id || ':' || p_date || ':' || v_admin.id,
          null, o.organization_id, v_admin.id);
      end loop;
    end if;
    select coalesce(array_agg(distinct coalesce(oi.delivery_date, o.delivery_date)), '{}') into v_days
      from public.order_items oi where oi.order_id = o.id;
    if o.status in ('paid', 'invoiced') and not exists (
         select 1 from unnest(v_days) d where d is not null
           and not exists (select 1 from public.deliveries x where x.order_id = o.id and x.delivery_date = d)) then
      update public.orders set status = 'fulfilled' where id = o.id;
    end if;
  end loop;
  return v_n;
end;
$$;

insert into public.email_templates (key, subject, preheader, body_rich, cta_label) values
  ('school_delivered', 'Today''s Smart Cookie meals have arrived', '{{meal_count}} meals delivered to {{school_name}}.',
   '{"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "Good news: {{meal_count}} meals were delivered to {{school_name}} on {{delivery_date}}. Please refrigerate them right away and serve them following the labels."}]}]}',
   'Open the school portal')
on conflict (key) do nothing;
