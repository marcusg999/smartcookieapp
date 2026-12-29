-- Email wording that doesn't promise allergy safety: the auto-filled plan
-- email's preview line said "Allergies checked." Only changes it if the owner
-- hasn't edited it (Admin → Emails).
update public.email_templates
set preheader = 'Your plan''s meals are chosen. Have a look before delivery.'
where key = 'subscription_autofill' and preheader = 'Your plan''s meals are chosen. Allergies checked.';
