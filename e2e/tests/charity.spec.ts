import { expect, test } from "@playwright/test";
import { signInAs } from "../support/sign-in.js";

// TC-E2E-011 (widget part) and TC-CHR-035 on the synthetic DS-CORE ledger (loaded by e2e/support/launch.ts).
// Expected figures come from the cases (docs/qa/test-cases/journeys.md and charity.md), never from the code
// under test. English (`lng=en`) makes the wording checkable; the Hebrew baselines are TC-E2E-015.
// Not in this run: the DS-CHR-OVER overpayment and DS-CHR-ROUND fraction steps of TC-E2E-011 (they need a
// different ledger than the one this stack serves).

// Own client address: the sign-in throttle counts attempts per address, and the other specs already use up the
// desktop project's allowance.
test.use({ extraHTTPHeaders: { "x-forwarded-for": "10.1.0.3" } });

test("TC-E2E-011 FR-CHR-08 FR-CHR-09#1 FR-CHR-10#3 FR-CHR-04#2 FR-DASH-07 charity widget for a month and a year", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-15T09:00:00Z"));
  await signInAs(page, "owner");
  await expect(page.getByTestId("overview-title")).toBeVisible();

  // The charity screen opens on the current year, 2026: required 6,880.00, donated 1,100.00.
  await page.goto("/charity?lng=en");
  await expect(page.getByTestId("charity-period")).toHaveText("2026");
  await expect(page.getByTestId("card-required-value")).toHaveText("6,880.00");
  await expect(page.getByTestId("card-donated-value")).toHaveText("1,100.00");
  await expect(page.getByTestId("charity-hero-label")).toHaveText("Remaining to donate");
  await expect(page.getByTestId("charity-hero-value")).toHaveText("5,780.00");

  // March on the dashboard widget: required 2,000.00, donated 500.00, carried in 2,680.00, running balance 4,180.00.
  await page.goto("/?lng=en&mode=month&from=2026-03-01&to=2026-03-31");
  const widget = page.getByTestId("charity-widget");
  await expect(page.getByTestId("charity-period-label")).toHaveText("Charity period: March 2026");
  await expect(widget.getByTestId("charity-hero-value")).toHaveText("4,180.00");
  await expect(widget.getByTestId("charity-equation")).toContainText("Required 2,000.00");
  await expect(widget.getByTestId("charity-donated")).toContainText("500.00");
  await expect(widget.getByTestId("charity-carried")).toContainText("2,680.00");

  // The drill-down lists add up to the figures: donated 500.00, and flagged income 10,000.00 behind the base.
  await widget.getByTestId("charity-donated").getByRole("link").click();
  await expect(page.getByTestId("drill-row")).toHaveCount(1);
  await expect(page.getByTestId("drill-total")).toHaveText("List total = 500.00");
  await page.getByTestId("drill-figure").getByText("Flagged income").click();
  await expect(page.getByTestId("drill-row")).toHaveCount(2);
  await expect(page.getByTestId("drill-total")).toHaveText("List total = 10,000.00");
  await expect(page.getByTestId("card-base-value")).toHaveText("10,000.00");
});

test("TC-CHR-035 FR-DASH-07#1 FR-DASH-07#2 FR-DASH-07#3 the widget shows the whole month or year and ignores filters", async ({
  page,
}) => {
  await signInAs(page, "owner");
  await expect(page.getByTestId("overview-title")).toBeVisible();
  const widget = page.getByTestId("charity-widget");
  const open = (from: string, to: string, extra = "") =>
    page.goto(`/?lng=en&mode=range&from=${from}&to=${to}${extra}`);

  // A range inside one month shows that month, and the label names the period used.
  await open("2026-03-05", "2026-03-20");
  await expect(page.getByTestId("charity-period-label")).toHaveText(
    "Charity period shown: March 2026 (selected range 2026-03-05 to 2026-03-20)",
  );
  await expect(widget.getByTestId("charity-equation")).toContainText("Required 2,000.00");
  await expect(widget.getByTestId("charity-donated")).toContainText("500.00");
  await expect(widget.getByTestId("charity-period-remaining")).toContainText("1,500.00");
  await expect(widget.getByTestId("charity-carried")).toContainText("2,680.00");

  // A range across months of one year shows the calendar year: required 6,880.00, donated 1,100.00, no carried line.
  for (const [from, to] of [
    ["2026-01-15", "2026-02-15"],
    ["2026-02-01", "2026-03-31"],
  ] as const) {
    await open(from, to);
    await expect(page.getByTestId("charity-period-label")).toContainText(
      `Charity period shown: 2026 (selected range ${from} to ${to})`,
    );
    await expect(widget.getByTestId("charity-equation")).toContainText("Required 6,880.00");
    await expect(widget.getByTestId("charity-donated")).toContainText("1,100.00");
    await expect(widget.getByTestId("charity-hero-value")).toHaveText("5,780.00");
    await expect(widget.getByTestId("charity-carried")).toHaveCount(0);
  }

  // Filter provider = Cal: the dashboard totals follow it, the widget keeps the whole-ledger March figures and says so.
  const filter = encodeURIComponent(
    JSON.stringify([{ column: "provider", op: "in", values: ["cal"] }]),
  );
  await page.goto(`/?lng=en&mode=month&from=2026-03-01&to=2026-03-31&f=${filter}`);
  await expect(page.getByTestId("tile-income-value")).toHaveText("0.00");
  await expect(widget.getByTestId("charity-equation")).toContainText("Required 2,000.00");
  await expect(widget.getByTestId("charity-donated")).toContainText("500.00");
  await expect(widget).toContainText("Not affected by the filters");
});
