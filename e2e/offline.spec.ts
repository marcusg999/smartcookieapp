import { expect, signInWithPassword, test } from "./support/fixtures";
import { createUser, uniqueEmail } from "./support/supabase";

import type { Page } from "@playwright/test";

// Group 4g: the installed app works offline for pages already opened, shows
// an offline page otherwise, and forgets saved pages on sign-out.
test.skip(({ browserName }) => browserName !== "chromium", "service workers: Chromium");

async function swReady(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((r) => navigator.serviceWorker.addEventListener("controllerchange", r, { once: true }));
  });
}

test("pages opened online still open offline; others show the offline page", async ({ page, context }) => {
  await page.goto("/menu");
  await swReady(page);
  await page.reload(); // now controlled: this visit is saved
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const heading = await page.getByRole("heading", { level: 1 }).textContent();

  await context.setOffline(true);
  await page.goto("/menu");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading!);
  await page.goto("/faq"); // never opened
  await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
  await context.setOffline(false);
});

test("signing out deletes the pages saved for offline use", async ({ page, context }) => {
  const email = uniqueEmail("offline");
  await createUser(email);
  await signInWithPassword(page, email, "/orders");
  await expect(page).not.toHaveURL(/sign-in/);
  await swReady(page);
  await page.goto("/orders");
  await expect(page).toHaveURL(/\/orders/);
  expect(
    await page.evaluate(async () => (await caches.open("sc-pages-v1").then((c) => c.match("/orders"))) !== undefined),
  ).toBe(true);

  await page.goto("/account?skip=1"); // a new account would otherwise go to the welcome steps
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/signed_out=1/);
  await expect
    .poll(() =>
      page.evaluate(async () => (await caches.open("sc-pages-v1").then((c) => c.match("/orders"))) === undefined),
    )
    .toBe(true);

  await context.setOffline(true);
  await page.goto("/orders");
  await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
  await context.setOffline(false);
});
