import { expect, test } from "@playwright/test";
import { signInAs } from "../support/sign-in.js";

// TC-E2E-012 on the synthetic DS-CORE ledger. Expected figures come from the case (journeys.md), never from the
// code under test. The 16-minutes re-confirmation step needs a controllable clock the e2e stack does not have
// yet; the preview, cancel and confirm steps run here.
test("TC-E2E-012 FR-CHR-03#2 FR-CHR-03#3 FR-APR-09#1 FR-APR-09#2 change the extra percentage", async ({
  page,
}) => {
  await signInAs(page, "owner");
  await page.getByTestId("language-switch").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.goto("/settings");
  const field = page.getByTestId("extra-percent-input");
  await expect(field).toHaveValue("10");

  const rows = page.getByTestId("preview-row");
  const open = async () => {
    await field.fill("5");
    await expect(page.getByTestId("extra-percent-total")).toContainText("15%");
    await page.getByTestId("extra-percent-view").click();
    await expect(rows.first()).toBeVisible();
  };
  await open();
  // Year row first, then the months; before and after per period.
  const expected = [
    ["2026", "6880.00", "5160.00"],
    ["2026-01", "1456.00", "1092.00"],
    ["2026-02", "1824.00", "1368.00"],
    ["2026-03", "2000.00", "1500.00"],
    ["2026-04", "1600.00", "1200.00"],
  ];
  for (const [i, [period, before, after]] of expected.entries()) {
    await expect(rows.nth(i)).toContainText(period ?? "");
    await expect(rows.nth(i)).toContainText(before ?? "");
    await expect(rows.nth(i)).toContainText(after ?? "");
  }

  // Cancel leaves 10 and restores the field.
  await page.getByTestId("extra-percent-cancel").click();
  await expect(field).toHaveValue("10");
  expect(
    (
      (await (await page.request.get("/api/settings/extra-percentage")).json()) as {
        percent: string;
      }
    ).percent,
  ).toBe("10");

  // Repeat and confirm: the button waits for the tick box.
  await open();
  await expect(page.getByTestId("extra-percent-confirm")).toBeDisabled();
  await expect(page.getByTestId("preview-closing")).toContainText("4060.00");
  await page.getByTestId("extra-percent-ack").check();
  await page.getByTestId("extra-percent-confirm").click();
  await expect(page.getByTestId("extra-percent-message")).toBeVisible();
  await expect(field).toHaveValue("5");
  const months = (await (await page.request.get("/api/settings/extra-percentage")).json()) as {
    percent: string;
  };
  expect(months.percent).toBe("5");
});
