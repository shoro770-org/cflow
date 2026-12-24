import { expect, test } from "@playwright/test";
import { chooseFile, expectSummary, fixture } from "../support/import.js";
import { signInAs } from "../support/sign-in.js";

// TC-E2E-021 on its own ledger (port 4193, e2e/support/launch.ts): the first user already imported the same file
// into an account with the same key. Expected figures: docs/qa/fixtures/README.md (imp-ovl-1: 10 rows, 930.00).
test.skip(
  process.env["E2E_BASE_URL"] !== undefined,
  "the import ledgers exist only in the suite's own stack",
);
test.use({
  baseURL: "http://localhost:4193",
  extraHTTPHeaders: { "x-forwarded-for": "10.1.0.21" },
});

test("TC-E2E-021 FR-MGT-07#4 FR-SET-07#1 NFR-PRIV-01#2 a new user answers the charity question, adds a card and imports a first file", async ({
  page,
}, testInfo) => {
  // The first attempt leaves its answer and its cards behind, so a retry is another new user.
  await signInAs(page, testInfo.retry === 0 ? "spouse" : "newcomer");
  await expect(page.getByTestId("overview-title")).toBeVisible();

  // Asked once whether to track charity: "no" removes the question for good and leaves no charity figure. The menu
  // is drawn only after the answer about the session, which holds the choice (apps/web/test/charity-choice.test.tsx).
  await page.getByTestId("charity-no").click();
  await expect(page.getByTestId("charity-question")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("nav-settings")).toBeVisible();
  await expect(page.getByTestId("dashboard-empty")).toBeVisible();
  await expect(page.getByTestId("charity-question")).toHaveCount(0);
  await expect(page.getByTestId("nav-charity")).toHaveCount(0);
  await expect(page.getByTestId("charity-widget")).toHaveCount(0);
  await page.goto("/import?lng=en");
  await chooseFile(page, "first.csv", fixture("imp-ovl-1.csv"));
  await page.getByRole("radio", { name: /^Cal\b/ }).check();

  // No card yet: the form is right here, and a card number is not a nickname.
  const form = page.getByTestId("add-account");
  await expect(form).toBeVisible();
  await form.getByTestId("add-account-name").fill("0000 0000 0000");
  await form.getByTestId("add-account-save").click();
  await expect(form.getByTestId("add-account-error")).toHaveText(
    "The nickname looks like a card or account number. Write a name without the number.",
  );
  await form.getByTestId("add-account-name").fill("My card");
  await form.getByTestId("add-account-save").click();

  // The new card is chosen and so is the file. The first user's import of the same file makes no row a duplicate.
  await expect(page.getByTestId("import-account")).toHaveValue("My card");
  await expect(page.getByTestId("import-file-name")).toHaveText("Selected file: first.csv");
  await page.getByTestId("import-continue").click();
  await expectSummary(page, { new: 10, duplicate: 0, unparseable: 0 });
  await page.getByTestId("import-confirm").click();
  await expect(page.getByTestId("import-report-counts")).toHaveText(
    "Added 10 · skipped 0 duplicates · not read 0",
  );
  await page.goto("/?lng=en&mode=month&from=2026-03-01&to=2026-03-31");
  await expect(page.getByTestId("tile-expenses-value")).toHaveText("930.00");

  // The settings page adds one too, for any provider.
  await page.goto("/settings?lng=en");
  await page.getByTestId("add-account-provider").click();
  await page.getByRole("option", { name: "Max", exact: true }).click();
  await page.getByTestId("add-account-name").fill("Second card");
  await page.getByTestId("add-account-save").click();
  await expect(page.getByTestId("add-account-message")).toContainText("Second card");
  await expect(page.getByTestId("balance-row")).toHaveCount(2);
  await expect(page.getByTestId("balance-row").filter({ hasText: "My card" })).toHaveCount(1);

  // The choice can change at any time: the charity screen appears.
  // The switch moves once the server has saved the choice.
  await page.getByRole("switch", { name: "Show the charity screen and figures" }).click();
  await expect(page.getByTestId("setting-charity")).toBeChecked();
  await expect(page.getByTestId("extra-percent-input")).toHaveValue("0");
  await page.getByTestId("nav-charity").click();
  await expect(page).toHaveURL(/\/charity/);
  await expect(page.getByTestId("charity-off")).toHaveCount(0);
});
