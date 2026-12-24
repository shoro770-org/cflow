import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { mappingFile, rulesFile, sheetFile } from "../support/legacy.js";
import { signInAs } from "../support/sign-in.js";

// TC-E2E-018 (migration part) on its own empty ledger (port 4192, e2e/support/launch.ts): the owner walks the
// wizard with the invented DS-LEGACY files and ends on the reconciliation with zero differences
// (docs/qa/test-cases/migration.md TC-MIG-001, TC-MIG-005). The adoption half of the case comes with M8-06.
test.skip(
  process.env["E2E_BASE_URL"] !== undefined,
  "the migration ledger exists only in the suite's own stack",
);
test.use({ baseURL: "http://localhost:4192", extraHTTPHeaders: { "x-forwarded-for": "10.1.0.9" } });

const csv = (name: string, text: string) => ({
  name,
  mimeType: "text/csv",
  buffer: Buffer.from(text, "utf8"),
});

test("TC-E2E-018 FR-MIG-01#7 FR-MIG-02#1 migrate the legacy dataset in the wizard", async ({
  page,
}) => {
  await signInAs(page, "owner");
  await page.goto("/migration?lng=en");
  await page.getByTestId("migration-start").click();

  // Each file the step asks for has its template beside it: a header row and nothing to delete.
  for (const [file, header] of [
    ["expense", "Keyword,Category,Ma'aser"],
    ["income", "Keyword,Category,Ma'aser"],
    ["mapping", "Sub category,Parent category"],
    [
      "sheet",
      "Id,Date,Amount,Description,Card or account,Category,Expense or income,Ma'aser,Notes",
    ],
  ] as const) {
    const started = page.waitForEvent("download");
    await page.getByTestId(`migration-template-${file}`).click();
    const download = await started;
    expect(download.suggestedFilename()).toMatch(/\.csv$/);
    expect(readFileSync(await download.path(), "utf8")).toBe(`\uFEFF${header}\r\n`);
  }

  // Step 2: rules and categories, preview first, then migrate.
  const files = page.locator('input[type="file"]');
  await files.nth(0).setInputFiles(csv("expense.csv", rulesFile("expense")));
  await files.nth(1).setInputFiles(csv("income.csv", rulesFile("income")));
  await files.nth(2).setInputFiles(csv("mapping.csv", mappingFile()));
  await page.getByTestId("migration-rules-preview").click();
  await expect(page.getByTestId("migration-rules-counts")).toContainText("Rules to add: 13");
  await expect(page.getByTestId("migration-cleanup")).toBeVisible();
  await page.getByTestId("migration-rules-apply").click();
  await expect(page.getByTestId("migration-rules-summary")).toContainText(
    "Rules and categories were migrated.",
  );
  await page.getByTestId("migration-to-transactions").click();

  // Step 3: the data sheet, the category the ledger holds under another name, the accounts.
  await page.locator('input[type="file"]').setInputFiles(csv("sheet.csv", sheetFile()));
  await page.getByTestId("migration-history-preview").click();
  await expect(page.getByTestId("migration-history-summary")).toContainText("24 transactions");
  await page.getByTestId("migration-aliases").getByRole("textbox").click();
  await page.getByRole("option", { name: "Charity", exact: true }).click();
  const rows = page.getByTestId("migration-account-row");
  await expect(rows).toHaveCount(3);
  for (let i = 0; i < 3; i += 1) {
    const row = rows.nth(i);
    await row.getByRole("textbox", { name: "Provider" }).click();
    await page.getByRole("option", { name: i === 0 ? "Cal" : "Discount", exact: true }).click();
    // The nickname is the person's own: the sheet's label holds card digits and is not proposed.
    await row
      .getByRole("textbox", { name: "Account name" })
      .fill(["Card", "Bank", "Savings"][i] ?? "");
  }
  await page.getByTestId("migration-history-load").click();

  // Step 4: the reconciliation equals the sheet.
  await expect(page.getByTestId("migration-result")).toContainText("24 transactions added");
  await expect(page.getByTestId("migration-matches")).toContainText("0 differences");

  // Step 5: the compatibility check. The Cal account has a template but no sample was uploaded, so it is
  // skipped and listed, nothing blocks and the migration can be accepted (TC-MIG-027, screen part).
  await page.getByTestId("migration-to-compat").click();
  await expect(page.getByTestId("migration-compat-status")).toHaveText("Not checked");
  await expect(page.getByTestId("migration-compat-skipped")).toBeVisible();
  await page.getByTestId("migration-accept").click();
  await expect(page.getByTestId("migration-accepted")).toBeVisible();
  await expect(page.getByTestId("migration-accept")).toBeDisabled();
});
