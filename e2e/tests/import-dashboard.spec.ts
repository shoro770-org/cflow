import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { chooseCal, chooseFile, expectSummary } from "../support/import.js";
import { signInAs } from "../support/sign-in.js";

// TC-E2E-002 on its own ledger (port 4184, e2e/support/launch.ts): DS-CORE without its Cal rows plus the rule
// set ds-rules.csv; the journey imports those Cal rows as a Cal-style file. Expected figures come from the case
// (docs/qa/test-cases/journeys.md) and docs/qa/fixtures/README.md sections 2.1 and 2.3, never from the code under
// test. C33 ("bit payment Mu", classified by hand from the work queue) stays in the seed: imported, the bit rule
// would leave it unclassified, which is a different ledger than the oracle's.
test.skip(
  process.env["E2E_BASE_URL"] !== undefined,
  "the import ledgers exist only in the suite's own stack",
);
test.use({ baseURL: "http://localhost:4184", extraHTTPHeaders: { "x-forwarded-for": "10.1.0.5" } });

/** DS-CORE's Cal rows (but C33) in the Cal-style layout: DD/MM/YYYY, a credit (refund) as a negative charge. */
function calFile(): Buffer {
  const [, ...rows] = readFileSync(
    new URL("../../docs/qa/fixtures/ds-core-ledger.csv", import.meta.url),
    "utf8",
  )
    .trim()
    .split("\n");
  const lines = rows
    .map((line) => line.split(","))
    .filter(([key, , provider]) => provider === "Cal" && key !== "C33")
    .map(([, date = "", , , description, , refund, amount]) => {
      const [year, month, day] = date.split("-");
      return `${day}/${month}/${year},${description},${refund === "1" ? "-" : ""}${amount},CARD-A`;
    });
  return Buffer.from(["TxnDate,Merchant,ChargeAmount,CardLabel", ...lines].join("\n") + "\n");
}

test("TC-E2E-002 FR-IMP-02#1 FR-IMP-05#1 FR-DASH-01#1 FR-DASH-04#1 import a provider file; the dashboard equals the oracle", async ({
  page,
}) => {
  const file = calFile();
  await signInAs(page, "owner");
  await expect(page.getByTestId("overview-title")).toBeVisible();
  await page.goto("/import?lng=en");

  // A file without a provider: Continue stays refused and says why.
  await chooseFile(page, "cal-core.csv", file);
  await expect(page.getByTestId("import-continue")).toBeDisabled();
  await expect(page.getByTestId("import-reason")).toHaveText("Choose a file and a provider.");

  // Cal and its account: the preview shows the 17 rows as new, nothing skipped or unread.
  await chooseCal(page, "cal-1");
  await page.getByTestId("import-continue").click();
  await expect(page.getByTestId("import-preview")).toBeVisible();
  await expectSummary(page, { new: 17, duplicate: 0, unparseable: 0 });

  // A reload during the preview restarts the import from the file step with a message; nothing was saved.
  await page.reload();
  await expect(page.getByTestId("import-file-step")).toBeVisible();
  await expect(page.getByTestId("import-preview")).toHaveCount(0);
  await expect(page.getByTestId("import-preview-lost")).toHaveText(
    "The preview was closed before you confirmed, so nothing was saved. Choose the file again.",
  );

  await chooseFile(page, "cal-core.csv", file);
  await chooseCal(page, "cal-1");
  await page.getByTestId("import-continue").click();
  await expectSummary(page, { new: 17, duplicate: 0, unparseable: 0 });
  await page.getByTestId("import-confirm").click();
  await expect(page.getByTestId("import-report-counts")).toHaveText(
    "Added 17 · skipped 0 duplicates · not read 0",
  );

  // Back after the confirm does not submit again: the history holds the seed and one import.
  await page.goBack();
  await page.goto("/import/history?lng=en");
  await expect(page.getByTestId("table-row")).toHaveCount(2);
  await expect(page.getByTestId("table-row").filter({ hasText: "cal-core.csv" })).toHaveCount(1);

  // January (README 2.1): income 11,000.00, expenses 2,085.75, net 8,914.25.
  await page.goto("/?lng=en&mode=month&from=2026-01-01&to=2026-01-31");
  await expect(page.getByTestId("tile-income-value")).toHaveText("11,000.00");
  await expect(page.getByTestId("tile-expenses-value")).toHaveText("2,085.75");
  await expect(page.getByTestId("tile-net-value")).toHaveText("8,914.25");

  // February: expenses 1,580.40; Health is the refund alone, -35.00 with a visible minus.
  await page.goto("/?lng=en&mode=month&from=2026-02-01&to=2026-02-28");
  await expect(page.getByTestId("tile-expenses-value")).toHaveText("1,580.40");
  await expect(page.getByTestId("category-row").filter({ hasText: "Health" })).toContainText(
    "-35.00",
  );

  // The matrix of the year (README 2.3): the months of the categories the file fed, and their totals.
  await page.goto("/?lng=en&mode=year&from=2026-01-01&to=2026-12-31");
  await page.getByTestId("tab-matrix").click();
  const cells = (parent: string) =>
    page.getByTestId("matrix-row").filter({ hasText: parent }).getByTestId("matrix-cell");
  await expect(cells("Food").nth(0)).toHaveText("730.75");
  await expect(cells("Food").nth(1)).toHaveText("695.40");
  await expect(cells("Food").nth(2)).toHaveText("500.00");
  await expect(cells("Food").nth(3)).toHaveText("650.00");
  await expect(cells("Health").nth(0)).toHaveText("85.00");
  await expect(cells("Health").nth(1)).toHaveText("-35.00");
  await expect(cells("Health").nth(2)).toHaveText("60.00");
  await expect(cells("Transport").nth(0)).toHaveText("250.00");
  await expect(cells("Transport").nth(1)).toHaveText("240.00");
  await expect(cells("Transport").nth(2)).toHaveText("40.00");
  await expect(cells("Work costs").nth(0)).toHaveText("120.00");
  await expect(cells("Work costs").nth(1)).toHaveText("-20.00");
  await expect(cells("Education").nth(1)).toHaveText("400.00");
  await expect(cells("Unclassified").nth(2)).toHaveText("227.00");
  const parentTotal = (parent: string) =>
    page.getByTestId("matrix-row").filter({ hasText: parent });
  await expect(parentTotal("Food")).toContainText("2,576.15");
  await expect(parentTotal("Health")).toContainText("110.00");
  await expect(parentTotal("Transport")).toContainText("530.00");
  await expect(parentTotal("Work costs")).toContainText("100.00");
  await expect(parentTotal("Education")).toContainText("1,000.00");
  await expect(page.getByTestId("matrix-expense")).toContainText("5,643.15");
  await expect(page.getByTestId("matrix-income")).toContainText("44,500.00");
});
