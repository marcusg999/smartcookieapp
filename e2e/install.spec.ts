import { expect, signInWithPassword, test } from "./support/fixtures";
import { createUser, uniqueEmail } from "./support/supabase";

// "Add Smart Cookie to your home screen" card on the family pages.
test.skip(({ browserName }) => browserName !== "chromium", "install prompt: Chromium");

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

test.describe("on an iPhone", () => {
  test.use({ userAgent: IPHONE_UA });

  test("shows the Add to Home Screen steps, and Not now hides it", async ({ page }) => {
    const email = uniqueEmail("install-ios");
    await createUser(email);
    await signInWithPassword(page, email, "/orders");
    await expect(page).toHaveURL(/\/orders/);

    const card = page.getByTestId("install-prompt");
    await expect(card.getByRole("heading", { name: "Get the Smart Cookie app" })).toBeVisible();
    await expect(card.getByText("Tap the Share button in Safari")).toBeVisible();
    await expect(card.getByText("Choose “Add to Home Screen”")).toBeVisible();
    await expect(card.getByRole("button", { name: "Install" })).toHaveCount(0);

    await card.getByRole("button", { name: "Not now" }).click();
    await expect(card).toBeHidden();
    await page.reload();
    await expect(page).toHaveURL(/\/orders/);
    await expect(page.getByTestId("install-prompt")).toHaveCount(0);
  });
});

test("Android/desktop: the browser's install event shows a one-tap Install button", async ({ page }) => {
  const email = uniqueEmail("install-android");
  await createUser(email);
  await signInWithPassword(page, email, "/orders");
  await expect(page).toHaveURL(/\/orders/);

  // Stand in for Chrome's install event (it only fires when the browser decides).
  await page.evaluate(() => {
    const e = new Event("beforeinstallprompt", { cancelable: true }) as Event & Record<string, unknown>;
    e.prompt = async () => {
      (window as unknown as { prompted: boolean }).prompted = true;
    };
    e.userChoice = Promise.resolve({ outcome: "accepted" });
    window.dispatchEvent(e);
  });

  const card = page.getByTestId("install-prompt");
  await card.getByRole("button", { name: "Install", exact: true }).click();
  await expect(card).toBeHidden();
  expect(await page.evaluate(() => (window as unknown as { prompted?: boolean }).prompted)).toBe(true);
});

test("already installed (opened from the home screen): no card", async ({ page }) => {
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (q: string) =>
      q.includes("display-mode: standalone") ? ({ ...real(q), matches: true } as MediaQueryList) : real(q);
  });
  const email = uniqueEmail("install-done");
  await createUser(email);
  await signInWithPassword(page, email, "/orders");
  await expect(page).toHaveURL(/\/orders/);
  await page.evaluate(() => {
    const e = new Event("beforeinstallprompt", { cancelable: true }) as Event & Record<string, unknown>;
    e.prompt = async () => undefined;
    e.userChoice = Promise.resolve({ outcome: "dismissed" });
    window.dispatchEvent(e);
  });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByTestId("install-prompt")).toHaveCount(0);
});
