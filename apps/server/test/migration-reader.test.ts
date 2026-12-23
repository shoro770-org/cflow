import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse as parseCsv } from "csv-parse/sync";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { readLegacySheet } from "../src/migration/legacy-reader.js";

// M8-01 legacy sheet reader. Invented rows in the structure of the real sheet (docs/architecture/migration-spec.md
// section 2.1); the Hebrew words come from the fixture file, never from this file.

const fixture = (name: string): Buffer =>
  readFileSync(fileURLToPath(new URL(`../../../docs/qa/fixtures/${name}`, import.meta.url)));

// Each reading boots a worker thread with the tsx loader (ADR 0006): seconds, when CI runs other files in parallel.
describe("legacy sheet reader", { timeout: 60_000 }, () => {
  it("TC-MIG-019 sheet quirks are read, rows outside the year are counted, unreadable rows are listed", async () => {
    const read = await readLegacySheet(fixture("legacy-sheet-mini.csv"), "csv");

    // Readable rows of 2026, in sheet order (line numbers are physical lines).
    expect(
      read.rows.map((r) => [r.line, r.originalDate, r.direction, r.amountMinor, r.description]),
    ).toEqual([
      [3, "2026-01-01", "debit", 28440n, "Alpha Market"],
      [4, "2026-01-03", "debit", 118575n, "Card bill Cal Jan"],
      [5, "2026-01-04", "debit", 12000n, "Gamma Pharmacy"],
      [6, "2026-01-05", "credit", 1500000n, "Employer Payroll Alpha"],
      [9, "2026-02-14", "credit", 3500n, "Gamma Pharmacy"],
      [10, "2026-02-20", "debit", 7700n, "Mystery Kiosk Kappa"],
      [11, "2026-02-22", "debit", 0n, "Zero Row"],
      [18, "2026-04-15", "debit", 5000n, "Alpha Market"],
    ]);

    // Direction comes only from the expense/income word; the credit refund row stays a credit (D-129).
    expect(read.rows[4]?.notes).toBe("refund");
    expect(read.rows[2]?.notes).toBe("hand typed");
    expect(read.rows[3]?.maaserFlag).toBe(true);
    expect(read.rows[0]?.maaserFlag).toBe(false);
    // An empty category cell stays empty (unclassified, decided later).
    expect(read.rows[5]?.categoryName).toBeNull();

    // Outside the year: counted by month, not imported (D-011).
    expect(read.outsideYear).toEqual({ "2025-02": 1, "2025-12": 1, "2027-01": 1 });

    // Blank line and repeated header are skipped lines; unreadable rows carry a line and a code only.
    expect(read.skippedLines).toEqual([
      { line: 7, code: "blank_line" },
      { line: 8, code: "repeated_header" },
    ]);
    expect(read.errors).toEqual([
      { line: 12, code: "date_invalid" },
      { line: 13, code: "amount_precision" },
      { line: 14, code: "direction_invalid" },
      { line: 15, code: "flag_invalid" },
    ]);
    expect(read.rowsRead).toBe(15);
    expect(read.sources.map((s) => s.rows)).toEqual([6, 2]);
    expect(read.sources.map((s) => s.rows).reduce((a, b) => a + b, 0)).toBe(read.rows.length);

    // The same sheet as a workbook (date cells, number amounts) reads like the csv.
    const records = parseCsv(fixture("legacy-sheet-mini.csv").toString("utf8"), {
      relax_column_count: true,
    }) as string[][];
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("data");
    records.forEach((record, index) => {
      const date = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(record[1] ?? "");
      const amount = /^\u20AA([\d,]+(?:\.\d+)?)$/u.exec(record[2] ?? "");
      sheet.addRow(
        record.map((value, column) => {
          if (index > 0 && column === 1 && date !== null) {
            const day = new Date(Date.UTC(Number(date[3]), Number(date[2]) - 1, Number(date[1])));
            // An impossible date stays text, as a hand-typed cell would.
            return day.getUTCDate() === Number(date[1]) ? day : value;
          }
          if (index > 0 && column === 2 && amount !== null) {
            return Number((amount[1] ?? "").replaceAll(",", ""));
          }
          return value === "" ? null : value;
        }),
      );
    });
    const bytes = new Uint8Array(await workbook.xlsx.writeBuffer());
    const fromCsv = await readLegacySheet(fixture("legacy-sheet-mini.csv"), "csv");
    const fromXlsx = await readLegacySheet(bytes, "xlsx");
    expect(fromXlsx.rows.map((r) => ({ ...r, line: 0 }))).toEqual(
      fromCsv.rows.map((r) => ({ ...r, line: 0 })),
    );
    expect(fromXlsx.outsideYear).toEqual(fromCsv.outsideYear);
    expect(fromXlsx.errors.map((e) => e.code)).toEqual([
      "date_invalid",
      "amount_precision",
      "direction_invalid",
      "flag_invalid",
    ]);
  });
});
