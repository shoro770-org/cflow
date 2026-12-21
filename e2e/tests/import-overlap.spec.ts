import { expect, test } from "@playwright/test";
import { chooseCal, chooseFile, expectSummary, fixture } from "../support/import.js";
import { signInAs } from "../support/sign-in.js";

// TC-E2E-003 on its own ledger (port 4185, e2e/support/launch.ts): imp-ovl-1 is already imported into the Cal
// account "cal-ovl"; the journey imports imp-ovl-2, whose first 5 rows repeat the last 5 of ovl-1. Expected
// figures come from the case and docs/qa/fixtures/README.md section 6, never from the code under test.
test.skip(
  process.env["E2E_BASE_URL"] !== undefined,
  "the import ledgers exist only in the suite's own stack",
);
test.use({ baseURL: "http://localhost:4185", extraHTTPHeaders: { "x-forwarded-for": "10.1.0.6" } });

test("TC-E2E-003 FR-IMP-06#1 FR-IMP-06#5 FR-IMP-12#4 re-import an overlapping file", async ({
  page,
}) => {
  await signInAs(page, "owner");
  await expect(page.getByTestId("overview-title")).toBeVisible();
  await page.goto("/import?lng=en");
  await chooseFile(page, "ovl-2.csv", fixture("imp-ovl-2.csv"));
  await chooseCal(page, "cal-ovl");
  await page.getByTestId("import-continue").click();

  // 5 new, 5 duplicates, 0 unreadable; each duplicate names its line (file lines 2-6) and the existing ID.
  await expectSummary(page, { new: 5, duplicate: 5, unparseable: 0 });
  await page.getByRole("tab", { name: "Duplicates" }).click();
  const duplicates = page.getByTestId("import-duplicates").locator("tbody tr");
  await expect(duplicates).toHaveCount(5);
  const ids = new Set<string>();
  for (const [index, line] of ["2", "3", "4", "5", "6"].entries()) {
    const cells = duplicates.nth(index).locator("td");
    await expect(cells.nth(0)).toHaveText(line);
    const id = (await cells.nth(1).innerText()).trim();
    expect(id).not.toBe("");
    ids.add(id);
    // The existing ID is a link to that transaction (FR-IMP-06#5).
    await expect(cells.nth(1).getByRole("link", { name: id })).toBeVisible();
  }
  expect(ids.size).toBe(5);

  // The first duplicate's link opens Transactions in a new tab with that one existing row; the preview stays.
  const [opened] = await Promise.all([
    page.context().waitForEvent("page"),
    duplicates.nth(0).getByRole("link").click(),
  ]);
  await expect(opened).toHaveURL(/\/transactions\?/);
  await expect(opened.getByTestId("table-row")).toHaveCount(1);
  await opened.close();
  await expect(page.getByTestId("import-preview")).toBeVisible();

  await page.getByTestId("import-confirm").click();
  await expect(page.getByTestId("import-report-counts")).toHaveText(
    "Added 5 · skipped 5 duplicates · not read 0",
  );

  // The ledger of March: 15 rows, 1,400.00 (930.00 from ovl-1 plus the 470.00 that ovl-2 added).
  await page.goto("/transactions?lng=en&mode=month&from=2026-03-01&to=2026-03-31");
  const footer = page.getByTestId("table-footer");
  await expect(footer).toContainText("15 rows");
  await expect(footer).toContainText("net expenses 1,400.00");
});
