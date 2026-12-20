import { expect, test } from "@playwright/test";
import { signInAs } from "../support/sign-in.js";

// TC-E2E-011, the DS-CHR-OVER and DS-CHR-ROUND steps. Each ledger is served by its own application (see
// e2e/support/launch.ts): DS-CHR-OVER on port 4182, DS-CHR-ROUND on port 4183. Expected figures come from the
// case (docs/qa/test-cases/journeys.md) and the fixtures, never from the code under test. English (`lng=en`).
// The first steps of the case (year 2026, March, drill-down) run on DS-CORE in charity.spec.ts.

test.skip(
  process.env["E2E_BASE_URL"] !== undefined,
  "the extra ledgers exist only in the suite's own stack",
);
// Own client address: the sign-in throttle counts attempts per address.
test.use({ extraHTTPHeaders: { "x-forwarded-for": "10.1.0.4" } });

test.describe("TC-E2E-011 DS-CHR-OVER overpayment", () => {
  test.use({ baseURL: "http://localhost:4182" });

  test("FR-CHR-10#3 April running balance -900.00 is shown negative as overpaid", async ({
    page,
  }) => {
    await signInAs(page, "owner");
    await expect(page.getByTestId("overview-title")).toBeVisible();
    await page.goto("/?lng=en&mode=month&from=2026-04-01&to=2026-04-30");
    const widget = page.getByTestId("charity-widget");
    await expect(page.getByTestId("charity-period-label")).toHaveText("Charity period: April 2026");
    // April: carried in 600.00, required 0.00, donated 1,500.00, running balance -900.00.
    await expect(widget.getByTestId("charity-hero-label")).toHaveText("Overpaid");
    await expect(widget.getByTestId("charity-hero-value")).toHaveText("-900.00");
    await expect(widget.getByTestId("charity-equation")).toContainText("Required 0.00");
    await expect(widget.getByTestId("charity-donated")).toContainText("1,500.00");
    await expect(widget.getByTestId("charity-carried")).toContainText("600.00");

    // The drill-down list adds up to the donated figure.
    await widget.getByTestId("charity-donated").getByRole("link").click();
    await expect(page.getByTestId("drill-row")).toHaveCount(1);
    await expect(page.getByTestId("drill-total")).toHaveText("List total = 1,500.00");
  });
});

test.describe("TC-E2E-011 DS-CHR-ROUND fractions", () => {
  test.use({ baseURL: "http://localhost:4183" });

  test("NFR-MONEY-01#5 August shows 20.006, not a rounded figure", async ({ page }) => {
    await signInAs(page, "owner");
    await expect(page.getByTestId("overview-title")).toBeVisible();
    await page.goto("/?lng=en&mode=month&from=2026-08-01&to=2026-08-31");
    const widget = page.getByTestId("charity-widget");
    await expect(page.getByTestId("charity-period-label")).toHaveText(
      "Charity period: August 2026",
    );
    await expect(widget.getByTestId("charity-equation")).toContainText("Required 20.006");
  });
});
