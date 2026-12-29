import { randomUUID } from "node:crypto";

import { expect, signInWithPassword, test } from "./support/fixtures";
import { admin, createUser, enrollTotp, uniqueEmail } from "./support/supabase";
import { freshTotp } from "./support/totp";

import type { Page } from "@playwright/test";

// Phase 4 admin portal. Runs once (desktop); every test makes its own staff user.
test.skip(({ isMobile }) => isMobile, "admin flows run once, on desktop");
test.describe.configure({ mode: "parallel" });

async function signInStaff(page: Page, roles: string[]) {
  const email = uniqueEmail(roles[0]!);
  await createUser(email, roles);
  const secret = await enrollTotp(email);
  await signInWithPassword(page, email);
  await page.getByLabel("6-digit code").fill(await freshTotp(secret));
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  return secret;
}

test("owner edits the hero, previews the draft, publishes, and the public page shows it", async ({ page, browser }) => {
  test.slow();
  const key = "home.hero.eyebrow";
  const { data: original } = await admin
    .from("content_blocks")
    .select("draft_value, published_value")
    .eq("key", key)
    .single();
  const text = `Fresh test ${randomUUID().slice(0, 8)}`;
  try {
    await signInStaff(page, ["owner"]);
    await page.goto("/admin/content?group=home");
    const block = page.getByRole("region", { name: "Small label above the headline" });
    await block.getByRole("textbox").fill(text);
    await block.getByRole("button", { name: "Save draft" }).click();
    await expect(block.getByText("Draft, not live yet")).toBeVisible();

    // A visitor still sees the published copy.
    const visitor = await browser.newPage();
    await visitor.goto("/");
    await expect(visitor.getByText(text)).toHaveCount(0);

    // The owner previews the draft on the real page.
    await page.goto("/api/preview?path=/");
    await expect(page.getByText(text)).toBeVisible();
    await page.goto("/api/preview?exit=1&next=/admin/content?group=home");

    // Publish, and the public page updates.
    await page
      .getByRole("region", { name: "Small label above the headline" })
      .getByRole("button", { name: "Publish", exact: true })
      .click();
    await expect(
      page.getByRole("region", { name: "Small label above the headline" }).getByText("Live", { exact: true }),
    ).toBeVisible();
    await visitor.reload();
    await expect(visitor.getByText(text)).toBeVisible();
    await visitor.close();

    // Put the launch copy back through the UI, so the publish also expires the cache.
    const restore = page.getByRole("region", { name: "Small label above the headline" });
    await restore.getByRole("textbox").fill(String(original!.published_value));
    await restore.getByRole("button", { name: "Save draft" }).click();
    await restore.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(restore.getByText("Live", { exact: true })).toBeVisible();
  } finally {
    // Fallback if the test failed midway (the cache then expires within the hour).
    // Restore the seeded copy; the next publish revalidates the cache anyway.
    await admin
      .from("content_blocks")
      .update({ draft_value: original!.draft_value, published_value: original!.published_value })
      .eq("key", key);
  }
});

