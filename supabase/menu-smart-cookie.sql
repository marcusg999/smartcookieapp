-- ═════════════════════════════════════════════════════════════════════════════
-- Smart Cookie's real menu, from Hannah's order form (dinners and breakfasts).
--
-- Safe for staging and production, and safe to run again. Either:
--   SUPABASE_DB_URL='<direct connection string>' pnpm db:menu      (terminal)
-- or paste this whole file into Supabase → SQL Editor and click Run.
-- It is one statement (a DO block), because the SQL Editor may run separate
-- statements in separate sessions, where the working tables wouldn't exist.
--
-- What it does:
--   1. Adds the Dinner and Breakfast categories.
--   2. Adds each meal at $30 a box (a box feeds two small children), with a
--      cartoon placeholder until Hannah uploads her photos. A meal that already
--      exists (same slug) is left exactly as the owner last edited it.
--   3. Retires the 21 sample meals from the demo data (archived, never deleted:
--      past orders keep their details) and takes them off menu templates,
--      current and future weekly menus, and open carts.
--   4. Switches off the sample categories (Mains, Sides, Snacks, Drinks) once
--      they're empty, so school chef's-choice orders pick from the real meals.
--   5. Puts every real meal on each menu template and on the current and future
--      weekly menus, so the next published week shows the real menu.
--
-- ALLERGENS: only what the order form names or the dish is made of
-- (pasta, bread, tortillas, crust, muffins, waffles → wheat; cheese, butter,
-- cream, yogurt, tzatziki, sour cream → milk; egg dishes → eggs; salmon → fish).
-- Recipes can add more (breading, eggs in a batter, soy sauce, nuts in
-- granola…). The owner must check every meal in Admin → Menu → Items before
-- real families order. See docs/menu.md for the list of questions.
-- ═════════════════════════════════════════════════════════════════════════════

