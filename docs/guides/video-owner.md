# Owner & staff guide: animated video script

Built from `scripts/guides/content.mjs` (the same words as the PDF guide). Regenerate with `pnpm guides:build`.

- **Audience:** Hannah and Smart Cookie staff
- **Length:** about 120 seconds, 18 scenes, vertical 9:16 for social and a 16:9 cut for the website.
- **Look:** flat, playful cartoon style matching the app: thick dark-green outlines, offset “sticker” shadows, round color blobs. Palette: cream #fff9f5, logo green #1f3b2d (outlines and text), icing pink #f4b4b6, sunny #ffd66b, mint #8fd8b5, sky #8cc8f0, berry #f07b9a, lavender #b9a2ee, tangerine #ffaa66. Headlines in a bold Bodoni-style serif; body in a clean sans.
- **Assets:** app screenshots in `docs/guides/screens/`, the logo in `public/brand/logo-512.webp`. Use only real app screens; don't invent features.
- **Voice:** warm, friendly, unhurried. Background music: light ukulele or marimba, low under the voice.
- **Rules:** never say or show “allergen-free”. Show the allergy warning text exactly as it appears in the app.

## Opening · 0:00–0:05

- **Voiceover:** Everything customers see, and everything the kitchen needs, from one place. No developer required.
- **Visual:** the Smart Cookie logo bounces in on icing pink with color blobs floating; title “Running Smart Cookie: the owner & staff guide”.

## Scene 1 · 0:05–0:11 · Sign in safely

- **Voiceover:** Staff sign in with a password or link, then a 6-digit code from an authenticator app. Every time.
- **On-screen text:** “Sign in safely”
- **Visual:** the laptop browser screen `docs/guides/screens/a-mfa.jpg` slides in on a berry background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - New staff: open the invite email, or the invite link the owner sent you, then scan the QR code with 1Password, Google Authenticator or Authy.
  - Save your backup codes. Lost them? Account → Security → Generate new backup codes.
  - Sensitive changes (prices, refunds, staff roles) ask for a fresh code.
  - Admin sessions end after 30 minutes idle or 12 hours.

## Scene 2 · 0:11–0:17 · This Week: your home base

- **Voiceover:** Meals this week, families and schools, who has paid, children with allergies, capacity, and every order.
- **On-screen text:** “This Week: your home base”
- **Visual:** the laptop browser screen `docs/guides/screens/a-week.jpg` slides in on a sun background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - Switch weeks with the date chips at the top.
  - Shortcuts jump to the cook list, allergy board, labels, packing and manifest.
  - Search orders by family, child or school.

## Scene 3 · 0:17–0:23 · Menu items & allergens

- **Voiceover:** Add or edit a meal: name, photo, price, description, allergens, may-contain warnings and badges.
- **On-screen text:** “Menu items & allergens”
- **Visual:** the laptop browser screen `docs/guides/screens/a-menu.jpg` slides in on a mint background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - Tick every allergen a meal contains. This is what stops it being added for a child with that allergy.
  - Add custom allergens, badges and categories under Menu.
  - Archive a meal instead of deleting it; past orders keep their details.

## Scene 4 · 0:23–0:29 · Meal photos & ingredients

- **Voiceover:** Open a meal to add your own photos, and the ingredients for one portion so the cook list can total your shopping.
- **On-screen text:** “Meal photos & ingredients”
- **Visual:** the laptop browser screen `docs/guides/screens/a-item.jpg` slides in on a tangerine background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - Photos straight from your phone are fine: big ones are shrunk, turned upright, and location data is removed.
  - A meal's first real photo replaces the cartoon. Use “Make main” to pick a different one.
  - iPhone HEIC photos: upload them with Safari, or export them as JPEG first.
  - Describe each photo in the alt-text box; it's read aloud to families who use screen readers.

## Scene 5 · 0:29–0:35 · Weekly menus

- **Voiceover:** Pick which meals run each week, set delivery days and the cutoff, then publish. Families are emailed.
- **On-screen text:** “Weekly menus”
- **Visual:** the laptop browser screen `docs/guides/screens/a-weeks.jpg` slides in on a sky background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - Start from a template or copy a past week to save time.
  - Set a capacity per meal so it shows “sold out” instead of overbooking.
  - Drafts are private until you publish.

