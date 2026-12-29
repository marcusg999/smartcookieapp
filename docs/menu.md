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

## Plans, minimum and wording

`supabase/plans-smart-cookie.sql` (`pnpm db:plans`, or paste it into the SQL Editor) sets up the rest of the order form. It is safe to re-run and never overwrites the owner's edits.

- **Plans:** "5 meal boxes a week" ($150) and "10 meal boxes a week" ($300), for the household, extra boxes $30. The sample lunch plans are retired (archived; anyone on one keeps it).
- **Minimum:** the two demo delivery zones go to a $120 minimum order (four boxes). Locally the test data keeps its low sample minimums so automated tests can check out a single meal.
- **Wording** is in `supabase/wording-smart-cookie.sql` (`pnpm db:wording`): the home page and "How it works" say dinner instead of lunch, and the hero caption names the butternut mac and cheese. School pages still say lunch (schools order class lunches).

## Allergy wording

Hannah takes children's allergies seriously but can't promise a meal won't meet an allergen. The site, school portal, policy pages, plan email and guides therefore never say "allergy-safe", "allergen-free" or "checked". They say:

- meals list the allergens in their ingredients, to the best of our knowledge;
- a meal that lists one of a child's allergens is flagged and can't be added for that child (the app still enforces this);
- the kitchen handles common allergens and uses shared equipment, so cross-contact can't be ruled out.

School orders show "allergy swaps" and "Without Sesame" rather than "allergy-safe". Kitchen screens (staff only) still say "prepare allergy-safe" as an instruction to the cook. **Hannah should have a lawyer review the final wording,** especially the Allergy Policy and Terms (Admin → Pages).

## Things the order form says that the app doesn't do yet

These need Hannah's decision.

- **A box feeds two small children.** Meals are still chosen per child, so a family with two children who wants one shared box picks it for one child. Options: order per household, or keep per child and price per child.
- **5–10 meals a week.** The plans offer 5 or 10; there's no rule stopping a family ordering 4 à la carte (above the $120 minimum) or more than 10.
- **Weekly or twice-weekly delivery.** Delivery days come from each zone and week.
- **Delivery fee.** The demo zones still charge $4.99 / $6.99 under $60 / $80, which the $120 minimum makes free in practice. Set the fee in Admin → Zones if Hannah charges one.
