import { expect, test } from "@playwright/test";
import { signInAs } from "../support/sign-in.js";

// TC-E2E-008 on its own copy of DS-CORE (port 4188, e2e/support/launch.ts), so the approval does not change the
// ledger the other specs read. March 2026 holds C22..C30 by original date, all unapproved; C28 and C29 are
// unclassified, and C27 (original 31 March, effective 1 April) still counts in March because a period is approved
// by original date. Expected figures come from docs/qa/fixtures/ds-core-ledger.csv, never from the code.
test.skip(
  process.env["E2E_BASE_URL"] !== undefined,
  "the approval ledger exists only in the suite's own stack",
);
test.use({ baseURL: "http://localhost:4188", extraHTTPHeaders: { "x-forwarded-for": "10.1.0.9" } });

const MARCH = "/transactions?lng=en&mode=month&from=2026-03-01&to=2026-03-31";

test("TC-E2E-008 FR-APR-01#2 FR-APR-02#1 FR-APR-02#3 FR-APR-06#1 FR-MGT-06#1 approve a month; an approved row says so", async ({
  page,
}) => {
  await signInAs(page, "owner");
  await expect(page.getByTestId("overview-title")).toBeVisible();
  await page.goto(MARCH);
  const rows = page.getByTestId("table-row");
  await expect(rows).toHaveCount(9);
  await expect(rows.filter({ hasText: "○ Pending" })).toHaveCount(9);

  // The dialog: 7 to approve, the 2 unclassified rows listed as skipped, by original date.
  await page.getByTestId("approve-period").click();
  await expect(page.getByRole("dialog", { name: /^Approve transactions/ })).toBeVisible();
  await expect(page.getByTestId("approval-basis")).toHaveText("By original date");
  await expect(page.getByTestId("approval-will")).toHaveText("7 will be approved");
  await expect(page.getByTestId("approval-skipped")).toHaveText("2 will be skipped (unclassified)");
  const skipped = page.getByTestId("approval-skipped-row");
  await expect(skipped).toHaveCount(2);
  for (const description of ["Mystery Kiosk Kappa", "bit transfer Lambda"]) {
    await expect(skipped.filter({ hasText: description })).toHaveCount(1);
  }
  await page.getByTestId("approval-confirm").click();
  await expect(page.getByTestId("approval-dialog")).toHaveCount(0);
  await expect(page.getByTestId("approval-result-text")).toHaveText(
    "7 transactions approved. 2 skipped (unclassified).",
  );

  // The state is text in the list; the filter by approval keeps the 7.
  await expect(rows.filter({ hasText: "✓ Approved" })).toHaveCount(7);
  await expect(rows.filter({ hasText: "○ Pending" })).toHaveCount(2);
  await page.getByTestId("funnel-approved").click();
  await page.getByTestId("filter-approved").getByText("✓ Approved", { exact: true }).click();
  await page.getByTestId("apply-approved").click();
  await expect(rows).toHaveCount(7);
  await expect(rows.filter({ hasText: "Mystery Kiosk Kappa" })).toHaveCount(0);

  // Editing an approved row: the edit screen says it is approved, and it stays approved after the save.
  await rows.filter({ hasText: "Alpha Market" }).click();
  const drawer = page.getByTestId("tx-drawer");
  await expect(drawer.getByTestId("tx-approved")).toHaveText(
    "This transaction is approved. The change is recorded and it stays approved.",
  );
  await drawer.getByLabel("Notes", { exact: true }).fill("checked against the receipt");
  await drawer.getByRole("button", { name: "Save note" }).click();
  await expect(drawer.getByRole("status")).toHaveText("Saved");
  await expect(drawer.getByTestId("tx-approved")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(rows.filter({ hasText: "Alpha Market" })).toContainText("✓ Approved");
});
