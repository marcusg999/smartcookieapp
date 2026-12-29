<!--
Source for the owner-managed pages shipped in supabase/bootstrap.sql.
Regenerate with: pnpm legal:seed
Format: "=== slug | Title | footer_group | footer_order | SEO description" starts a page.
"## " / "### " headings, "- " bullets, blank line between paragraphs, **bold**, [link](/path).
{{placeholders}} are filled in when the page is shown (lib/content/legal.ts).
These are a careful starting point, not legal advice: have a California lawyer review them before launch.
-->

=== about | About Smart Cookie | company | 1 | A private kids' chef making healthy, home-cooked meals for families and schools.

Smart Cookie is a private kids' chef service. Hannah cooks healthy, home-made meals every week for families and schools.

=== terms | Terms of Service | legal | 1 | The terms for ordering meals from Smart Cookie.

Effective date: {{effective_date}}

These Terms of Service ("Terms") are an agreement between you and {{legal_name}} ("Smart Cookie", "we", "us") for using our website and app and ordering meals. By creating an account or placing an order, you agree to these Terms, our [Privacy Policy](/privacy), our [Automatic Renewal Terms](/subscription-terms) if you start a plan, and the other policies linked here. If you don't agree, please don't use the service.

## 1. Who can use Smart Cookie

- You must be at least 18 and a parent, legal guardian, or authorized representative of a school.
- Children never have accounts. You enter your child's details on their behalf and confirm you're allowed to.
- Keep your sign-in details private. You're responsible for activity and orders placed from your account. Tell us right away at {{contact_email}} if you think someone else has used it.

## 2. Menus, ordering and cutoffs

- Each week's menu shows the meals, prices, delivery days and the ordering cutoff.
- You can change or cancel an order until the cutoff. After the cutoff the order is final, because we buy ingredients and cook to order.
- Meals are subject to availability. If we have to substitute or cancel a meal, we'll tell you and offer a similar meal, account credit or a refund.
- Photos are examples; meals can vary slightly in appearance and portion.

## 3. Prices, payment and taxes