## Scene 6 · 0:35–0:41 · The cook list

- **Voiceover:** After the cutoff, every meal for each day, totalled, with allergy-modified portions split out.
- **On-screen text:** “The cook list”
- **Visual:** the laptop browser screen `docs/guides/screens/a-cook.jpg` slides in on a tangerine background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - Print it or download PDF / CSV.
  - “Allergy-modified” lines tell you how many to make safe for whom.
  - Ingredients: the week's shopping list and each day's amounts (also in the PDF and Ingredients CSV).
  - The dietary roll-up shows vegetarian and other diets at a glance.

## Scene 7 · 0:41–0:47 · The allergy board

- **Voiceover:** Every child with an allergy who has a meal this week, in red, with a prep check for each meal.
- **On-screen text:** “The allergy board”
- **Visual:** the laptop browser screen `docs/guides/screens/a-allergies.jpg` slides in on a berry background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - Tick “Prep check” as each meal is made allergy-safe. Your name and time are recorded.
  - “Needs attention” shows conflicts if a meal or a child's profile changed after ordering.
  - Only the owner can approve an exception for a specific child and meal.

## Scene 8 · 0:47–0:53 · Labels & packing

- **Voiceover:** Print labels for Avery 5163 sheets, with allergens in red, reheating and use-by dates. Then pack by route.
- **On-screen text:** “Labels & packing”
- **Visual:** the laptop browser screen `docs/guides/screens/a-labels.jpg` slides in on a lavender background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - Labels can be printed for the whole week or a single day.
  - Big school classes: Settings → Kitchen can print one label per bag. Named and allergy-safe meals keep their own label.
  - Packing lists group bags by school and by home delivery route.

## Scene 9 · 0:53–0:59 · Delivery routes & drivers

- **Voiceover:** The delivery manifest is the driver's list. Choose a driver for each stop, put the stops in order, and send directions.
- **On-screen text:** “Delivery routes & drivers”
- **Visual:** the laptop browser screen `docs/guides/screens/a-manifest.jpg` slides in on a mint background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - Add drivers at the bottom of the manifest. They don't need an account.
  - Use the up and down arrows to set the order of each run.
  - Filter by driver, then “Open in Google Maps” for turn-by-turn directions.
  - Mark each stop delivered; school admins get a “delivered” email.

## Scene 10 · 0:59–1:05 · Orders, payments & refunds

- **Voiceover:** Find any order, see what's paid, and refund or credit a family if something went wrong.
- **On-screen text:** “Orders, payments & refunds”
- **Visual:** the laptop browser screen `docs/guides/screens/a-orders.jpg` slides in on a sun background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - “Who has paid” lists unpaid family orders and school invoices.
  - Refunds go back to the card; credit is used on the next order.
  - Ops staff can refund up to their limit; bigger refunds need the owner.

## Scene 11 · 1:05–1:11 · Plans & prices

- **Voiceover:** Create plans (meals per week, price, skips, rollover) without a developer. Change prices safely.
- **On-screen text:** “Plans & prices”
- **Visual:** the laptop browser screen `docs/guides/screens/a-plans.jpg` slides in on a mint background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - A price change for current subscribers is emailed first and applies at their first renewal 14+ days later (California law).
  - Set whether unused meals roll over, and the maximum.
  - Retire a plan to stop new sign-ups; existing families keep it.

## Scene 12 · 1:11–1:17 · Schools

- **Voiceover:** Approve new schools, set their terms, manage classrooms and standing orders, and invoice monthly.
- **On-screen text:** “Schools”
- **Visual:** the laptop browser screen `docs/guides/screens/a-schools.jpg` slides in on a sky background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - Accounts receivable shows what each school owes and how overdue.
  - Invoices are created automatically each month; schools pay by card or ACH.
  - School admins are emailed when their meals are marked delivered.
  - School staff see only their own children, classrooms and allergies.

## Scene 13 · 1:17–1:23 · Website words & pictures

