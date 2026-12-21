import { expect, test } from "@playwright/test";
import { signInAs } from "../support/sign-in.js";

// TC-E2E-005 on its own ledger (port 4187, e2e/support/launch.ts): scenario U1 of
// docs/qa/test-cases/import-history-undo.md. B1 is imp-cal-a ("cal-march.csv", net expense 1,247.50) with 3 rows
// changed by hand, 2 approved and 1 with an effective date; B2 is imp-ovl-1 ("ovl-1.csv", 930.00). Expected
// figures come from the case and docs/qa/fixtures/README.md section 6, never from the code under test.
test.skip(
  process.env["E2E_BASE_URL"] !== undefined,
  "the import ledgers exist only in the suite's own stack",
);
test.use({ baseURL: "http://localhost:4187", extraHTTPHeaders: { "x-forwarded-for": "10.1.0.8" } });

const MARCH = "/?lng=en&mode=month&from=2026-03-01&to=2026-03-31";

test("TC-E2E-005 FR-IMP-13#1 FR-IMP-13#2 FR-IMP-13#6 FR-IMP-13#9 undo an import", async ({
  page,
}) => {
  await signInAs(page, "owner");
  await expect(page.getByTestId("overview-title")).toBeVisible();
  // March before the undo: 1,247.50 (B1) + 930.00 (B2).
  await page.goto(MARCH);
  await expect(page.getByTestId("tile-expenses-value")).toHaveText("2,177.50");

  await page.goto("/import/history?lng=en");
  const b1 = page.getByTestId("table-row").filter({ hasText: "cal-march.csv" });
  const openUndo = async () => {
    await b1.click();
    await expect(page.getByTestId("batch-file")).toHaveText("cal-march.csv");
    await page.getByTestId("batch-undo").click();
    await expect(page.getByRole("dialog", { name: /^Undo import/ })).toBeVisible();
  };

  // The dialog lists the rows themselves, not a count: 3 changed by hand, 2 approved, 1 effective date.
  await openUndo();
  await expect(page.getByTestId("undo-effect")).toHaveText(
    "All 8 transactions of this import will be deleted.",
  );
  const modified = page.getByTestId("undo-modified-row");
  await expect(modified).toHaveCount(3);
  for (const description of ["Gamma Pharmacy", "Mystery Kiosk Kappa", "Zeta Tools"]) {
    await expect(modified.filter({ hasText: description })).toHaveCount(1);
  }
  const approved = page.getByTestId("undo-approved-row");
  await expect(approved).toHaveCount(2);
  for (const description of ["Alpha Market", "Beta Fuel"]) {
    await expect(approved.filter({ hasText: description })).toHaveCount(1);
  }
  const effective = page.getByTestId("undo-effective-row");
  await expect(effective).toHaveCount(1);
  await expect(effective).toContainText("Eta Restaurant");

  // Cancel changes nothing.
  await page.getByTestId("undo-cancel").click();
  await expect(page.getByTestId("undo-dialog")).toHaveCount(0);
  await expect(page.getByTestId("batch-status")).toHaveText("Completed");
  await page.keyboard.press("Escape");

  // Again, with the reason "wrong file", ticked and confirmed.
  await openUndo();
  await page.getByTestId("undo-reason").fill("wrong file");
  await expect(page.getByTestId("undo-confirm")).toBeDisabled();
  await page.getByTestId("undo-tick").check();
  await page.getByTestId("undo-confirm").click();
  await expect(page.getByTestId("undo-done")).toHaveText(
    "The import was undone. 8 transactions removed.",
  );

  // The history shows B1 undone with its reason; B2 stays.
  await expect(b1).toContainText(/undone/i);
  await b1.click();
  await expect(page.getByTestId("batch-status")).toHaveText("Undone");
  await expect(page.getByTestId("batch-undo-reason")).toHaveText("wrong file");
  await expect(page.getByTestId("table-row").filter({ hasText: "ovl-1.csv" })).toContainText(
    /completed|committed/i,
  );

  // March expenses drop by 1,247.50.
  await page.goto(MARCH);
  await expect(page.getByTestId("tile-expenses-value")).toHaveText("930.00");
});
