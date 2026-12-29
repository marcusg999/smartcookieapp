// Captures the app screenshots used by the how-to guides, from the LOCAL
// demo data (supabase/seed.sql), into docs/guides/screens.
//   pnpm build && pnpm start --port 3100   (in another terminal)
//   GUIDE_BASE_URL=http://localhost:3100 pnpm guides:screens && pnpm guides:build
// Never point this at staging or production: it signs in with the published
// demo passwords and adds meals to the demo family's cart.
import { createHmac } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";

const __dirname = dirname(fileURLToPath(import.meta.url));

const BASE = process.env.GUIDE_BASE_URL ?? "http://localhost:3100";
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE))
  throw new Error("capture only runs against a local server");
const OUT = join(__dirname, "../../docs/guides/screens");
const PASSWORD = "SmartCookie-local-2026!"; // seed.sql demo password (local only)
const TOTP_SECRET = "JBSWY3DPEHPK3PXP"; // seed.sql demo owner factor (local only)

function totp(secret) {
  const a = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of secret) bits += a.indexOf(c).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const ctr = Buffer.alloc(8);
  ctr.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = createHmac("sha1", key).update(ctr).digest();
  const o = h[h.length - 1] & 0xf;
  return ((h.readUInt32BE(o) & 0x7fffffff) % 1e6).toString().padStart(6, "0");
}

async function signIn(page, email) {
  await page.goto(`${BASE}/sign-in`);
  await page.getByRole("button", { name: "Use a password instead" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForLoadState("networkidle");
}

async function shot(page, name, path) {
  if (path) {
    await page.goto(BASE + path);
    await page.waitForLoadState("networkidle");
  }
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(OUT, `${name}.jpg`), type: "jpeg", quality: 82 });
  console.log("captured", name);
}

(async () => {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(
    process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {},
  );

  // Families: phone size.
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const p = await phone.newPage();
  for (const [n, path] of [
    ["f-home", "/"],
    ["f-menu", "/menu"],
    ["f-plans", "/plans"],
    ["f-signup", "/sign-up"],
  ])
    await shot(p, n, path);
  await signIn(p, "parent@smartcookie.test");
  for (const [n, path] of [
    ["f-account", "/account"],
    ["f-children", "/children"],
    ["f-order", "/order"],
    ["f-orders", "/orders"],
    ["f-subscription", "/subscription"],
    ["f-favorites", "/favorites"],
    ["f-welcome", "/welcome"],
    ["f-notifications", "/account/notifications"],
  ])
    await shot(p, n, path);
  await p.goto(`${BASE}/order`);
  await p.waitForLoadState("networkidle");
  // Leo is allergic to milk, so meals with milk are blocked for him.
  await p.getByRole("tab", { name: /Leo/ }).click();
  await p.getByText("Unavailable for Leo").first().scrollIntoViewIfNeeded();
  await p.evaluate(() => window.scrollBy(0, 150));
  await shot(p, "f-blocked");
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.getByRole("tab", { name: /Maya/ }).click();
  const add = p.getByRole("button", { name: "Add for Maya" });
  await add.first().scrollIntoViewIfNeeded();
  await p.evaluate(() => window.scrollBy(0, 200));
  await shot(p, "f-meal");
  // Three different meals, so the order is over the zone's delivery minimum.
  for (let i = 0; i < 3; i++) {
    await add.nth(i).click();
    await p.waitForTimeout(800);
  }
  await shot(p, "f-cartbar");
  await p.goto(`${BASE}/checkout`);
  await p.waitForLoadState("networkidle");
  await shot(p, "f-review");
  for (let i = 1; i <= 2; i++) {
    await p
      .getByRole("button", { name: /^Continue$/ })
      .first()
      .click();
    await p.waitForTimeout(1200);
    await shot(p, `f-step${i}`);
  }

  // The "install the app" card, as an iPhone shows it (Share → Add to Home Screen).
  const iphone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  });
  const ip = await iphone.newPage();
  await signIn(ip, "parent@smartcookie.test");
  await shot(ip, "f-install", "/orders");

  // Owner: laptop size, after the authenticator step.
  const laptop = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  const a = await laptop.newPage();
  await signIn(a, "owner@smartcookie.test");
  await shot(a, "a-mfa");
  await a.getByLabel("6-digit code").fill(totp(TOTP_SECRET));
  await a
    .getByRole("button", { name: /verify/i })
    .first()
    .click();
  await a.waitForURL(/\/admin(?!\/mfa)/, { timeout: 15000 });
  for (const [n, path] of [
    ["a-week", "/admin"],
    ["a-cook", "/admin/kitchen"],
    ["a-allergies", "/admin/kitchen/allergies"],
    ["a-dietary", "/admin/kitchen/dietary"],
    ["a-labels", "/admin/kitchen/labels"],
    ["a-packing", "/admin/kitchen/packing"],
    ["a-payments", "/admin/kitchen/payments"],
    ["a-menu", "/admin/menu"],
    ["a-weeks", "/admin/menu/weeks"],
    ["a-plans", "/admin/plans"],
    ["a-orders", "/admin/orders"],
    ["a-customers", "/admin/customers"],
    ["a-schools", "/admin/schools"],
    ["a-content", "/admin/content"],
    ["a-pages", "/admin/content/pages"],
    ["a-emails", "/admin/content/emails"],
    ["a-zones", "/admin/zones"],
    ["a-discounts", "/admin/discounts"],
    ["a-staff", "/admin/staff"],
    ["a-settings", "/admin/settings"],
    ["a-pilot", "/admin/pilot"],
    ["a-audit", "/admin/audit"],
    ["a-manifest", "/admin/kitchen/manifest"],
  ])
    await shot(a, n, path);
  // One meal's editor, scrolled to its photos and ingredients.
  await a.goto(`${BASE}/admin/menu`);
  await a.waitForLoadState("networkidle");
  await a
    .getByRole("link", { name: /mac (&|and) cheese/i })
    .first()
    .click();
  await a.waitForLoadState("networkidle");
  await a.getByRole("heading", { name: "Photos" }).scrollIntoViewIfNeeded();
  await a.evaluate(() => window.scrollBy(0, 300));
  await shot(a, "a-item");
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
