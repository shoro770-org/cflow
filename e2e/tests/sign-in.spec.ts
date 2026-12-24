import { expect, test, type Page } from "@playwright/test";
import { signInAs } from "../support/sign-in.js";

// January 2026 of DS-CORE, the owner's ledger: net 8,914.25 (TC-E2E-002, docs/qa/fixtures/README.md).
const JANUARY = "/?mode=month&from=2026-01-01&to=2026-01-31";

/** The screens the menu offers. The count of open work beside the queue is data, not a screen. */
const screensOf = (page: Page): Promise<(string | null)[]> =>
  page
    .locator('[data-testid^="nav-"]:not([data-testid="nav-queue-count"])')
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-testid")).sort());

test("TC-E2E-001 NFR-AUTH-01#1 NFR-PRIV-01#1 NFR-EXT-01#3 sign in, refuse a stranger, sign out", async ({
  page,
}, testInfo) => {
  // Three sign-ins count against the sign-in throttling of one client address, so a retry needs its own address.
  await page.context().setExtraHTTPHeaders({
    "x-forwarded-for": `10.1.${testInfo.retry + 1}.${testInfo.project.name === "mobile" ? 2 : 1}`,
  });
  // The owner signs in and reaches the signed-in screen.
  await signInAs(page, "owner");
  await expect(page.getByTestId("overview-title")).toBeVisible();
  await expect(page.getByTestId("user-name")).toHaveText("Owner Display");
  await page.goto(JANUARY);
  await expect(page.getByTestId("tile-net-value")).toHaveText("8,914.25");
  const screens = await screensOf(page);
  expect(screens).toContain("nav-charity");

  // Sign out; pressing back shows no data and no session. This browser asks the server for the page again; a page
  // that comes back whole from the browser's memory is the component test (apps/web/test/session.test.tsx).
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

  // The spouse has the same screens as the owner and a data set of their own (D-136): it is empty, so nothing of
  // the owner's ledger shows, neither a figure nor the count of open work.
  await signInAs(page, "spouse");
  await expect(page.getByTestId("overview-title")).toBeVisible();
  await expect(page.getByTestId("user-name")).toHaveText("Spouse Display");
  await page.goto(JANUARY);
  await expect(page.getByTestId("dashboard-empty")).toBeVisible();
  await expect(page.getByTestId("tile-net-value")).toHaveText("0.00");
  // Charity tracking is a choice (D-139): a new user is asked and has no charity screen until they want it.
  await expect(page.getByTestId("charity-question")).toBeVisible();
  expect(await screensOf(page)).toEqual(screens.filter((screen) => screen !== "nav-charity"));
  await page.goto("/transactions");
  await expect(page.getByTestId("table-empty")).toBeVisible();
  await expect(page.getByTestId("table-row")).toHaveCount(0);
  await expect(page.getByTestId("nav-queue-count")).toHaveCount(0);
  // Only the operator (the first user) manages users: the spouse sees themselves and nothing to invite with.
  await page.goto("/settings/users");
  await expect(page.getByTestId("user-row")).toHaveCount(1);
  await expect(page.getByTestId("user-row")).toContainText("Spouse Display");
  await expect(page.getByTestId("user-add")).toHaveCount(0);

  // The operator invites someone on the page, who then signs in to an empty data set. A person of its own per run,
  // because the runs share one stack.
  const id = `friend-${testInfo.project.name}-${testInfo.retry}`;
  const friend = { sub: `sub-${id}`, email: `${id}@example.test`, name: "Friend Display" };
  await page.getByTestId("sign-out").click();
  await page.context().setExtraHTTPHeaders({
    "x-forwarded-for": `10.2.${testInfo.retry + 1}.${testInfo.project.name === "mobile" ? 2 : 1}`,
  });
  await signInAs(page, "owner");
  await expect(page.getByTestId("overview-title")).toBeVisible();
  await page.goto("/settings/users");
  await page.getByTestId("user-email").fill(friend.email);
  await page.getByTestId("user-add").click();
  const row = page.getByTestId("user-row").filter({ hasText: friend.email });
  await expect(row.getByTestId("user-sign-in")).toBeVisible();
  await row.getByTestId("user-remove").click();
  await expect(page.getByTestId("confirm-dialog")).toContainText(friend.email);
  await page.getByTestId("confirm-cancel").click();
  await page.getByTestId("sign-out").click();
  await signInAs(page, friend);
  await expect(page.getByTestId("user-name")).toHaveText("Friend Display");
  await page.goto(JANUARY);
  await expect(page.getByTestId("dashboard-empty")).toBeVisible();
});
