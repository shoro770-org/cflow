import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";

// Steps of the import screen shared by the import journeys (English, `lng=en`). Files go in as in-memory
// buffers, so a journey can give a file any name, or build its bytes, without writing to disk.

export const fixture = (name: string): Buffer =>
  readFileSync(new URL(`../../docs/qa/fixtures/${name}`, import.meta.url));

export async function chooseFile(page: Page, name: string, buffer: Buffer): Promise<void> {
  await page.getByTestId("import-file-input").setInputFiles({ name, mimeType: "text/csv", buffer });
}

/** Chooses the Cal provider and the account, the way a person does (no provider is preselected). */
export async function chooseCal(page: Page, account: string): Promise<void> {
  await page.getByRole("radio", { name: /^Cal\b/ }).check();
  const select = page.getByTestId("import-account");
  // The dropdown can still be opening when the option is pressed; try again until the account is chosen.
  await expect(async () => {
    await select.click();
    await page.getByRole("option", { name: account, exact: true }).click({ timeout: 2_000 });
    await expect(select).toHaveValue(account, { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  await expect(page.getByTestId("import-continue")).toBeEnabled();
}

/** Expects the three counts of the preview summary. */
export async function expectSummary(
  page: Page,
  counts: { new: number; duplicate: number; unparseable: number },
): Promise<void> {
  const summary = page.getByTestId("import-summary");
  await expect(summary).toContainText(`${counts.new} new`);
  await expect(summary).toContainText(`${counts.duplicate} duplicates (skipped)`);
  await expect(summary).toContainText(`${counts.unparseable} not read`);
}