- Prices are in US dollars and shown before you pay, including any delivery fee, discount and tax.
- We charge your payment method when you place an order (or on your plan's billing date). Payments are processed by Stripe; we never see or store your full card number.
- If a charge fails, the order may be held or cancelled until payment is made.
- We may correct obvious pricing errors. If we do, we'll ask before charging the corrected price, and you can cancel.

## 4. Plans and automatic renewal

Plans renew automatically until you cancel. The price, how often you're billed, and how to cancel are shown before you start, and explained in our [Automatic Renewal Terms](/subscription-terms). You can cancel online at any time on your Plan page.

## 5. Delivery and pick-up

- Delivery days, time windows, zones and fees are shown when you order. Someone should be available, or leave clear instructions for a safe, cool place.
- Once delivered (or dropped at your school as agreed), meals are your responsibility. Refrigerate them promptly and follow our [Food Safety & Reheating](/food-safety) guidance.
- If a delivery is missing or wrong, tell us the same day so we can make it right.

## 6. Allergies and dietary needs

- You're responsible for keeping each child's allergies, dietary needs and notes accurate and up to date, and for confirming them at checkout.
- We list the top 9 allergens (and any others we label) on every meal, show "may contain" warnings where we know of them, and stop a meal that lists one of your child's entered allergens from being added for that child.
- **Our kitchen handles common allergens, including peanuts, tree nuts, milk, eggs, wheat, soy, sesame, fish and shellfish. We can't guarantee any meal is free of an allergen and we never promise "allergen-free".** Please read our [Allergy Policy](/allergy-policy). If your child has a severe allergy, talk with their doctor before ordering.
- Our meals are not medical food and are not a substitute for medical or dietary advice.

## 7. Cancellations, credits and refunds

Our [Refund & Cancellation Policy](/refunds) explains changes, skips, credits and refunds. Nothing in these Terms limits rights you have under California or federal consumer protection law.

## 8. Schools

Schools that order through the school portal also agree to our [School Ordering Terms](/school-terms) and to any written terms accepted when the school was approved.

## 9. Acceptable use

You agree not to:

- access or try to access other people's accounts or information;
- interfere with, overload, scan or probe the service, or get around its security or rate limits;
- use bots or scrapers, or copy or resell our meals, recipes, photos or content;
- give false information, or place orders you don't intend to pay for.

We may suspend or close an account that breaks these Terms, puts others at risk, or is used for fraud. You can close your account at any time from Account → Privacy.

## 10. Our content

The website, app, menus, recipes, photos, logos and text belong to Smart Cookie or our licensors. You may use them only to use the service for your family or school.

## 11. Feedback

If you send us ideas or feedback, we may use them to improve the service without owing you anything.

## 12. Disclaimers

We work hard to keep the service running and our information accurate, but the website and app are provided "as is" and "as available". To the fullest extent the law allows, we disclaim implied warranties of merchantability, fitness for a particular purpose and non-infringement. This does not affect warranties or rights that can't be excluded by law, including your rights regarding the safety and quality of food we sell.

## 13. Limitation of liability

To the fullest extent the law allows, Smart Cookie is not liable for indirect, incidental, special or consequential damages, or lost profits, arising from your use of the website or app. Our total liability for any claim about an order is limited to the amount you paid for that order. These limits don't apply to liability for death or personal injury caused by our negligence, for fraud, or for anything else that can't be limited under California law.

## 14. Indemnity

If you break these Terms or the law, or give us false information (for example about a child's allergies or your authority to order), you agree to cover reasonable costs and claims that result, to the extent the law allows.

## 15. Events beyond our control

We aren't responsible for delays or failures caused by events we can't reasonably control, such as severe weather, power or internet outages, supplier failures, illness outbreaks or government orders. If we can't deliver an order you've paid for, we'll offer credit or a refund.

## 16. Disputes and governing law

Please contact us first at {{contact_email}}; most problems can be solved quickly. These Terms are governed by California law. Any dispute will be decided in the state or federal courts located in the county of our business address, or in small claims court where eligible, unless the law gives you the right to bring it elsewhere.

## 17. Changes to these Terms

We may update these Terms. We'll post the new version here with a new effective date and email you about important changes before they take effect. Changes don't apply to orders already placed.

## 18. Contact

{{legal_name}}, {{mailing_address}}. Email: {{contact_email}}. {{contact_phone}}

=== privacy | Privacy Policy | legal | 2 | What we collect, why, and your California privacy rights.

Effective date: {{effective_date}}

This Privacy Policy explains what {{legal_name}} ("Smart Cookie", "we") collects when you use our website and app to order meals for your children or school, why, who we share it with, and the choices and rights you have, including under the California Consumer Privacy Act as amended by the CPRA ("CCPA") and the California Online Privacy Protection Act ("CalOPPA").

## Notice at collection (summary)

- We collect account, household, child, order, payment-reference, school and technical information, described below.
- We use it to provide meals, run payments and plans, communicate with you, and keep the service secure.
- **We do not sell or share your personal information** for cross-context behavioral advertising, and we don't use advertising trackers.
- We use children's allergy and dietary information only to prepare and label meals.
- Retention periods are described in "How long we keep it". Your rights are described in "Your California privacy rights".

## Who this service is for

Smart Cookie is for parents, guardians and schools. Children never have accounts, and we don't knowingly collect information directly from children under 13. A parent or school enters a child's details on the child's behalf. If you think a child has given us information directly, contact us and we'll delete it.

## What we collect

- **Identifiers and account details:** your name, email address, optional phone number, sign-in method (such as Google, Apple, email link or passkey) and account settings.
- **Household details:** delivery addresses and delivery notes.
- **Children's details, kept to the minimum we need to prepare their meals:** first name, last initial, optional grade or classroom, allergies, dietary preferences and notes. We never ask for a child's birthdate, photo or full surname.
- **Commercial information:** orders, which child each meal is for, delivery dates, amounts, credits, refunds, plans, and the automatic-renewal terms you agreed to.
- **Payment references:** Stripe processes your payments. We never see or store your full card or bank details; we keep Stripe's customer and payment references and the last four digits and brand of a card.
- **School information:** the organization's name, address, classrooms, headcounts, staff contacts and billing details.
- **Internet and security information:** sign-in events, IP address, browser type and device, kept to protect accounts, and error reports with personal details removed.
- **Feedback** you choose to send us.

## Sensitive information

Allergy and dietary information about a child can reveal health information, so we treat it as sensitive. We use it only to provide the meals you ask for: to block meals that clash, to label meals and to prepare them. It's visible only to your household, to your child's school when you link your child to a classroom, and to our kitchen staff for preparing orders. We don't use it to infer anything else about you or your child.

## How we use information

- To take, prepare, label and deliver orders, and to bill for them.
- To run plans and send the emails your account needs (confirmations, receipts, plan, price-change and security notices).
- To send optional emails (new menus, order reminders) that you can turn off at any time from Email preferences or the unsubscribe link in each email.
- To answer questions and provide support.
- To keep the service secure, prevent fraud and abuse, and fix problems.
- To meet legal, tax and accounting obligations.

## Who we share it with

We share information only with:

- **Service providers** that run parts of the service for us under contracts that limit their use of it: Supabase (database and sign-in), Stripe (payments), Resend (email), our hosting provider, Sentry (error reports, with personal details removed), Cloudflare (bot protection) and Upstash (rate limiting).
- **Your child's school,** for children you link to a school classroom: their first name, last initial, classroom and allergy information, so meals reach the right child.
- **Authorities,** when the law requires it, or to protect someone's safety.
- **A buyer or successor,** if the business is sold or reorganized, under this policy.

We don't sell personal information, and we don't share it for cross-context behavioral advertising.

## Cookies and similar technology

We use only cookies needed to run the service, such as keeping you signed in and protecting forms from bots. We don't use advertising or cross-site tracking cookies. See our [Cookie Notice](/cookies).

## How long we keep it

- Your account information, while your account is open.
- When you delete your account, your sign-in is removed right away and your children's records are archived; they, their allergies and your addresses are deleted 24 months later.
- Order and payment records, as long as tax and accounting laws require (generally up to 7 years), with child details removed where possible.
- Security logs, for up to 12 months.

## Your California privacy rights

If you're a California resident, you have the right to:

- **Know and access** the personal information we have about you. Download a copy any time from Account → Privacy → Download my data.
- **Correct** inaccurate information. Edit your details, children and addresses in your account, or ask us.
- **Delete** your personal information. Delete your account from Account → Privacy (cancel any active plan first), or ask us. We may keep information the law requires us to keep.
- **Limit** the use of sensitive information. We already use it only to provide the meals you ask for.
- **Opt out of sale or sharing.** We don't sell or share personal information, so there's nothing to opt out of.
- **Non-discrimination.** Using these rights never affects your price or service.

To make a request, use your account or email {{contact_email}}. We'll confirm your identity (usually by asking you to sign in or reply from your account email) and respond within 45 days. You may use an authorized agent; we'll ask for proof of their authority and may verify your identity directly.

## Do Not Track and Global Privacy Control

We don't track you across other sites, so we treat every visit the same whether or not your browser sends a Do Not Track or Global Privacy Control signal.

## "Shine the Light"

We don't share personal information with third parties for their own direct marketing.

## Security

We protect accounts with encrypted connections, strict access controls (staff need two-step sign-in), rate limits and audit logs. No system is perfectly secure; tell us right away at {{contact_email}} if you think your account was misused.

## Changes and contact

We'll post changes here with a new effective date and email you about important ones. Questions or requests: {{legal_name}}, {{mailing_address}}, {{contact_email}}. {{contact_phone}}

=== subscription-terms | Automatic Renewal Terms | legal | 3 | How Smart Cookie plans renew, change and cancel.

Effective date: {{effective_date}}

These terms explain how Smart Cookie meal plans ("plans") renew, in line with California's Automatic Renewal Law (Business and Professions Code section 17600 and following). They are part of our [Terms of Service](/terms).

## Your plan renews automatically

- **When you start a plan, it continues and you're charged automatically at the price and frequency shown next to the Start button (weekly, every two weeks, or monthly) until you cancel.**
- Before you start, we show the plan's price, billing frequency, any trial or minimum term, and how to cancel, and we ask for your consent. We email you a confirmation with these terms and how to cancel.
- Your plan covers a set number of meals for each billing period, shared across the weeks in that period as shown on your Plan page.

## Free trials and introductory prices

If a plan includes a free trial or introductory price, we'll show when it ends and what you'll be charged after it before you start. You can cancel before the trial ends and you won't be charged.

## Changing your plan

You can change plans, the number of children, or pause (where your plan allows) from your Plan page. Changes take effect as shown before you confirm them.

## Price changes

If we change a plan's price, we'll email you at least 14 days before the new price applies. The new price starts at your first renewal after that notice period. You can cancel before then and you won't be charged the new price.

## Skips and unused meals

Where your plan allows, you can skip a week before its cutoff. Unused meals may roll over to a later week if your plan says so; otherwise they expire at the end of the week. Skipped or unused meals aren't refunded unless the plan says otherwise.

## How to cancel

- **Online, any time:** Account → Plan → Cancel plan. It takes a few clicks and doesn't require calling us.
- **By email:** {{contact_email}}.
- Cancelling stops the next renewal. Meals already paid for are still delivered, and your plan stays active until the end of the period you've paid for.

## Annual or long plans

If we offer a plan of a year or longer, we'll email you a reminder 15 to 45 days before it renews, with the price and how to cancel.

## Failed payments

If a renewal payment fails, we'll email you and try again over the following days. You can update your card from the Plan page. If payment isn't made, the plan may pause or end.

## Contact

{{legal_name}}, {{mailing_address}}, {{contact_email}}.

=== refunds | Refund & Cancellation Policy | legal | 4 | How cancellations, skips, credits and refunds work.

You can change or cancel an order until the weekly cutoff shown on the menu, for a full refund to your original payment method (or account credit, if you prefer).

## After the cutoff

After the cutoff we've already shopped and cooked, so orders can't be cancelled or refunded. If something went wrong (a missing meal, a wrong meal, or a quality problem), tell us the same day at {{contact_email}} and we'll make it right with a replacement, credit or refund.

## Plans

Plan payments cover the meals in that billing period. You can skip weeks before the cutoff where your plan allows, and cancel online at any time to stop the next renewal; see our [Automatic Renewal Terms](/subscription-terms).

## How refunds are paid

Refunds go back to your original payment method and usually appear within 5–10 business days, depending on your bank. Account credit is applied automatically to your next order.

## If we cancel

If we have to cancel or can't deliver an order (for example because of severe weather), you'll get a full refund or credit, your choice.

=== allergy-policy | Allergy Policy | legal | 5 | How Smart Cookie handles allergens.

We take allergies seriously. This policy explains what we do, and what we can't promise.

## What we do

- Each meal lists, to the best of our knowledge, the top 9 US allergens in its ingredients (milk, eggs, fish, shellfish, tree nuts, peanuts, wheat, soy and sesame) plus any others we label, and "may contain / shared equipment" warnings where we know of them.
- When you add a meal for a child whose profile lists an allergen the meal lists, the app stops it and explains why.
- At checkout you confirm each child's allergies are still correct.
- Allergy flags are printed in red on every kitchen list, label and packing list, and severe allergies are marked as severe.

## What we can't promise

**Our kitchen handles all common allergens and uses shared equipment, and ingredients from suppliers may contain traces. Cross-contact can happen, and we can't guarantee any meal is free of an allergen. We never promise "allergen-free" or "allergy-safe".** If your child has a severe or life-threatening allergy, talk with their doctor before ordering, and always check the label before serving.

## Your part

Keep each child's allergies and notes up to date in your account, and tell us right away about any change. Please don't rely on a school or another adult to pass on allergy information.

## Questions or a reaction

If you have a question about an ingredient, email {{contact_email}} before ordering. If you think a meal caused a reaction, get medical help first, then tell us so we can investigate.

=== food-safety | Food Safety & Reheating | legal | 6 | Keeping Smart Cookie meals fresh from delivery to the table.

Our meals are cooked fresh and chilled. Here's how to keep them safe.

## When your meals arrive

- Refrigerate meals within 2 hours of delivery (1 hour if it's hotter than 90°F).
- Keep the fridge at 40°F (4°C) or colder.
- Eat by the "use by" date on the label.

## Packing for school

- Pack cold meals with an ice pack in an insulated bag.
- For hot meals, reheat in the morning until steaming hot and pack in a preheated insulated food jar.

## Reheating

- Follow the reheating instructions on each label.
- Reheat until steaming hot all the way through (165°F / 74°C). Stir halfway and let stand for a minute.
- Don't reheat a meal more than once. Throw away leftovers that have been left out for more than 2 hours.
- Containers are microwave-safe only if the label says so.

## If something seems wrong

If a meal looks, smells or tastes off, or the seal is broken, don't eat it. Tell us the same day at {{contact_email}} and we'll replace or refund it.

=== school-terms | School Ordering Terms | legal | 7 | Terms for schools ordering through the Smart Cookie school portal.

Effective date: {{effective_date}}

These terms apply to schools and organizations ("School") that order through the Smart Cookie school portal, in addition to our [Terms of Service](/terms) and any written terms accepted when the School was approved. If they conflict, the written approval terms win.

## Accounts and staff

- The School's administrator is responsible for who they invite to the portal and for keeping access up to date when staff leave.
- School staff may see the first name, last initial, classroom and allergy information of children enrolled through the School, only to get meals to the right child. Keep that information confidential and use it only for that purpose.

## Standing orders and changes

- Standing orders repeat each week based on classroom headcounts.
- Change headcounts, skip days (holidays, field trips) or add one-off orders in the portal before each week's cutoff. After the cutoff, the week's order is final.

## Delivery

We deliver to the School on the agreed days and drop-off location. The School is responsible for receiving and refrigerating meals promptly and for serving them following our [Food Safety & Reheating](/food-safety) guidance.

## Invoicing and payment

- We invoice monthly for meals delivered in the previous month, unless your approval terms say otherwise.
- Invoices are due within the payment terms shown on the invoice (for example 15 or 30 days) and can be paid by card or bank transfer (ACH).
- We may pause standing orders for invoices that are significantly overdue, after reminders.

## Allergies

Parents keep their child's allergy information up to date. The School agrees to tell us promptly about any allergy information it receives that we may not have. Our [Allergy Policy](/allergy-policy) applies.

## Ending

Either side may end standing orders with 14 days' written notice. Meals delivered before then are still payable.

=== accessibility | Accessibility | legal | 8 | Smart Cookie's commitment to an accessible website and app.

We want everyone to be able to order from Smart Cookie, including people who use screen readers, keyboard navigation, magnification or other assistive technology.

## What we aim for

We design and test the website and app to meet the Web Content Accessibility Guidelines (WCAG) 2.1, level AA. That includes keyboard navigation, labeled form fields, visible focus, sufficient color contrast, text that resizes, and respect for "reduce motion" settings.

## Known limits

Some content from other services, such as the secure payment form provided by Stripe, is outside our direct control; we choose providers that support accessibility.

## Tell us about a problem

If something is hard to use, or you'd like help placing an order another way, email {{contact_email}}. We'll respond within 2 business days and help you order in the meantime.

=== cookies | Cookie Notice | legal | 9 | The cookies Smart Cookie uses, and why.

We use only cookies that are needed for the website and app to work. We don't use advertising cookies, cross-site tracking or third-party analytics cookies, so there's nothing to accept or reject.

## Cookies we use

- **Sign-in session (sb-…):** keeps you signed in securely. Expires when you sign out, or after a period of inactivity.
- **Admin activity (sc_admin_activity):** signs staff out after 30 minutes of inactivity. Staff only.
- **Sign-up choice (sc_signup_intent):** remembers "I'm ordering for a school" for up to 10 minutes while you sign up with Google or Apple.
- **Preview mode:** lets the owner preview unpublished changes. Owner only.
- **Bot protection (Cloudflare Turnstile):** helps tell people from bots on sign-in and sign-up forms.
- **Secure payments (Stripe):** used by the payment form to process payments and prevent fraud.

## Your choices

You can block or delete cookies in your browser settings, but signing in and paying won't work without them. See our [Privacy Policy](/privacy) for more.
