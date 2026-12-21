import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { chooseCal, chooseFile, expectSummary } from "../support/import.js";
import { signInAs } from "../support/sign-in.js";

// TC-E2E-006 on its own copy of DS-CORE (port 4190, e2e/support/launch.ts), so the classifications do not change
// the ledger the other specs read. March 2026 holds the two unclassified rows C28 ("Mystery Kiosk Kappa", 77.00)
// and C29 ("bit transfer Lambda", 150.00); C02 and C07 are "Alpha Market" in Food/Groceries (420.50 and 310.25).
// C-3 of imp-credits-bank.csv (a credit of 200.00 on 2026-03-04) arrives through a Cal-style import after the
// indicator steps, so the March figures of the case stay those of DS-CORE. Expected figures come from the case
// (docs/qa/test-cases/journeys.md) and docs/qa/fixtures/README.md, never from the code under test.
test.skip(
  process.env["E2E_BASE_URL"] !== undefined,
  "the work-queue ledger exists only in the suite's own stack",
);
test.use({
  baseURL: "http://localhost:4190",
  extraHTTPHeaders: { "x-forwarded-for": "10.1.0.10" },
});

const MARCH = "mode=month&from=2026-03-01&to=2026-03-31";

/** C-3 of imp-credits-bank.csv in the Cal-style layout (a credit is a negative charge). */
function creditC3(): Buffer {
  const line = readFileSync(
    new URL("../../docs/qa/fixtures/imp-credits-bank.csv", import.meta.url),
    "utf8",
  )
    .trim()
    .split("\n")
    .map((l) => l.split(","))
    .find((cells) => cells[2] === "C-3");
  const [date = "", description = "", , , credit = ""] = line ?? [];
  return Buffer.from(
    `TxnDate,Merchant,ChargeAmount,CardLabel\n${date},${description},-${credit},CARD-A\n`,
  );
}

async function pick(page: Page, select: Locator, typed: string, option: string): Promise<void> {
  await select.click();
  await select.fill(typed);
  await page.getByRole("option", { name: option, exact: true }).click();
}

test("TC-E2E-006 FR-RUL-06#1 FR-RUL-11#5 FR-RUL-11#6 FR-RUL-11#7 FR-DASH-06#1 FR-IMP-14#6 work queue: classify with and without a reason", async ({
  page,
}) => {
  await signInAs(page, "owner");
  await expect(page.getByTestId("overview-title")).toBeVisible();

  // The March indicator (2 / 227.00) opens the queue: C29 (03-19) then C28 (03-18), the badge counts them.
  await page.goto(`/?lng=en&${MARCH}`);
  await expect(page.getByTestId("tile-unclassified-value")).toHaveText("2 rows · 227.00");
  await page.getByTestId("unclassified-link").click();
  await expect(page.getByTestId("queue-title")).toHaveText("To classify");
  const rows = page.getByTestId("table-row");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("bit transfer Lambda");
  await expect(rows.nth(1)).toContainText("Mystery Kiosk Kappa");
  await expect(page.getByTestId("nav-queue-count")).toHaveText("2");

  // Assigning C28 from the queue asks for no reason and the row leaves at once.
  await rows.filter({ hasText: "Mystery Kiosk Kappa" }).click();
  const strip = page.getByTestId("classify-strip");
  await expect(strip.getByLabel(/Reason/)).toHaveCount(0);
  await pick(
    page,
    strip.getByRole("textbox", { name: "Category" }),
    "Groceries",
    "Food › Groceries",
  );
  await expect(strip.getByTestId("queue-flag")).toBeVisible();
  await strip.getByTestId("queue-assign").click();
  await expect(page.getByTestId("queue-notice-text")).toHaveText(
    'Classified as "Groceries" and approved.',
  );
  await expect(rows).toHaveCount(1);
  await expect(rows.filter({ hasText: "Mystery Kiosk Kappa" })).toHaveCount(0);
  await expect(page.getByTestId("nav-queue-count")).toHaveText("1");

  // The indicator follows: 1 / 150.00.
  await page.goto(`/?lng=en&${MARCH}`);
  await expect(page.getByTestId("tile-unclassified-value")).toHaveText("1 rows · 150.00");

  // Overrides in the ledger edit form show the optional reason: C02 with one, C07 without.
  await page.goto("/transactions?lng=en&mode=month&from=2026-01-01&to=2026-01-31");
  const drawer = page.getByTestId("tx-drawer");
  const override = async (amount: string, reason: string | null) => {
    await rows.filter({ hasText: "Alpha Market" }).filter({ hasText: amount }).click();
    await pick(
      page,
      drawer.getByRole("textbox", { name: "Category" }),
      "Eating",
      "Food > Eating out",
    );
    await expect(drawer.getByLabel("Reason (optional)")).toBeVisible();
    if (reason !== null) await drawer.getByLabel("Reason (optional)").fill(reason);
    await drawer.getByRole("button", { name: "Save", exact: true }).click();
    await expect(drawer.getByRole("status")).toHaveText("Saved");
  };
  await override("420.50", "this was a restaurant bill");
  await expect(drawer).toContainText("Reason: this was a restaurant bill");
  await page.keyboard.press("Escape");
  await override("310.25", null);
  await page.keyboard.press("Escape");

  // C29 from the ledger edit form: an unclassified row offers no reason field.
  await page.goto(`/transactions?lng=en&${MARCH}`);
  await rows.filter({ hasText: "bit transfer Lambda" }).click();
  await pick(
    page,
    drawer.getByRole("textbox", { name: "Category" }),
    "Parking",
    "Transport > Parking",
  );
  await expect(drawer.getByLabel("Reason (optional)")).toHaveCount(0);
  await drawer.getByRole("button", { name: "Save", exact: true }).click();
  await expect(drawer.getByRole("status")).toHaveText("Saved");
  await page.keyboard.press("Escape");

  // The credit C-3 arrives unclassified; the type it will get follows the category, with no other switch.
  await page.goto("/import?lng=en");
  await chooseFile(page, "credit-c3.csv", creditC3());
  await chooseCal(page, "cal-1");
  await page.getByTestId("import-continue").click();
  await expectSummary(page, { new: 1, duplicate: 0, unparseable: 0 });
  await page.getByTestId("import-confirm").click();
  await expect(page.getByTestId("import-report-counts")).toHaveText(
    "Added 1 · skipped 0 duplicates · not read 0",
  );
  await page.goto("/queue?lng=en");
  await expect(rows).toHaveCount(1);
  await rows.filter({ hasText: "Deposit Mystery" }).click();
  await expect(strip.getByTestId("queue-credit")).toHaveText(
    "Credit · counts for now as a refund or income",
  );
  const category = strip.getByRole("textbox", { name: "Category" });
  await pick(page, category, "Groceries", "Food › Groceries");
  await expect(strip.getByTestId("queue-credit-type")).toHaveText("Will be recorded as a refund");
  await pick(page, category, "Salary", "Work › Salary");
  await expect(strip.getByTestId("queue-credit-type")).toHaveText("Will be recorded as income");
  await expect(strip.getByRole("switch")).toHaveCount(1);
  await strip.getByTestId("queue-assign").click();
  await expect(page.getByTestId("queue-empty")).toContainText("Nothing to classify");
  await expect(page.getByTestId("nav-queue-count")).toHaveCount(0);
});
