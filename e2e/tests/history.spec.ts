import { expect, test } from "@playwright/test";
import { signInAs } from "../support/sign-in.js";

// TC-E2E-019 on its own ledger (port 4189, e2e/support/launch.ts): DS-CORE with January approved by the spouse.
// The journey makes the change of TC-E2E-006 on C02 (Alpha Market, 2026-01-05, 420.50, Food > Groceries): an
// override to Food > Eating out with the reason "this was a restaurant bill", then restores the earlier
// category. Expected texts come from the case and docs/ux/screens/global-patterns.md section 7.
test.skip(
  process.env["E2E_BASE_URL"] !== undefined,
  "the history ledger exists only in the suite's own stack",
);
test.use({
  baseURL: "http://localhost:4189",
  extraHTTPHeaders: { "x-forwarded-for": "10.1.0.10" },
});

const JANUARY = "/transactions?lng=en&mode=month&from=2026-01-01&to=2026-01-31";
const REASON = "this was a restaurant bill";
// The history shows the day of each change (UTC), formatted for the page's language.
const today = () =>
  new Intl.DateTimeFormat("en", {
    timeZone: "UTC",
    calendar: "gregory",
    dateStyle: "medium",
  }).format(new Date());

test("TC-E2E-019 FR-HIS-01#1 FR-HIS-02#1 NFR-AUD-01#1 history and restore of a transaction", async ({
  page,
}) => {
  await signInAs(page, "owner");
  await expect(page.getByTestId("overview-title")).toBeVisible();
  await page.goto(JANUARY);
  const c02 = page
    .getByTestId("table-row")
    .filter({ hasText: "Alpha Market" })
    .filter({ hasText: "420.50" });
  await expect(c02).toHaveCount(1);
  await c02.click();
  const drawer = page.getByTestId("tx-drawer");
  const entries = drawer.getByTestId("tx-history-entry");

  // Before: one entry, the spouse's approval, with who and when; the row says it is approved.
  await expect(drawer.getByTestId("tx-approved")).toBeVisible();
  await expect(entries).toHaveCount(1);
  await expect(entries.first()).toContainText("Approved");
  await expect(entries.first()).toContainText(`${today()} by spouse@example.test`);
  // The approval is told by its title alone, never as a raw field name or state value.
  await expect(entries.first()).not.toContainText("approval_state");
  await expect(entries.first()).not.toContainText("unapproved");

  // The override with its reason.
  await drawer.getByTestId("tx-category").click();
  await page.getByRole("option", { name: "Food > Eating out" }).click();
  await drawer.getByLabel("Reason (optional)").fill(REASON);
  await drawer.getByRole("button", { name: "Save", exact: true }).click();
  await expect(drawer.getByRole("status")).toHaveText("Saved");

  // Newest first: the override, by the owner today, previous -> new and the reason; the approval stays below.
  await expect(entries).toHaveCount(2);
  const override = entries.first();
  await expect(override).toContainText("Category changed");
  await expect(override).toContainText(`${today()} by Owner Display`);
  await expect(override).toContainText("Category: Food > Groceries → Food > Eating out");
  await expect(override).toContainText(`Reason: ${REASON}`);
  await expect(entries.nth(1)).toContainText("Approved");
  await expect(c02).toContainText("Eating out");

  // Restore the earlier category: a new "restore" entry on top, the form and the ledger back to Groceries.
  await override.getByTestId("tx-history-restore").click();
  await expect(entries).toHaveCount(3);
  const restored = entries.first();
  await expect(restored).toContainText("Previous value restored");
  await expect(restored).toContainText(`${today()} by Owner Display`);
  await expect(restored).toContainText("Category: Food > Eating out → Food > Groceries");
  await expect(entries.nth(1)).toContainText(`Reason: ${REASON}`);
  await expect(drawer.getByTestId("tx-category")).toHaveValue("Food > Groceries");
  await expect(c02).toContainText("Groceries");
  await expect(c02).not.toContainText("Eating out");

  // The history is stored, not kept by the screen: after a reload the three entries are still there.
  await page.reload();
  await c02.click();
  await expect(entries).toHaveCount(3);
  await expect(entries.first()).toContainText("Previous value restored");
  await expect(entries.last()).toContainText("Approved");
});
