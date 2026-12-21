import { expect, test } from "@playwright/test";
import { chooseCal, chooseFile, fixture } from "../support/import.js";
import { signInAs } from "../support/sign-in.js";

// TEMPORARY stress spec, removed before merge: compares the old chooseFile (a bare setInputFiles) with the new one.
test.skip(process.env["E2E_BASE_URL"] !== undefined, "own stack only");
test.use({ baseURL: "http://localhost:4185", extraHTTPHeaders: { "x-forwarded-for": "10.1.0.9" } });
test.setTimeout(600_000);

test("TC-E2E-003 stress the file and account choice (temporary)", async ({ page }) => {
  await signInAs(page, "owner");
  await expect(page.getByTestId("overview-title")).toBeVisible();
  const buffer = fixture("imp-ovl-2.csv");
  const stats = { oldRuns: 0, oldNameLate: 0, oldNameNever: 0, oldLostLater: 0, oldDisabled: 0 };
  for (let i = 0; i < 30; i++) {
    await page.goto("/import?lng=en");
    await page.getByTestId("import-file-input").setInputFiles({
      name: "ovl-2.csv",
      mimeType: "text/csv",
      buffer,
    });
    stats.oldRuns++;
    const name = page.getByTestId("import-file-name");
    if ((await name.count()) === 0) {
      stats.oldNameLate++;
      if (!(await name.isVisible().catch(() => false))) {
        await page.waitForTimeout(1_000);
        if ((await name.count()) === 0) stats.oldNameNever++;
      }
    }
    const before = await name.count();
    await page.getByRole("radio", { name: /^Cal\b/ }).check();
    const select = page.getByTestId("import-account");
    await expect(async () => {
      await select.click();
      await page.getByRole("option", { name: "cal-ovl", exact: true }).click({ timeout: 2_000 });
      await expect(select).toHaveValue("cal-ovl", { timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    if (before > 0 && (await name.count()) === 0) stats.oldLostLater++;
    if (!(await page.getByTestId("import-continue").isEnabled())) stats.oldDisabled++;

    await page.goto("/import?lng=en");
    await chooseFile(page, "ovl-2.csv", buffer);
    await chooseCal(page, "cal-ovl");
  }
  // eslint-disable-next-line no-console
  console.log(`STRESS ${JSON.stringify(stats)}`);
});
