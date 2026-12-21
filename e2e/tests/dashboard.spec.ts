import { expect, test } from "@playwright/test";
import { signInAs } from "../support/sign-in.js";

// TC-E2E-010 on the synthetic DS-CORE ledger (loaded by e2e/support/launch.ts). Expected figures come from the
// case (docs/qa/test-cases/journeys.md) and TC-DASH-001 / TC-DASH-018, never from the code under test.
// The effective-basis steps (March and April, C27 with both dates) belong to M5 and are not in this run.
test("TC-E2E-010 FR-DASH-02 FR-DASH-03#1 FR-DASH-08#1 FR-XC-01#2 FR-XC-02#2 dashboard periods, filters and a month edge", async ({
  page,
}) => {
  const selectMode = (mode: string) =>
    page.locator(`[data-testid="period-mode"] label[for$="-${mode}"]`).click();
  await signInAs(page, "owner");
  await expect(page.getByTestId("overview-title")).toBeVisible();
  // English makes the on-screen wording checkable here; the Hebrew and RTL baselines are TC-E2E-015.
  await page.getByTestId("language-switch").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  // Choose the range 2026-01-15..2026-02-15 (both ends inclusive).
  await selectMode("range");
  await page.getByTestId("period-from").fill("2026-01-15");
  await page.getByTestId("period-to").fill("2026-02-15");
  await expect(page.getByTestId("tile-income-value")).toHaveText("11,000.00");
  await expect(page.getByTestId("tile-expenses-value")).toHaveText("1,630.65");
  await expect(page.getByTestId("tile-net-value")).toHaveText("9,369.35");
  // The basis is named in the page header and in every dated view.
  await expect(page.getByTestId("date-basis")).toHaveText("Date basis: original date");
  await expect(page.getByTestId("basis-summary")).toHaveText("Date basis: original date");
  await expect(page.getByTestId("basis-categories")).toHaveText("Date basis: original date");

  // A whole year, then Cal AND flag yes: expenses 500.00 (120.00 + 400.00 - 20.00), with a "filters active"
  // indicator on each view that shows a total.
  await selectMode("year");
  await page.getByTestId("filter-button").click();
  await page.getByTestId("filter-column").click();
  await page.getByRole("option", { name: "Provider" }).click();
  await page.getByLabel(/\(18\)$/).check();
  await page.getByTestId("apply-provider").click();
  await page.getByTestId("filter-button").click();
  await page.getByTestId("filter-column").click();
  await page.getByRole("option", { name: "Ma'aser flag" }).click();
  await page.getByText("Yes", { exact: true }).click();
  await page.getByTestId("apply-flag").click();
  await expect(page.getByTestId("tile-expenses-value")).toHaveText("500.00");
  await expect(page.getByTestId("tile-income-value")).toHaveText("0.00");
  await expect(page.getByTestId("filter-count")).toHaveText("2");
  await expect(page.getByTestId("filters-active-summary")).toBeVisible();
  await expect(page.getByTestId("filters-active-categories")).toBeVisible();
  await expect(page.getByTestId("category-totals")).toContainText("500.00");
  await page.getByTestId("tab-matrix").click();
  await expect(page.getByTestId("filters-active-matrix")).toBeVisible();
  await expect(page.getByTestId("basis-matrix")).toHaveText("Date basis: original date");
  await expect(page.getByTestId("matrix-expense")).toContainText("500.00");

  // Open the unclassified rows in the work queue (the link ignores the filters: 2 rows, 227.00) and come back:
  // the filters stay.
  await expect(page.getByTestId("tile-unclassified-value")).toContainText("227.00");
  await page.getByTestId("unclassified-link").click();
  await expect(page.getByTestId("queue-title")).toBeVisible();
  await expect(page.getByTestId("date-basis")).toHaveText("Date basis: original date");
  await expect(page.getByTestId("table-row")).toHaveCount(2);
  await page.goBack();
  await expect(page.getByTestId("filter-count")).toHaveText("2");
  await expect(page.getByTestId("tile-expenses-value")).toHaveText("500.00");

  // January with the card-bill transfer C08 listed: totals say in words that transfers are not included.
  await page.getByTestId("filters-clear").click();
  await selectMode("month");
  await page.getByTestId("period-month").fill("2026-01");
  await expect(page.getByTestId("tile-income-value")).toHaveText("11,000.00");
  await expect(page.getByTestId("tile-expenses-value")).toHaveText("2,085.75");
  await expect(page.getByTestId("transfers-note")).toContainText(
    "exclude internal transfers (1 rows)",
  );
  await page.getByTestId("transfers-link").click();
  await expect(page.getByTestId("table-row")).toHaveCount(1);
  await expect(page.getByTestId("table-row")).toContainText("Card bill Cal Jan");
  await expect(page.getByTestId("table-footer")).toContainText(
    "Internal transfers are not included",
  );
});
