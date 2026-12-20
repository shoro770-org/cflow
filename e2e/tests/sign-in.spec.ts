import { expect, test, type Page } from "@playwright/test";
import { signInAs } from "../support/sign-in.js";

// The overview loads its figures after the title shows; compare control lists only once that load has finished.
async function settled(page: Page): Promise<void> {
  await expect(
    page.locator('[data-testid="tile-net"], [data-testid="dashboard-empty"]'),
  ).not.toHaveCount(0);
}

test("TC-E2E-001 NFR-AUTH-01#1 NFR-PRIV-01#1 NFR-EXT-01#3 sign in, refuse a stranger, sign out", async ({
  page,
}) => {
  // The owner signs in and reaches the signed-in screen.
  await signInAs(page, "owner");
  await expect(page.getByTestId("overview-title")).toBeVisible();
  await expect(page.getByTestId("user-name")).toHaveText("Owner Display");
  await settled(page);
  const controls = await page
    .locator("[data-testid]")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-testid")).sort());

  // Sign out; pressing back shows no data and no session.
  await page.getByTestId("sign-out").click();
  await expect(page).toHaveURL(/\/login/);
  await page.goBack();
  await expect(page.getByTestId("overview-title")).toHaveCount(0);
  await expect(page.getByTestId("sign-in")).toBeVisible();
  expect((await page.request.get("/api/session")).status()).toBe(401);

  // A stranger sees the "not authorized" message and no data.
  await signInAs(page, "stranger");
  await expect(page).toHaveURL(/error=not_allowed/);
  await expect(page.getByTestId("login-error")).toBeVisible();
  await expect(page.getByTestId("overview-title")).toHaveCount(0);
  expect((await page.request.get("/api/session")).status()).toBe(401);

  // The spouse sees the same screens and controls as the owner: no control is hidden by a permission in V1.
  await signInAs(page, "spouse");
  await expect(page.getByTestId("overview-title")).toBeVisible();
  await expect(page.getByTestId("user-name")).toHaveText("Spouse Display");
  await settled(page);
  const spouseControls = await page
    .locator("[data-testid]")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-testid")).sort());
  expect(spouseControls).toEqual(controls);
});