- **Voiceover:** Every word customers see lives in Content. Edit, preview, then publish.
- **On-screen text:** “Website words & pictures”
- **Visual:** the laptop browser screen `docs/guides/screens/a-content.jpg` slides in on a tangerine background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - Site text: headlines, buttons, sign-in and two-step pages, the install card, the offline page and more.
  - Media: upload photos from your phone or camera (big photos are shrunk automatically).
  - FAQs and testimonials have their own editors.

## Scene 14 · 1:23–1:29 · Policies & legal pages

- **Voiceover:** Terms, Privacy, Automatic Renewal, Refunds, Allergy, Food Safety, School Terms, Accessibility and Cookies.
- **On-screen text:** “Policies & legal pages”
- **Visual:** the laptop browser screen `docs/guides/screens/a-pages.jpg` slides in on a berry background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - Fill in Content → Legal details (legal name, mailing address, email) once; every policy uses them.
  - Choose which footer column each page appears in.
  - Have a California lawyer review the policies before launch.

## Scene 15 · 1:29–1:35 · Emails

- **Voiceover:** Edit the wording of every email: confirmations, reminders, plan notices and school invoices.
- **On-screen text:** “Emails”
- **Visual:** the laptop browser screen `docs/guides/screens/a-emails.jpg` slides in on a lavender background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - Preview with sample data and send yourself a test.
  - “Recently sent” shows if each email was delivered, bounced or marked as spam.
  - Earlier versions: restore any of the last 30 saves of an email's wording.
  - Fill-in fields like {{first_name}} are listed beside the editor.

## Scene 16 · 1:35–1:41 · Settings, zones & discounts

- **Voiceover:** Business details, cutoffs, fees, delivery zones and ZIP codes, discount codes, labels and email timing.
- **On-screen text:** “Settings, zones & discounts”
- **Visual:** the laptop browser screen `docs/guides/screens/a-settings.jpg` slides in on a sun background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - Pause ordering with one switch (and a message for families).
  - Delivery zones set ZIP codes, days, windows, fees and free-delivery amounts.
  - Changing tax or payout settings asks for a fresh code.

## Scene 17 · 1:41–1:47 · Staff & roles

- **Voiceover:** Invite staff and choose their role. Only the owner can grant or remove roles.
- **On-screen text:** “Staff & roles”
- **Visual:** the laptop browser screen `docs/guides/screens/a-staff.jpg` slides in on a mint background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - Invite emails them a sign-in link. Email not arriving? Use “Create invite link” (or “Copy invite link” next to them) and text it to them. It works once, for 10 minutes.
  - Kitchen: cook list, labels, packing and allergies. No prices or payments.
  - Ops: orders, customers, schools, delivery and refunds up to a limit.
  - Owner: everything. There must always be at least one owner.

## Scene 18 · 1:47–1:53 · Pilot & audit log

- **Voiceover:** Invite founding families with codes, watch the pilot numbers, and see who changed what, when.
- **On-screen text:** “Pilot & audit log”
- **Visual:** the laptop browser screen `docs/guides/screens/a-audit.jpg` slides in on a sky background; zoom slowly toward the key area.
- **Callouts (pop in one by one):**
  - Pilot: create invite codes and read family feedback.
  - The audit log records every admin change. No one can edit or delete it.
  - Customer data export and account deletion are built in (California privacy).

## Closing · 1:53–1:58

- **Voiceover:** Weekly checklist. Mon–Tue: build next week's menu (copy a week or use a template) and publish it.
- **Visual:** logo on dark green; website address; small print: “This guide shows demo data. Keep your authenticator and backup codes private, never share your sign-in, and never let anyone else use your staff account.”

## Higgsfield prompt starter

> Playful flat 2D cartoon explainer for a kids' healthy meal service called Smart Cookie. Cream background, thick dark green (#1f3b2d) outlines, icing-pink (#f4b4b6) accents with sunny yellow, mint, sky blue, berry and lavender color blobs. Bold serif headlines. Show a smartphone/laptop displaying the provided app screenshot; gentle camera push-in, UI callouts popping in as rounded sticker cards with check marks. Cheerful, calm pacing, no text other than the provided headline.
