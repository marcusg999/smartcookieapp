import { expect, signInWithPassword, test } from "./support/fixtures";
import { createUser, uniqueEmail } from "./support/supabase";

// Passkeys (WebAuthn) end to end, with Chromium's virtual authenticator
// standing in for Face ID / Touch ID / a device PIN. The relying party is
// localhost (supabase/config.toml), so this runs against the local stack.
test.skip(
  ({ browserName, isMobile }) => browserName !== "chromium" || isMobile,
  "CDP virtual authenticator: desktop Chromium",
);

test("a parent adds a passkey, then signs in with it and no password @local-only", async ({ page, context }) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });

  const email = uniqueEmail("passkey");
  await createUser(email); // new accounts become parents automatically
  await signInWithPassword(page, email);
  await expect(page).not.toHaveURL(/sign-in/);

  // Register.
  await page.goto("/account/security");
  await page.getByRole("button", { name: "Add a passkey" }).click();
  await expect(page.getByText("Passkey added.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Remove passkey/ })).toHaveCount(1);
  const { credentials } = await cdp.send("WebAuthn.getCredentials", { authenticatorId });
  expect(credentials).toHaveLength(1);
  expect(credentials[0]!.isResidentCredential).toBe(true);

  // Sign out everywhere on this browser, then sign in with the passkey only.
  await context.clearCookies();
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Sign in with a passkey" }).click();
  await expect(page).toHaveURL(/\/(account|welcome)/);
  await page.goto("/account/security");
  await expect(page).toHaveURL(/\/account\/security/);

  // Removing the passkey means it no longer signs in.
  await page.getByRole("button", { name: /Remove passkey/ }).click();
  await expect(page.getByText("Passkey removed.")).toBeVisible();
  await context.clearCookies();
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Sign in with a passkey" }).click();
  await expect(page.getByText(/Passkey sign-in didn.t complete/)).toBeVisible();
  await expect(page).toHaveURL(/sign-in/);
});
