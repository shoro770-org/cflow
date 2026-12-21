import { expect, test } from "@playwright/test";
import { chooseCal, chooseFile, expectSummary, fixture } from "../support/import.js";
import { signInAs } from "../support/sign-in.js";

// TC-E2E-004 on its own ledger (port 4186, e2e/support/launch.ts): an empty Cal account "cal-bad". Expected
// results come from the case and docs/qa/fixtures/README.md section 6 (imp-bad), never from the code under
// test. The files carry a canary name: no message may repeat it, nor any content of a refused row.
test.skip(
  process.env["E2E_BASE_URL"] !== undefined,
  "the import ledgers exist only in the suite's own stack",
);
test.use({ baseURL: "http://localhost:4186", extraHTTPHeaders: { "x-forwarded-for": "10.1.0.7" } });

const CANARY = "canary-name-7Q42";

/**
 * A Cal-style file whose first data row is UTF-8 Hebrew and second Windows-1255 Hebrew: two encodings in one file.
 * The letters are written as bytes (alef, bet), so no Hebrew text sits in this source file.
 */
function mixedFile(): Buffer {
  const ascii = (text: string) => Buffer.from(text, "latin1");
  return Buffer.concat([
    ascii("TxnDate,Merchant,ChargeAmount,CardLabel\n05/03/2026,"),
    Buffer.from([0xd7, 0x90, 0xd7, 0x91]), // UTF-8
    ascii(",10.00,CARD-A\n06/03/2026,"),
    Buffer.from([0xe0, 0xe1]), // Windows-1255
    ascii(",20.00,CARD-A\n"),
  ]);
}

test("TC-E2E-004 FR-IMP-09#1 FR-IMP-11#1 NFR-SEC-03#1 a bad file is refused and nothing stays", async ({
  page,
}) => {
  await signInAs(page, "owner");
  await expect(page.getByTestId("overview-title")).toBeVisible();
  await page.goto("/import?lng=en");
  const error = page.getByTestId("import-error");

  // An empty file and a mixed-encoding file: a clear message naming the problem class, without the file name.
  await chooseFile(page, `${CANARY}-empty.csv`, Buffer.alloc(0));
  await chooseCal(page, "cal-bad");
  await page.getByTestId("import-continue").click();
  await expect(error).toHaveText("The file is empty.");

  await chooseFile(page, `${CANARY}-mixed.csv`, mixedFile());
  await page.getByTestId("import-continue").click();
  await expect(error).toHaveText("The file text encoding could not be read.");
  await expect(error).not.toContainText(CANARY);

  // imp-bad: 3 valid rows, 5 unreadable with their line and a reason, no content of the refused rows.
  await chooseFile(page, `${CANARY}-bad.csv`, fixture("imp-bad.csv"));
  await page.getByTestId("import-continue").click();
  await expectSummary(page, { new: 3, duplicate: 0, unparseable: 5 });
  await page.getByRole("tab", { name: "Not read" }).click();
  const unread = page.getByTestId("import-unparseable").locator("tbody tr");
  await expect(unread).toHaveCount(5);
  const reasons: Record<string, string> = {
    "3": "Invalid date",
    "4": "Amount is missing or not a number",
    "5": "Description is missing",
    "7": "Required columns are missing in the row",
    "8": "Invalid date",
  };
  for (const [index, [line, reason]] of Object.entries(reasons).entries()) {
    await expect(unread.nth(index).locator("td").nth(0)).toHaveText(line);
    await expect(unread.nth(index).locator("td").nth(1)).toHaveText(reason);
  }
  const preview = page.getByTestId("import-preview");
  for (const leaked of [CANARY, "31/02/2026", "abc", "2026-03-11"]) {
    await expect(preview).not.toContainText(leaked);
  }

  // The 3 valid rows import; the report keeps the 5 lines and still shows neither name nor content.
  await page.getByTestId("import-confirm").click();
  await expect(page.getByTestId("import-report-counts")).toHaveText(
    "Added 3 · skipped 0 duplicates · not read 5",
  );
  const screen = page.getByTestId("import-page");
  for (const leaked of [CANARY, "31/02/2026", "abc", "2026-03-11"]) {
    await expect(screen).not.toContainText(leaked);
  }
  await page.goto("/transactions?lng=en&mode=month&from=2026-03-01&to=2026-03-31");
  await expect(page.getByTestId("table-footer")).toContainText("3 rows");
  await expect(page.getByTestId("table-footer")).toContainText("net expenses 95.00");
});
