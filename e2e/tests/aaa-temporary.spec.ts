import { expect, test } from "@playwright/test";
import { signInAs } from "../support/sign-in.js";

// TEMPORARY (finding 186-12): the page load that used to lose a chosen file, many times. Removed before review.
test.skip(process.env["E2E_BASE_URL"] !== undefined, "needs the suite's own stack");
test.describe.configure({ retries: 0 });

for (const language of ["he", "en"])
  test(`TC-E2E-002 temporary: a file chosen at once stays chosen, stored language ${language}`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await signInAs(page, "owner");
    await expect(page.getByTestId("overview-title")).toBeVisible();
    await page.route("**/api/settings", async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, json: { ...(await response.json()), language } });
    });
    for (let n = 1; n <= 80; n += 1) {
      await page.goto("/import", { waitUntil: "commit" });
      // As soon as the page takes the file, which is before the stored settings are here on some of the loads.
      await expect(async () => {
        await page.getByTestId("import-file-input").setInputFiles({
          name: "early.csv",
          mimeType: "text/csv",
          buffer: Buffer.from("a,b\n"),
        });
        await expect(page.getByTestId("import-file-name")).toBeVisible({ timeout: 1_000 });
      }).toPass({ timeout: 15_000 });
      await page.waitForLoadState("networkidle");
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await expect(page.getByTestId("import-file-name"), `load ${n}`).toContainText("early.csv");
    }
  });
