# Smart Cookie's real menu

`supabase/menu-smart-cookie.sql` (run with `pnpm db:menu`) loads the dinners and breakfasts from Hannah's order form. It replaced the 21 sample meals that the demo data used to create. Locally, `supabase db reset` loads it before the demo data (`supabase/config.toml` → `[db.seed]`).

## What's in it

- **How to run it:** `pnpm db:menu` from a terminal, or paste the whole file into Supabase → SQL Editor and click Run.
- **Categories:** Dinner and Breakfast. The empty sample categories (Mains, Sides, Snacks, Drinks) are switched off. School "chef's choice" orders then pick from any real meal; the owner can switch a category back on in Admin → Menu → Categories.
- **13 dinners and 13 breakfasts.** The sides from the form are in each meal's short description, for example "With basmati rice, and tzatziki with pita bread."
- **Varieties are separate meals,** because a family orders a specific one:
  - Egg bites: feta & spinach, and potato, bell pepper & cheddar;
  - Muffins: raisin bran, zucchini chocolate chip, and carrot raisin (the description repeats "Please choose one muffin variety per order"; the app doesn't enforce it);
  - Protein waffles: plain, and Monster (spinach chocolate chip).
- **Price:** $30 a meal box, the same for schools. Portion: "Meal box · feeds 2 small children".
- **Photos:** cartoon placeholders until Hannah uploads her own (her first photo becomes the main one).
- **Ingredients for the cook list:** none yet. Hannah enters amounts per portion if she wants the shopping list (Menu → Items → a meal).
- **Every template and every current or future weekly menu** gets all 26 meals; past weeks keep what was served.

Running it again never changes a meal that already exists, so Hannah's edits are safe.

## Allergens: Hannah must confirm every meal before real families order

The script only lists allergens that the order form names, or that the dish is made of:

- pasta, bread, pita, tortillas, crust, muffins, waffles, French toast → **wheat**;
- cheese, butter, cream, yogurt, tzatziki, sour cream → **milk**;
- egg dishes → **eggs**;
- salmon → **fish**.

That errs on the safe side (it blocks more, not less), but recipes usually contain more than the menu says. Please check each meal in Admin → Menu → Items, add anything missing (including "may contain" warnings for shared equipment), and remove anything that doesn't apply (for example a gluten-free crust).

| Meal                                     | Listed now        | Questions for Hannah                                                                                                         |
| ---------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Beef stew                                | milk, wheat       | Is the stew thickened with flour?                                                                                            |
| Crispy chicken tenders                   | milk              | What's in the coating (wheat, eggs)? The zucchini fritters (wheat, eggs)?                                                    |
| Chicken parmesan with Smart Sauce        | milk              | Breaded (wheat, eggs)?                                                                                                       |
| Butternut squash & carrot mac and cheese | milk, wheat       | Is the vinaigrette made with mustard or anything else?                                                                       |
| Classic lasagna                          | wheat             | Cheese (milk)? Egg in the noodles or filling?                                                                                |
| Chicken pot pie                          | milk, wheat       | Egg wash on the crust?                                                                                                       |
| Turkey chili                             | milk, wheat       | Eggs in the cornbread muffins?                                                                                               |
| Turkey zucchini meatballs                | milk              | Breadcrumbs (wheat) or egg as a binder? Is the "creamy" sauce dairy?                                                         |
| Salmon cakes                             | fish, milk        | Breadcrumbs (wheat) or egg as a binder?                                                                                      |
| Chicken piccata                          | milk, wheat       | Is the chicken dredged in flour?                                                                                             |
| Stuffed sweet peppers                    | none              | Any cheese on top?                                                                                                           |
| Asian-style turkey lettuce cups          | none              | Soy sauce (soy, wheat)? Sesame oil or seeds? Peanuts?                                                                        |
| Chicken fajitas                          | milk, wheat       | Corn or flour tortillas?                                                                                                     |
| Egg bites (both)                         | eggs, milk        | —                                                                                                                            |
| Muffins (all three)                      | wheat             | Eggs, milk, butter? Chocolate chips with milk? Any nuts?                                                                     |
| Protein waffles (both)                   | wheat             | Eggs, milk? What protein (whey = milk, soy)? Chocolate chips with milk?                                                      |
| Coconut yogurt chia pudding              | none              | Dairy-free coconut yogurt? What's in the granola (wheat, tree nuts, peanuts)? Coconut is listed separately by some families. |
| French toast sticks                      | wheat, eggs, milk | —                                                                                                                            |
| Breakfast burrito bite                   | wheat             | Eggs? Cheese?                                                                                                                |
| English muffin egg sandwiches            | wheat, eggs, milk | Anything in the turkey sausage (soy)?                                                                                        |
| Overnight oats                           | none              | Made with milk or a plant milk (soy, tree nuts)? Oats processed with wheat?                                                  |
| Coconut chia pudding                     | none              | What's in the GrrNola (wheat, tree nuts, peanuts, seeds)? Is "GrrNola" the right name?                                       |

## Things the order form says that the app doesn't do yet

These need Hannah's decision. Nothing was changed for them.

- **A box feeds two small children.** The app orders per child, so a family with two children would order two boxes. Options: order per household instead, or keep per child and price per child.
- **4-meal minimum and 5–10 meals a week** for the trial. The app has a minimum order **amount** per delivery zone (Admin → Zones). $120 would match four $30 boxes. There's no "5–10 meals" rule.
- **Weekly or twice-weekly delivery.** Delivery days come from each zone and week.
- **Plans** (Admin → Plans) still show the sample "3 / 5 lunches a week" plans and prices. They should match the meal-box pricing before families subscribe.
