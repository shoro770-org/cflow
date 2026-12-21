import { expect, test, type Locator, type Page } from "@playwright/test";
import { signInAs } from "../support/sign-in.js";

// TC-E2E-007 on its own ledger (port 4191, e2e/support/launch.ts): DS-APR with P1 and P2 approved, under the
// reference rule set ds-rules.csv (expense "bit" #1 and "paybox" #2 are the seeded system rules, "market" #13
// targets Food/Groceries). Expected figures come from the case (docs/qa/test-cases/journeys.md) and
// docs/qa/fixtures/README.md, never from the code under test: retargeting "market" to Home/Maintenance and
// re-applying to the six rows changes P3 only; P5 (the payment-app rule) and P6 (fuel) stay; P1 is skipped as
// approved, P2 (manual and approved, counted once as manual) and P4 as manual.
test.skip(
  process.env["E2E_BASE_URL"] !== undefined,
  "the rules ledger exists only in the suite's own stack",
);
test.use({
  baseURL: "http://localhost:4191",
  extraHTTPHeaders: { "x-forwarded-for": "10.1.0.11" },
});

const ruleRow = (page: Page, keyword: string): Locator =>
  page.locator(`[data-testid="rule-row"][data-rule-keyword="${keyword}"]`);

// A closed row menu stays mounted while its exit transition runs, so opening the next one at once would show two
// copies of each item. Wait until the previous menu is gone before opening another.
const menuClosed = async (page: Page): Promise<void> => {
  await expect(page.getByTestId("rule-menu-move")).toHaveCount(0);
};

test("TC-E2E-007 FR-RUL-03#1 FR-RUL-03#2 FR-RUL-10#1 FR-XC-01#6 FR-MGT-05 create and reorder a rule; re-apply with preview", async ({
  page,
}) => {
  await signInAs(page, "owner");
  await expect(page.getByTestId("overview-title")).toBeVisible();
  await page.goto("/?lng=en");
  await page.getByTestId("nav-rules").click();
  await expect(page.getByTestId("rules-title")).toHaveText("Classification rules");
  const rows = page.getByTestId("rule-row");
  await expect(rows).toHaveCount(14);
  const market = ruleRow(page, "market");
  await expect(market.getByTestId("rule-position")).toHaveText("13");

  // A sort by keyword is a view only: the notice shows and no way to move a rule is offered.
  await page.getByTestId("rules-sort-keyword").click();
  await expect(page.getByTestId("rules-view-only")).toContainText(
    "Temporary sort. The real order is the # column.",
  );
  await expect(rows.nth(1)).toHaveAttribute("data-rule-keyword", "card bill");
  await expect(market.getByTestId("rule-handle")).toHaveAttribute("draggable", "false");
  await market.getByTestId("rule-menu").click();
  await expect(page.getByTestId("rule-menu-move")).toBeDisabled();
  await expect(page.getByTestId("rule-menu-up")).toBeDisabled();
  await page.keyboard.press("Escape");
  await menuClosed(page);

  // Clearing the sort brings the real order back and the moves with it.
  await page.getByTestId("rules-back").click();
  await expect(page.getByTestId("rules-view-only")).toHaveCount(0);
  await expect(rows.nth(1)).toHaveAttribute("data-rule-keyword", "paybox");
  await expect(market.getByTestId("rule-handle")).toHaveAttribute("draggable", "true");

  // Moving the system rule "bit" below "paybox" asks for confirmation and restates its purpose.
  const bit = ruleRow(page, "bit");
  await expect(bit.getByTestId("rule-tag-system")).toHaveText("System rule");
  await bit.getByTestId("rule-menu").click();
  await page.getByTestId("rule-menu-move").click();
  await page.getByTestId("rule-move-position").fill("2");
  await page.getByTestId("rule-move-apply").click();
  await expect(page.getByTestId("confirm-effect")).toHaveText(
    'Moving "bit" from #1 to #2 changes the place of a system rule. The payment-app rules sit first on purpose, so payment-app transactions stay unclassified and are classified by hand. They match whole words only.',
  );
  await page.getByTestId("confirm-apply").click();
  await expect(page.getByTestId("rules-notice-text")).toHaveText(
    "The order was saved. Existing transactions change only when you apply the rules.",
  );
  await expect(bit.getByTestId("rule-position")).toHaveText("2");
  await expect(ruleRow(page, "paybox").getByTestId("rule-position")).toHaveText("1");

  // Retarget "market" to Home/Maintenance; saving changes no transaction yet.
  await menuClosed(page);
  await market.getByTestId("rule-menu").click();
  await page.getByTestId("rule-menu-edit").click();
  const drawer = page.getByRole("dialog", { name: "Edit rule" });
  const category = drawer.getByRole("textbox", { name: "Category" });
  await category.click();
  await category.fill("Maintenance");
  await page.getByRole("option", { name: "Home › Maintenance", exact: true }).click();
  await drawer.getByTestId("rule-save").click();
  await expect(page.getByTestId("rules-notice-text")).toHaveText(
    "The rule was saved. Apply it to existing transactions?",
  );
  await expect(market.getByTestId("rule-category-cell")).toHaveText("Home › Maintenance");

  // Re-apply to all six rows: the preview lists P3 only and the result equals it.
  await page.getByTestId("rules-notice-apply").click();
  const reapply = page.getByRole("dialog", { name: "Apply the rules to transactions" });
  await reapply.getByLabel("All transactions").check();
  await reapply.getByTestId("reapply-preview").click();
  await expect(reapply.getByTestId("reapply-counts")).toHaveText(
    "Will change 1 · unchanged 2 · skipped: manual 2, approved 1",
  );
  const changes = reapply.getByTestId("reapply-row");
  await expect(changes).toHaveCount(1);
  await expect(changes.first()).toContainText("Alpha Market");
  await expect(changes.first()).toContainText("120.00");
  await expect(changes.first()).toContainText("Food › Groceries");
  await expect(changes.first()).toContainText("Home › Maintenance");
  await reapply.getByTestId("reapply-confirm").click();
  await expect(reapply.getByTestId("reapply-result")).toHaveText(
    "Changed 1 · unchanged 2 · skipped 3 (manual 2, approved 1)",
  );
});