test("changing a price asks for step-up and stores a new Stripe price id", async ({ page }) => {
  test.slow();
  const slug = `e2e-price-${randomUUID().slice(0, 8)}`;
  // Service role: fixture only (bypasses the owner/step-up price guard by design).
  const { data: item } = await admin
    .from("menu_items")
    .insert({ name: "E2E Price Meal", slug, base_price_cents: 900 })
    .select("id")
    .single();
  const { data: milk } = await admin.from("allergens").select("id").eq("slug", "milk").single();
  await admin
    .from("menu_item_allergens")
    .insert({ menu_item_id: item!.id, allergen_id: milk!.id, presence: "contains" });

  const secret = await signInStaff(page, ["owner"]);
  await page.goto(`/admin/menu/${item!.id}`);
  await page.waitForTimeout(6_000); // the e2e server's step-up window is 5 s
  await page.getByLabel("Family price").fill("10.50");
  await page.getByRole("button", { name: "Save changes" }).click();

  const dialog = page.getByRole("dialog", { name: "Confirm it's you" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("6-digit code").fill(await freshTotp(secret));
  await dialog.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(dialog).toBeHidden();

  await expect
    .poll(
      async () =>
        (await admin.from("menu_items").select("base_price_cents, stripe_price_id").eq("id", item!.id).single()).data,
    )
    .toMatchObject({ base_price_cents: 1050, stripe_price_id: expect.stringMatching(/^price_/) });
  const { data: history } = await admin
    .from("menu_item_price_history")
    .select("base_price_cents, active_to")
    .eq("menu_item_id", item!.id)
    .order("active_from");
  expect(history!.map((h) => h.base_price_cents)).toEqual([900, 1050]);
  expect(history![0]!.active_to).not.toBeNull();
});

test("kitchen staff can't see or open Plans and Settings", async ({ page }) => {
  test.slow();
  await signInStaff(page, ["kitchen"]);
  const nav = page.getByRole("navigation", { name: "Admin" });
  await expect(nav.getByRole("link", { name: "Cook list" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Allergy board" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Plans" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Settings" })).toHaveCount(0);
  expect((await page.goto("/admin/plans"))?.status()).toBe(403);
  expect((await page.goto("/admin/settings"))?.status()).toBe(403);
  await expect(page.getByRole("heading", { name: "Not available for your role" })).toBeVisible();
});

test("image upload rejects a renamed .exe", async ({ page }) => {
  test.slow();
  const { data: item } = await admin
    .from("menu_items")
    .select("id")
    .eq("slug", "butternut-squash-carrot-mac-and-cheese")
    .single();
  const countImages = async () =>
    (await admin.from("menu_item_images").select("id", { count: "exact", head: true }).eq("menu_item_id", item!.id))
      .count;
  const before = await countImages();
  await signInStaff(page, ["owner"]);
  await page.goto(`/admin/menu/${item!.id}`);
  await page.getByLabel("Describe the photo (alt text)").fill("Not really a photo");
  // "MZ" header: a Windows executable wearing a .jpg name and an image MIME type.
  await page.getByLabel("Choose photos").setInputFiles({
    name: "lunch.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.concat([Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]), Buffer.alloc(2048)]),
  });
  await expect(page.getByText("Only JPEG, PNG, WebP or AVIF images can be uploaded.")).toBeVisible();
  expect(await countImages()).toBe(before);
});

test("a large logo (over the old 1 MB limit) uploads: the browser shrinks it first", async ({ page }) => {
  test.slow();
  // ~6.7 MB PNG of random noise (barely compressible), like a big phone photo.
  const sharp = (await import("sharp")).default;
  const size = 1500;
  const noise = Buffer.alloc(size * size * 3);
  for (let i = 0; i < noise.length; i++) noise[i] = (i * 2654435761) >>> 24;
  const png = await sharp(noise, { raw: { width: size, height: size, channels: 3 } })
    .png({ compressionLevel: 0 })
    .toBuffer();
  expect(png.length).toBeGreaterThan(4 * 1024 * 1024);

  await signInStaff(page, ["owner"]);
  await page.goto("/admin/settings");
  await page.getByLabel("Choose a logo").setInputFiles({ name: "big-logo.png", mimeType: "image/png", buffer: png });
  await expect(page.getByText(/logo (uploaded|saved)/i).first()).toBeVisible({ timeout: 30_000 });
});

test("a real-size phone photo uploads as a meal photo, the right way up", async ({ page }) => {
  test.slow();
  // A 12-megapixel camera JPEG (4032 × 3024, ~6 MB of detail) taken with the
  // phone held upright: the pixels are landscape and EXIF orientation 6 says
  // "rotate 90°", which is how iPhones save portrait photos.
  const sharp = (await import("sharp")).default;
  const [w, h] = [4032, 3024];
  const noise = Buffer.alloc(w * h * 3);
  for (let i = 0; i < noise.length; i++) noise[i] = (i * 2654435761) >>> 24;
  const photo = await sharp(noise, { raw: { width: w, height: h, channels: 3 } })
    .jpeg({ quality: 92 })
    .withMetadata({ orientation: 6 })
    .toBuffer();
  expect(photo.length).toBeGreaterThan(4 * 1024 * 1024);

  // A meal still showing the built-in cartoon placeholder, as the sample meals do.
  // Service role: fixture only.
  const { data: item } = await admin
    .from("menu_items")
    .insert({ name: "E2E Photo Meal", slug: `e2e-photo-${randomUUID().slice(0, 8)}`, base_price_cents: 900 })
    .select("id")
    .single();
  await admin
    .from("menu_item_images")
    .insert({ menu_item_id: item!.id, storage_path: "placeholder:mac", alt_text: "Cartoon", is_primary: true });
  const startedAt = new Date().toISOString();
  await signInStaff(page, ["owner"]);
  await page.goto(`/admin/menu/${item!.id}`);
  await page.getByLabel("Describe the photo (alt text)").fill("Mac and cheese in a blue bowl");
  await page.getByLabel("Choose photos").setInputFiles({ name: "IMG_4821.JPG", mimeType: "image/jpeg", buffer: photo });
  await expect(page.getByText(/photo (uploaded|added)/i).first()).toBeVisible({ timeout: 30_000 });

  const { data: img } = await admin
    .from("menu_item_images")
    .select("storage_path, is_primary")
    .eq("menu_item_id", item!.id)
    .gte("created_at", startedAt)
    .single();
  expect(img!.is_primary).toBe(true); // families see her photo, not the cartoon
  // Service role: fixture read of the stored file to check what families will see.
  const { data: blob } = await admin.storage.from("menu-images").download(img!.storage_path);
  const meta = await sharp(Buffer.from(await blob!.arrayBuffer())).metadata();
  expect(meta.format).toBe("webp");
  expect(meta.height).toBeGreaterThan(meta.width!); // upright (portrait), not sideways
  expect(Math.max(meta.width!, meta.height!)).toBeLessThanOrEqual(2000);
  expect(meta.exif).toBeUndefined(); // no location or camera data
});

test("an iPhone HEIC photo this browser can't open gets a clear message", async ({ page }) => {
  test.slow();
  const { data: item } = await admin
    .from("menu_items")
    .select("id")
    .eq("slug", "butternut-squash-carrot-mac-and-cheese")
    .single();
  await signInStaff(page, ["owner"]);
  await page.goto(`/admin/menu/${item!.id}`);
  await page.getByLabel("Describe the photo (alt text)").fill("Mac and cheese");
  // An HEIC header (Chromium can't decode HEIC; Safari can and converts it).
  const heic = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypheic"), Buffer.alloc(4096)]);
  await page.getByLabel("Choose photos").setInputFiles({ name: "IMG_4822.HEIC", mimeType: "image/heic", buffer: heic });
  await expect(page.getByText(/iPhone HEIC format/)).toBeVisible();
  await expect(page.getByText(/File → Export → JPEG/)).toBeVisible();
});

test("owner creates an invite link for a new staff member, who opens it and is asked to set up two-factor", async ({
  page,
  browser,
}) => {
  test.slow();
  const secret = await signInStaff(page, ["owner"]);
  await page.goto("/admin/staff");
  await page.waitForTimeout(6_000); // the e2e server's step-up window is 5 s

  const email = uniqueEmail("invite-link");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Role").selectOption("kitchen");
  await page.getByRole("button", { name: "Create invite link" }).click();
  const dialog = page.getByRole("dialog", { name: "Confirm it's you" });
  await dialog.getByLabel("6-digit code").fill(await freshTotp(secret));
  await dialog.getByRole("button", { name: "Verify", exact: true }).click();

  const panel = page.getByTestId("invite-link");
  await expect(panel.getByRole("heading", { name: `Invite link for ${email}` })).toBeVisible();
  const link = await panel.getByLabel("Invite link").inputValue();
  expect(link).toMatch(/\/auth\/confirm\?token_hash=.+&type=invite&next=%2Fadmin$/);

  // The new person is listed with the kitchen role, and hasn't signed in yet.
  const row = page.getByRole("listitem").filter({ hasText: email });
  await expect(row.getByRole("button", { name: "Copy invite link" })).toBeVisible();
  await expect(row.getByRole("button", { name: "kitchen" })).toHaveAttribute("aria-pressed", "true");

  // They open it in their own browser: signed in, then sent to set up two-factor.
  const theirs = await browser.newContext();
  const theirPage = await theirs.newPage();
  await theirPage.goto(link);
  await expect(theirPage.getByRole("heading", { name: /two-factor/i })).toBeVisible();
  // The link works once.
  const again = await browser.newContext();
  const againPage = await again.newPage();
  await againPage.goto(link);
  await expect(againPage).toHaveURL(/\/sign-in\?error=link/);
  await theirs.close();
  await again.close();

  // Now they've signed in, so no more invite links for them.
  await page.reload();
  await expect(
    page.getByRole("listitem").filter({ hasText: email }).getByRole("button", { name: "Copy invite link" }),
  ).toHaveCount(0);
});
