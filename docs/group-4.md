# Group 4: the remaining nice-to-haves

What was built, how to test it, and known gaps. The site stays a staging/demo
until Hannah reviews it and connects her own Stripe account.

## 4a. Ingredients in the cook-list PDF

The cook-list PDF ends with an **Ingredients** page: the whole week (the shopping list), each day, and the meals that have no ingredients entered yet. It matches the screen and the Ingredients CSV.

## 4b. "Delivered" email for schools

When ops mark a school's stop delivered, each of the school's **admins** gets one email for that day, with the number of meals delivered. A second classroom order the same day doesn't send another. The wording is under Admin → Content → Emails → "Delivered (school)" (fill-in fields: `{{school_name}}`, `{{meal_count}}`, `{{delivery_date}}`).

## 4c. One label per bag for big school classes

Settings → Kitchen → **Labels for school classes**: "One label per meal" (as before) or "One label per bag".

- Per bag: a classroom's unnamed meals are grouped by day and meal into bags of "School meals per bag". Each bag label shows "Bag 2 of 3 · 12 meals", the meal × count, allergens and use-by.
- **Meals for a named child, or prepared allergy-safe, always keep their own label.**

## 4d. Email wording history

Every save of an email keeps the wording it replaced (the last 30 per email). The email editor's **Earlier versions** list shows them; **Restore** puts one back, and the current wording is kept as a version too. Only the owner can see them; restores are audited.

## 4e. Delivery routes and drivers

On the delivery manifest:

- **Drivers** (bottom of the page): add or remove drivers (name, optional phone). They don't need an account.
- Each stop has a **driver** picker and **up/down** buttons to set the order of the run. The order is saved per delivery day.
- Filter by driver to see one run. **Open in Google Maps** gives turn-by-turn directions through that run's undelivered stops in order (Google allows 10 stops per link, so long runs get "part 1 of 2", and so on). Printing shows just that run.
- There's no automatic "shortest route" (that needs a paid mapping service). Order the stops by hand, or start from the default order (zone, then ZIP).

## 4f. Typed input lost on family pages (bug fix)

**Cause**, found with an instrumented test on a slowed-down browser: after step 1 of the welcome steps, the server refresh started a React _view transition_. The logo's named transition triggered one on every page refresh, and the family pages had a page transition. A ZIP typed while one was running was reset a few milliseconds later. 3 of 40 slow runs failed before; 60 of 60 pass after.

**Fix**:

- the logo's named transition was removed (it was cosmetic);
- the family pages no longer use page transitions (they're forms);
- the marketing pages keep their fade;
- the earlier test workaround was removed, and a slow-phone regression test was added.

## 4g. Offline support

The installed app (and the website after a first visit) now has a service worker (`public/sw.js`, hand-written, no new dependency):

- **Pages** always come from the network when online. A copy of the home page, menu, plans, FAQ, order screen, orders and account is kept, so a parent who's offline can still see what they last opened, for up to 7 days.
- Anything else shows a friendly **offline page** (wording in Content → Site text → "Offline page").
- **Never cached:** admin, school portal, API, sign-in/auth, checkout and onboarding.
- **Privacy:** signing out, "sign out everywhere" and deleting the account wipe the saved pages on that device.
- Headers for `sw.js` follow the Next.js PWA guide (never cached by the browser, its own strict CSP).

## 4h. "Install the app" card

Families can install Smart Cookie on their phone from the website, with no app store. A card at the top of the family pages (orders, menu, kids, favorites, account) invites them:

- **Android and computers (Chrome, Edge, Samsung Internet):** an **Install** button that opens the browser's own install dialog. It only appears when the browser says the app can be installed.
- **iPhone and iPad:** the two steps (Share, then "Add to Home Screen"), since iOS has no install button for websites.
- **Hidden** once the app is installed (opened from the home screen), and for 30 days after "Not now" on that device.
- **Wording** is in Content → Site text → "Install the app (home-screen card)".

## 4i. "Copy invite link" for staff

Staff invites are emailed by Supabase Auth. Until Supabase is connected to real email (Auth → SMTP, see `docs/go-live.md`), Supabase only delivers to members of the Supabase team, so an invited cook or driver never gets the email. Admin → Staff now has:

- **Create invite link** (next to Invite): creates the account with the chosen role and shows a single-use link for the owner to send privately.
- **Copy invite link** on any staff member who has **never signed in**: a fresh link (the old one may have expired).

Safeguards: owner only, at AAL2, with a fresh authenticator code (same as Invite); never for an email that already has an account (no sign-in links into someone's existing account); the link is shown once and never stored or logged (the audit log records `staff.invite_link_created`, not the link); it is single-use and expires with Supabase's email-link lifetime (`otp_expiry`, 10 minutes in `supabase/config.toml`). Opening it signs the person in and sends them straight to authenticator setup.

## 4j. Real meal photos from a phone

Checked end to end with a real-size 12-megapixel phone photo, and fixed what would have tripped Hannah up:

- **Her photo becomes the main photo.** The sample meals start with a cartoon placeholder as their main image; a meal's first real photo now replaces it as the main photo automatically (before, it was added second and families kept seeing the cartoon). She can still choose another with **Make main**.
- **Big photos from Safari.** The browser shrinks photos over 3.5 MB before upload. Safari can't produce WebP, so it now falls back to JPEG (before, big photos could fail to upload from an iPhone or a Mac's Safari).
- **iPhone HEIC photos** (AirDropped or exported to a Mac): converted in the browser when it can open them (Safari); otherwise a clear message explains how (use Safari, or Preview → File → Export → JPEG). Photos picked on the iPhone itself are converted to JPEG by iOS.
- Rotation and location data were already handled on the server (photos are turned upright and EXIF is stripped).

## How to test

- `pnpm db:test`: `group4.test.sql` (school delivered email, email versions, drivers/routes permissions).
- `pnpm test`: labels per bag, routes (ordering, moves, Maps links), ingredient roll-up.
- e2e:
  - `e2e/kitchen.spec.ts`: ingredient PDF; a driver, a stop and the Maps link;
  - `e2e/family.spec.ts`: slow-phone typing;
  - `e2e/offline.spec.ts`: offline viewing, offline page, cache wiped on sign-out;
  - `e2e/admin.spec.ts`: invite link created, opened once (then refused), and the Copy invite link button goes once they've signed in;
  - `e2e/admin.spec.ts`: a 12 MP phone photo with rotation data uploads, is stored upright as WebP with no EXIF, and becomes the main photo over the placeholder; an HEIC the browser can't open gets the how-to message;
  - `e2e/install.spec.ts`: iPhone steps and "Not now", the one-tap Install button, no card once installed.

## Known gaps

- Routes are ordered by hand; there's no map optimization or live driver tracking.
- Offline mode is read-only: ordering, paying and changes need a connection.
- A saved page is a snapshot from when it was last opened online (orders or menus may have changed since).
- The install card only shows on the family pages (after sign-in), not on the public website.
- Drivers see their run through the Google Maps link or a printout; they have no login of their own.
