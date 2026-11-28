import { expect, signInWithPassword, test } from "./support/fixtures";
import { createUser, enrollTotp, uniqueEmail } from "./support/supabase";
import { freshTotp } from "./support/totp";

// Legal pages in the footer, the sign-up consent line, and the how-to guides.
const LEGAL = [
  ["Terms of Service", "/terms"],
  ["Privacy Policy", "/privacy"],
  ["Automatic Renewal Terms", "/subscription-terms"],
  ["Refund & Cancellation Policy", "/refunds"],
  ["Allergy Policy", "/allergy-policy"],
  ["Food Safety & Reheating", "/food-safety"],
  ["School Ordering Terms", "/school-terms"],
  ["Accessibility", "/accessibility"],
  ["Cookie Notice", "/cookies"],
] as const;

test("the footer lists every policy under Legal, and each page loads with its details filled in", async ({ page }) => {
  await page.goto("/");
  const legal = page.getByRole("contentinfo").getByRole("navigation", { name: "Legal" });
  for (const [name, href] of LEGAL) await expect(legal.getByRole("link", { name })).toHaveAttribute("href", href);
  await expect(page.getByRole("contentinfo")).toContainText(`© ${new Date().getFullYear()}`);

  for (const [name, href] of LEGAL) {
    await page.goto(href);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    // Placeholders are always filled in; none leak through as {{…}}.
    await expect(page.locator("article")).not.toContainText("{{");
  }
  await page.goto("/subscription-terms");
  await expect(page.locator("article")).toContainText("Account → Plan → Cancel plan");
});

test("sign-up links to the terms and privacy policy", async ({ page }) => {
  await page.goto("/sign-up");
  await expect(page.getByRole("link", { name: "Terms of Service" })).toHaveAttribute("href", "/terms");
  await expect(page.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
});

test("the family guide is linked from the home page and downloads as a PDF", async ({ page, request }) => {
  await page.goto("/");
  const link = page.getByRole("link", { name: /Download the family guide/ });
  await expect(link).toHaveAttribute("href", "/guides/smart-cookie-family-guide.pdf");
  const res = await request.get("/guides/smart-cookie-family-guide.pdf");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/pdf");
});

test("the staff guide is for signed-in staff only, and the owner sees every plan", async ({
  page,
  request,
  isMobile,
}) => {
  test.skip(isMobile, "admin flows run once, on desktop");
  // Signed out: the admin area doesn't reveal itself.
  expect((await request.get("/admin/guide", { maxRedirects: 0 })).status()).not.toBe(200);

  const email = uniqueEmail("owner");
  await createUser(email, ["owner"]);
  const secret = await enrollTotp(email);
  await signInWithPassword(page, email);
  await page.getByLabel("6-digit code").fill(await freshTotp(secret));
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);

  const res = await page.request.get("/admin/guide");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/pdf");

  // Regression: the plans list was empty (ambiguous subscriptions → plans join).
  await page.goto("/admin/plans");
  await expect(page.getByText("3 Lunches / week / child")).toBeVisible();
});