do $menu$
begin
  insert into public.menu_categories (name, slug, sort_order) values
    ('Dinner', 'dinner', 1), ('Breakfast', 'breakfast', 2)
  on conflict do nothing;

  -- (slug, name, sides/short description, category, cartoon, contains)
  drop table if exists pg_temp.sc_menu, pg_temp.sc_demo;
  create temp table sc_menu (ord int, slug text, name text, short text, category text, art text, contains text[]);
  insert into sc_menu values
    -- Dinners
    ( 1, 'beef-stew', 'Beef stew', 'With basmati rice, and tzatziki with pita bread.', 'dinner', 'carrots', '{milk,wheat}'),
    ( 2, 'crispy-chicken-tenders', 'Crispy chicken tenders', 'With zucchini fritters, fresh crudités (celery, baby carrots and radishes) and herb tzatziki.', 'dinner', 'broccoli', '{milk}'),
    ( 3, 'chicken-parmesan-smart-sauce', 'Chicken parmesan with Smart Sauce', 'With steamed green beans.', 'dinner', 'pasta', '{milk}'),
    ( 4, 'butternut-squash-carrot-mac-and-cheese', 'Butternut squash & carrot mac and cheese', 'With tomato salad and vinaigrette.', 'dinner', 'pasta', '{milk,wheat}'),
    ( 5, 'classic-lasagna', 'Classic lasagna', 'Organic, pasture-raised beef and Smart Sauce (hidden-veggie tomato sauce), with grilled zucchini.', 'dinner', 'pasta', '{wheat}'),
    ( 6, 'chicken-pot-pie', 'Chicken pot pie', 'With buttered sweet corn.', 'dinner', 'broccoli', '{milk,wheat}'),
    ( 7, 'turkey-chili', 'Turkey chili', 'With shredded cheddar cheese and honey butter cornbread muffins.', 'dinner', 'carrots', '{milk,wheat}'),
    ( 8, 'turkey-zucchini-meatballs', 'Turkey zucchini meatballs', 'With basmati rice, creamy Smart Sauce and buttered peas.', 'dinner', 'broccoli', '{milk}'),
    ( 9, 'salmon-cakes', 'Salmon cakes', 'With baked fun-shaped polenta and herb tzatziki.', 'dinner', 'carrots', '{fish,milk}'),
    (10, 'chicken-piccata', 'Chicken piccata', 'With creamy lemon pasta and peas.', 'dinner', 'pasta', '{milk,wheat}'),
    (11, 'stuffed-sweet-peppers', 'Stuffed sweet peppers', 'Filled with ground turkey and rice.', 'dinner', 'broccoli', '{}'),
    (12, 'asian-style-turkey-lettuce-cups', 'Asian-style turkey lettuce cups', 'With cucumber salad.', 'dinner', 'wrap', '{}'),
    (13, 'chicken-fajitas', 'Chicken fajitas', 'With rice and black beans, tortillas and sour cream.', 'dinner', 'wrap', '{milk,wheat}'),
    -- Breakfasts
    (14, 'egg-bites-feta-spinach', 'Egg bites: feta & spinach', 'Baked egg bites with feta and spinach.', 'breakfast', 'broccoli', '{eggs,milk}'),
    (15, 'egg-bites-potato-pepper-cheddar', 'Egg bites: potato, bell pepper & cheddar', 'Baked egg bites with potato, bell pepper and cheddar.', 'breakfast', 'carrots', '{eggs,milk}'),
    (16, 'muffins-raisin-bran', 'Muffins: raisin bran', 'Please choose one muffin variety per order.', 'breakfast', 'cookie', '{wheat}'),
    (17, 'muffins-zucchini-chocolate-chip', 'Muffins: zucchini chocolate chip', 'Please choose one muffin variety per order.', 'breakfast', 'cookie', '{wheat}'),
    (18, 'muffins-carrot-raisin', 'Muffins: carrot raisin', 'Please choose one muffin variety per order.', 'breakfast', 'cookie', '{wheat}'),
    (19, 'protein-waffles-plain', 'Protein waffles: plain', 'Protein waffles.', 'breakfast', 'cookie', '{wheat}'),
    (20, 'protein-waffles-monster', 'Protein waffles: Monster (spinach chocolate chip)', 'Green protein waffles with spinach and chocolate chips.', 'breakfast', 'cookie', '{wheat}'),
    (21, 'coconut-yogurt-chia-pudding', 'Coconut yogurt chia pudding', 'With fresh fruit and granola.', 'breakfast', 'apple', '{}'),
    (22, 'french-toast-sticks', 'French toast sticks', 'With maple syrup, orange slices and yogurt.', 'breakfast', 'cookie', '{wheat,eggs,milk}'),
    (23, 'breakfast-burrito-bite', 'Breakfast burrito bite', 'With mild harissa sauce.', 'breakfast', 'wrap', '{wheat}'),
    (24, 'english-muffin-egg-sandwiches', 'English muffin egg sandwiches', 'With a turkey sausage patty and cheddar cheese.', 'breakfast', 'cookie', '{wheat,eggs,milk}'),
    (25, 'overnight-oats', 'Overnight oats', 'With berries.', 'breakfast', 'apple', '{}'),
    (26, 'coconut-chia-pudding', 'Coconut chia pudding', 'With GrrNola and berries.', 'breakfast', 'apple', '{}');

  -- 2. Meals (existing slugs untouched, so the owner's edits survive a re-run).
  insert into public.menu_items (name, slug, short_description, category_id, base_price_cents, school_price_cents, is_snack,
                                 portion_label, ingredients)
  select s.name, s.slug, s.short, c.id, 3000, 3000, false, 'Meal box · feeds 2 small children',
         'Ask us for the full ingredient list.'
  from sc_menu s join public.menu_categories c on c.slug = s.category
  on conflict (slug) do nothing;

  insert into public.menu_item_images (menu_item_id, storage_path, alt_text, is_primary)
  select m.id, 'placeholder:' || s.art, s.name || ' (illustration)', true
  from sc_menu s join public.menu_items m on m.slug = s.slug
  where not exists (select 1 from public.menu_item_images i where i.menu_item_id = m.id);

  -- Allergens only for meals that have none yet (never overwrite the owner's list).
  insert into public.menu_item_allergens (menu_item_id, allergen_id, presence)
  select m.id, a.id, 'contains'::public.allergen_presence
  from sc_menu s join public.menu_items m on m.slug = s.slug
  cross join lateral unnest(s.contains) as x(slug)
  join public.allergens a on a.slug = x.slug
  where not exists (select 1 from public.menu_item_allergens e where e.menu_item_id = m.id);

  -- 3. Retire the demo meals (supabase/seed.sql's samples, by slug only).
  create temp table sc_demo (slug text);
  insert into sc_demo values
    ('baked-mac-and-cheese'), ('turkey-avocado-wrap'), ('chicken-veggie-wrap'), ('broccoli-cheddar-bake'),
    ('veggie-pasta-salad'), ('teriyaki-chicken-rice'), ('salmon-sweet-potato'), ('turkey-meatballs-marinara'),
    ('black-bean-quesadilla'), ('peanut-noodle-bowl'), ('chickpea-curry-rice'), ('garden-broccoli-bites'),
    ('carrot-sticks-hummus'), ('rainbow-carrot-slaw'), ('cucumber-edamame-salad'), ('apple-slices-sunbutter'),
    ('oat-apple-cookie'), ('yogurt-berry-parfait'), ('veggie-mini-muffins'), ('strawberry-banana-smoothie'),
    ('vanilla-oat-milk');

  update public.menu_items m set archived_at = now(), is_active = false
  from sc_demo d where m.slug = d.slug and m.archived_at is null;

  delete from public.menu_template_items ti
  using public.menu_items m, sc_demo d
  where ti.menu_item_id = m.id and m.slug = d.slug;

  -- Current and future weeks only; past weeks keep what was served.
  delete from public.menu_week_items wi
  using public.menu_weeks w, public.menu_items m, sc_demo d
  where wi.menu_week_id = w.id and wi.menu_item_id = m.id and m.slug = d.slug
    and w.week_start >= date_trunc('week', now() at time zone 'America/Los_Angeles')::date;

  update public.carts c set lines = coalesce((
      select jsonb_agg(l) from jsonb_array_elements(c.lines) l
      where (l ->> 'menu_item_id')::uuid not in (select m.id from public.menu_items m join sc_demo d on d.slug = m.slug)
    ), '[]'::jsonb)
  where exists (
    select 1 from jsonb_array_elements(c.lines) l
    join public.menu_items m on m.id = (l ->> 'menu_item_id')::uuid join sc_demo d on d.slug = m.slug);

  -- The sample categories (Mains, Sides, Snacks, Drinks) are switched off once
  -- they hold no live meal, so menus and school chef's-choice orders use the real
  -- Dinner and Breakfast meals. The owner can switch one back on in Admin.
  update public.menu_categories c set is_active = false
  where c.slug in ('mains', 'sides', 'snacks', 'drinks') and c.is_active
    and not exists (select 1 from public.menu_items m where m.category_id = c.id and m.archived_at is null);

  -- 4. The real menu on every template and every current or future week.
  insert into public.menu_template_items (menu_template_id, menu_item_id, sort_order)
  select t.id, m.id, s.ord
  from public.menu_templates t cross join sc_menu s join public.menu_items m on m.slug = s.slug
  where t.archived_at is null and m.archived_at is null
  on conflict (menu_template_id, menu_item_id) do nothing;

  insert into public.menu_week_items (menu_week_id, menu_item_id, sort_order)
  select w.id, m.id, s.ord
  from public.menu_weeks w cross join sc_menu s join public.menu_items m on m.slug = s.slug
  where w.week_start >= date_trunc('week', now() at time zone 'America/Los_Angeles')::date and m.archived_at is null
  on conflict (menu_week_id, menu_item_id) do nothing;

  drop table pg_temp.sc_menu, pg_temp.sc_demo;
end
$menu$;
