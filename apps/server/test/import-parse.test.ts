import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";
import { unzipSync, zipSync } from "fflate";
import iconv from "iconv-lite";
import { describe, expect, it } from "vitest";
import {
  decodeCsv,
  FileError,
  MAX_TEMPLATE,
  parseCore,
  parseTables,
  parseUpload,
  type ParseResult,
  validateTemplate,
} from "../src/import/index.js";
import { safeArchive } from "../src/import/file-check.js";

// Synthetic data only: the fixtures under docs/qa/fixtures are invented.
const fixture = (name: string): Buffer =>
  readFileSync(fileURLToPath(new URL(`../../../docs/qa/fixtures/${name}.csv`, import.meta.url)));

const cal = {
  provider: "cal-style",
  kind: "card",
  delimiter: ",",
  header: { marker: "TxnDate" },
  dateFormat: "DD/MM/YYYY",
  columns: {
    date: "TxnDate",
    description: "Merchant",
    amount: "ChargeAmount",
    account: "CardLabel",
  },
};
const discount = {
  provider: "discount-style",
  kind: "bank",
  header: { line: 4, marker: "Date" },
  dateFormat: "MM/DD/YYYY",
  columns: {
    date: "Date",
    description: "Details",
    reference: "Reference",
    debit: "Debit",
    credit: "Credit",
  },
  accountFromPreamble: { line: 2, pattern: "Account: (\\S+)" },
};
const isracard = {
  provider: "isracard-style",
  kind: "card",
  header: { marker: "Purchase date" },
  footer: { stopOnEmptyRow: true, afterStop: "ignore" },
  dateFormat: "DD.MM.YY",
  columns: {
    date: "Purchase date",
    description: "Business name",
    amount: "Charge amount",
    reference: "Voucher number",
  },
  accountFromPreamble: { line: 2, pattern: " - (\\d{4})" },
};
const install = {
  provider: "install-style",
  kind: "card",
  header: { marker: "PurchaseDate" },
  dateFormat: "DD/MM/YYYY",
  columns: {
    date: "PurchaseDate",
    description: "Business",
    amount: "ChargeAmount",
    billingDate: "BillingDate",
    installmentNo: "InstNo",
    installmentTotal: "InstTotal",
    account: "CardLabel",
  },
};
const simple = (dateFormat: string, extra: object = {}) => ({
  provider: "t",
  kind: "card",
  header: { line: 1, marker: "D" },
  dateFormat,
  columns: { date: "D", description: "Desc", amount: "Amt" },
  ...extra,
});

const json = (value: unknown): string =>
  JSON.stringify(value, (_key, item: unknown) =>
    typeof item === "bigint" ? item.toString() : item,
  );
const run = (bytes: Buffer | string, template: object, extension = "csv"): Promise<ParseResult> =>
  parseCore({ bytes: typeof bytes === "string" ? Buffer.from(bytes) : bytes, extension, template });
const one = async (date: string, template: object) => {
  const result = await run(`D,Desc,Amt\n${date},x,1.00\n`, template);
  return result.rows[0]?.originalDate ?? result.errors[0]?.code;
};
const amountOf = async (text: string, tpl: object = simple("DD/MM/YYYY")) => {
  const result = await run(`D,Desc,Amt\n01/01/2026,x,"${text}"\n`, tpl);
  const row = result.rows[0];
  return row !== undefined
    ? `${row.direction}:${row.amountMinor}`
    : (result.errors[0]?.code ?? "none");
};

async function xlsxBytes(rows: unknown[][], sheetCount = 1): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  for (let s = 0; s < sheetCount; s += 1) {
    const sheet = workbook.addWorksheet(`S${s}`);
    rows.forEach((row) => sheet.addRow(row));
  }
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

/** The workbook with one part more: `size` bytes, of which its directory names only `declared`. */
function forged(workbook: Buffer, name: string, size: number, declared: number): Buffer {
  const parts = { ...unzipSync(workbook), [name]: Buffer.alloc(size, "a") };
  const bytes = Buffer.from(zipSync(parts));
  // The uncompressed size stands 24 bytes into the entry of the directory, whose name starts at byte 46.
  bytes.writeUInt32LE(declared, bytes.lastIndexOf(name) - 46 + 24);
  return bytes;
}

describe("import parsing", () => {
  it("TC-IMP-008 parsing vectors per provider (dates, signs, preamble, numbers)", async () => {
    // d1, d2: the same text is a different date under MM/DD and DD/MM templates
    const mmdd = simple("MM/DD/YYYY");
    expect([
      await one("03/04/2026", mmdd),
      await one("03/05/2026", mmdd),
      await one("03/14/2026", mmdd),
      await one("04/02/2026", mmdd),
    ]).toEqual(["2026-03-04", "2026-03-05", "2026-03-14", "2026-04-02"]);
    expect(await one("04/03/2026", simple("DD/MM/YYYY"))).toBe("2026-03-04");
    expect(await one("04/03/2026", mmdd)).toBe("2026-04-03");
    // d3, d4 (Isracard dd.mm.yy)
    const dots = simple("DD.MM.YY");
    expect([await one("12.03.26", dots), await one("29.02.28", dots)]).toEqual([
      "2026-03-12",
      "2028-02-29",
    ]);
    expect([
      await one("31.02.26", dots),
      await one("12.13.26", dots),
      await one("12.03.2026", dots),
      await one("12/03/26", dots),
      await one("2026-03-12", dots),
    ]).toEqual([
      "date_invalid",
      "date_invalid",
      "date_pattern_mismatch",
      "date_pattern_mismatch",
      "date_pattern_mismatch",
    ]);
    // d5, d6 (Max dd-mm-yyyy)
    const dashes = simple("DD-MM-YYYY");
    expect([await one("12-03-2026", dashes), await one("29-02-2028", dashes)]).toEqual([
      "2026-03-12",
      "2028-02-29",
    ]);
    expect([
      await one("12-03-26", dashes),
      await one("12.03.2026", dashes),
      await one("2026-03-12", dashes),
      await one("29-02-2026", dashes),
    ]).toEqual([
      "date_pattern_mismatch",
      "date_pattern_mismatch",
      "date_pattern_mismatch",
      "date_invalid",
    ]);
    // d7: two-digit years follow the base written in the template
    expect(await one("12.03.26", simple("DD.MM.YY", { twoDigitYearBase: 1900 }))).toBe(
      "1926-03-12",
    );
    // d9
    const slashes = simple("DD/MM/YYYY");
    expect([
      await one("29/02/2026", slashes),
      await one("00/01/2026", slashes),
      await one("32/01/2026", slashes),
      await one("29/02/2028", slashes),
      await one("1/1/2026", slashes),
      await one("2026-03-11", slashes),
      await one("05/03/26", slashes),
    ]).toEqual([
      "date_invalid",
      "date_invalid",
      "date_invalid",
      "2028-02-29",
      "date_pattern_mismatch",
      "date_pattern_mismatch",
      "date_pattern_mismatch",
    ]);
    expect(await one("1/1/2026", simple("D/M/YYYY"))).toBe("2026-01-01");
    // d8: card purchase date is the original date, never the billing date
    const m1 = await run(fixture("imp-install2-m1"), install);
    expect(m1.rows.map((r) => [r.originalDate, r.billingDate])).toEqual([
      ["2026-01-10", "2026-02-02"],
      ["2026-01-12", "2026-02-02"],
      ["2026-02-05", "2026-03-02"],
    ]);
    // s1, s2: card amount sign
    const calA = await run(fixture("imp-cal-a"), cal);
    expect(calA.errors).toEqual([]);
    expect(calA.rows[0]).toMatchObject({ direction: "debit", amountMinor: 42050n });
    expect(calA.rows[4]).toMatchObject({ direction: "credit", amountMinor: 3500n });
    // s3 and p1: Discount debit/credit columns, preamble, physical line numbers
    const disc = await run(fixture("imp-discount-a"), discount);
    expect(disc.errors).toEqual([]);
    expect(disc.rows).toHaveLength(8);
    expect(disc.rows[0]).toMatchObject({
      line: 5,
      direction: "credit",
      amountMinor: 800000n,
      originalDate: "2026-03-04",
      account: "disc-main",
    });
    expect(disc.rows[1]).toMatchObject({
      direction: "debit",
      amountMinor: 30000n,
      originalDate: "2026-03-05",
    });
    expect(disc.rows[5]).toMatchObject({ line: 10, direction: "debit", amountMinor: 123450n });
    // Max: footer stop, per-row card digits; Isracard: preamble digits, footer ignored
    const mx = await run(fixture("imp-max-real"), MAX_TEMPLATE);
    expect(mx.errors).toEqual([]);
    expect(
      mx.rows.map((r) => [r.line, r.originalDate, r.billingDate, r.account, r.amountMinor]),
    ).toEqual([
      [5, "2026-03-12", "2026-04-02", "0001", 12350n],
      [6, "2026-03-13", "2026-04-02", "0002", 25000n],
      [7, "2026-03-20", "2026-04-02", "0001", 6000n],
    ]);
    // Max: no installment, no reference, the provider category in no field, a verified type has no warning
    for (const row of mx.rows) {
      expect(row).toMatchObject({
        direction: "debit",
        reference: null,
        installmentNo: null,
        extras: {},
        warnings: [],
      });
    }
    expect(json(mx)).not.toContain("provider");
    // Max: a transaction type other than "regular" is imported as a normal row with a warning and its value
    const unusual = await run(
      fixture("imp-max-real").toString().replace("0001,regular,123.50", "0001,payments,123.50"),
      MAX_TEMPLATE,
    );
    expect(unusual.errors).toEqual([]);
    expect(unusual.rows[0]).toMatchObject({
      direction: "debit",
      amountMinor: 12350n,
      warnings: ["unknown_transaction_type"],
      extras: { transactionType: "payments" },
    });
    expect(unusual.rows[1]?.warnings).toEqual([]);
    const isr = await run(fixture("imp-isracard-real"), isracard);
    expect(isr.errors).toEqual([]);
    expect(isr.rows).toHaveLength(4);
    expect(isr.rows[0]).toMatchObject({
      account: "0001",
      originalDate: "2026-03-12",
      amountMinor: 12350n,
    });
    expect(json(isr)).not.toContain("HOLDER-NAME-CANARY");
    // n1, n2
    expect([
      await amountOf("1,234.50"),
      await amountOf("420.5"),
      await amountOf(" 12.30 "),
    ]).toEqual(["debit:123450", "debit:42050", "debit:1230"]);
    expect([
      await amountOf("9,999,999.99"),
      await amountOf("99,999,999.99"),
      await amountOf("100,000,000.00"),
      await amountOf("0.01"),
      await amountOf("1e3"),
    ]).toEqual([
      "debit:999999999",
      "debit:9999999999",
      "amount_too_large",
      "debit:1",
      "amount_not_a_number",
    ]);
    const xlsx = await run(
      await xlsxBytes([
        ["D", "Desc", "Amt"],
        ["01/01/2026", "x", 1234.5],
      ]),
      simple("DD/MM/YYYY"),
      "xlsx",
    );
    expect(xlsx.rows[0]?.amountMinor).toBe(123450n);
    // xlsx real date cells are read without a time-zone shift
    const dated = await run(
      await xlsxBytes([
        ["D", "Desc", "Amt"],
        [new Date(Date.UTC(2026, 2, 4)), "x", 1],
      ]),
      simple("DD/MM/YYYY"),
      "xlsx",
    );
    expect(dated.rows[0]?.originalDate).toBe("2026-03-04");
    // zero amount (D-088): kept, direction of a positive amount, noted
    const zero = await run(
      "D,Desc,Amt\n01/01/2026,x,-0.00\n",
      simple("DD/MM/YYYY", { signConvention: "positive_is_credit" }),
    );
    expect(zero.rows[0]).toMatchObject({
      direction: "credit",
      amountMinor: 0n,
      notes: ["zero_amount"],
    });
  });

  it("TC-IMP-077 floating-point noise in a number cell is normalized with a warning; text never is", async () => {
    const bytes = await xlsxBytes([
      ["D", "Desc", "Amt"],
      ["01/01/2026", "a", 123.5],
      ["01/01/2026", "b", 1.999 * 10],
      ["01/01/2026", "c", 0.1 + 0.2],
      ["01/01/2026", "d", 12.345],
      ["01/01/2026", "e", 12.3400005],
      ["01/01/2026", "f", 4.35 * 100],
    ]);
    const result = await run(bytes, simple("DD/MM/YYYY"), "xlsx");
    expect(result.rows.map((r) => [r.amountMinor, r.warnings])).toEqual([
      [12350n, []],
      [1999n, ["float_noise_normalized"]],
      [30n, ["float_noise_normalized"]],
      [1234n, ["float_noise_normalized"]],
      [43500n, ["float_noise_normalized"]],
    ]);
    expect(result.errors.map((e) => [e.line, e.code])).toEqual([[5, "amount_precision"]]);
    expect([await amountOf("0.30000000000000004"), await amountOf("12.345")]).toEqual([
      "amount_precision",
      "amount_precision",
    ]);
  });

  it("TC-IMP-015 CSV encoding is detected by fixed rules", async () => {
    const text = fixture("imp-credits-bank").toString("utf8");
    const body = Buffer.from(text);
    const copies = [
      Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), body]),
      Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, "utf16le")]),
      body,
      iconv.encode(text, "windows-1255"),
    ];
    for (const copy of copies) expect(decodeCsv(copy)).toBe(text);
    const ascii = Buffer.from("a,b\n1,2\n");
    expect(decodeCsv(ascii)).toBe("a,b\n1,2\n");
    const lines = text.split("\n");
    const half = Buffer.concat([
      Buffer.from(lines.slice(0, 3).join("\n") + "\n"),
      iconv.encode(lines.slice(3).join("\n"), "windows-1255"),
    ]);
    expect(() => decodeCsv(half)).toThrowError(
      expect.objectContaining({ code: "invalid_encoding" }),
    );
    const undefinedByte = Buffer.concat([
      iconv.encode("a,", "windows-1255"),
      Buffer.from([0xe9, 0xd9]),
      Buffer.from("\n"),
    ]);
    expect(() => decodeCsv(undefinedByte)).toThrowError(
      expect.objectContaining({ code: "invalid_encoding" }),
    );
    const tpl = {
      provider: "t",
      kind: "bank",
      header: { marker: "Date" },
      dateFormat: "DD/MM/YYYY",
      columns: { date: "Date", description: "Description", debit: "Debit", credit: "Credit" },
    };
    const results = await Promise.all(copies.map((copy) => run(copy, tpl)));
    const first = json(results[0]);
    expect(results[0]?.rows).toHaveLength(6);
    expect(results[0]?.rows[1]?.description).toBe(lines[2]?.split(",")[1]);
    for (const result of results) expect(json(result)).toBe(first);
  });

  it("TC-IMP-030 bad rows are reported by line and reason; good rows still import (parse level)", async () => {
    const bad = await run(fixture("imp-bad"), cal);
    expect(bad.rows.map((r) => r.description)).toEqual([
      "Alpha Market",
      "Gamma Pharmacy",
      "Parking Iota",
    ]);
    expect(bad.errors).toEqual([
      { line: 3, code: "date_invalid" },
      { line: 4, code: "amount_not_a_number" },
      { line: 5, code: "description_empty" },
      { line: 7, code: "missing_columns" },
      { line: 8, code: "date_pattern_mismatch" },
    ]);
    const precision = await run(fixture("imp-precision"), cal);
    expect(precision.rows.map((r) => [r.line, r.amountMinor])).toEqual([
      [2, 1230n],
      [4, 1235n],
      [5, 123450n],
    ]);
    expect(precision.errors).toEqual([{ line: 3, code: "amount_precision" }]);
    // Max: a charge currency other than the shekel is reported by line; the other rows import
    const foreign = await run(
      fixture("imp-max-real").toString().replace("250.00,\u20aa", "250.00,USD"),
      MAX_TEMPLATE,
    );
    expect(foreign.rows.map((r) => r.line)).toEqual([5, 7]);
    expect(foreign.errors).toEqual([{ line: 6, code: "charge_currency_not_shekel" }]);
    // e: header-only parses to zero rows; an empty file and an empty sheet are refused as a whole
    expect(await run("TxnDate,Merchant,ChargeAmount,CardLabel\n", cal)).toEqual({
      rows: [],
      errors: [],
    });
    await expect(run(Buffer.alloc(0), cal)).rejects.toMatchObject({ code: "empty_file" });
    await expect(run(await xlsxBytes([]), cal, "xlsx")).rejects.toMatchObject({
      code: "header_not_found",
    });
    // f: odd text is kept exactly as written; a quoted newline does not shift later line numbers
    const odd =
      'TxnDate,Merchant,ChargeAmount,CardLabel\n01/01/2026,"a\nb 😀 \u202e\u200b\t",1.00,C\n02/01/2026,z,x,C\n';
    const result = await run(odd, cal);
    expect(result.rows[0]?.description).toBe("a\nb 😀 \u202e\u200b\t");
    expect(result.errors).toEqual([{ line: 4, code: "amount_not_a_number" }]);
  });

  it("TC-IMP-057 template validation (schema part): an invalid template is refused", () => {
    const base = {
      provider: "t",
      kind: "card",
      header: { line: 4, marker: "D" },
      dateFormat: "DD-MM-YYYY",
      columns: { date: "D", description: "Desc", amount: "Amt" },
    };
    const bad = (patch: object) => {
      expect(() => validateTemplate({ ...base, ...patch })).toThrowError(
        expect.objectContaining({ code: "template_invalid" }),
      );
    };
    expect(validateTemplate(base).footer).toMatchObject({ stopMarkers: [], afterStop: "report" });
    // date patterns: empty, no date tokens, a repeated or missing part, letters as separators
    for (const dateFormat of ["", "text", "DD-MM", "DD-DD-YYYY", "DDxMMxYYYY", "YYYY-MM-DD-YY"]) {
      bad({ dateFormat });
    }
    bad({ billingDateFormat: "not a date" });
    // a card template dated by the billing date column
    bad({ columns: { ...base.columns, billingDate: "D" } });
    // two fields on one column label; a missing amount definition; half an installment pair
    bad({ columns: { ...base.columns, description: "D" } });
    bad({ columns: { date: "D", description: "Desc" } });
    bad({ columns: { ...base.columns, installmentNo: "No" } });
    // header rule needs a line or a marker; the card digits come from one preamble line above the header
    bad({ header: {} });
    bad({ header: { line: 0, marker: "D" } });
    bad({ accountFromPreamble: { line: 2, pattern: "(" } });
    bad({ accountFromPreamble: { line: 2, pattern: "\\d{4}" } });
    bad({ accountFromPreamble: { line: 2, pattern: "(\\d)(\\d{3})" } });
    bad({ accountFromPreamble: { line: 4, pattern: "(\\d{4})" } });
    expect(
      validateTemplate({ ...base, accountFromPreamble: { line: 2, pattern: "- (\\d{4})" } })
        .accountFromPreamble,
    ).toBeDefined();
    // footer rules: empty marker; currency and type rules need their column
    bad({ footer: { stopMarkers: [""] } });
    bad({ chargeCurrency: "\u20aa" });
    bad({ columns: { ...base.columns, chargeCurrency: "Cur" } });
    bad({ knownTransactionTypes: ["regular"] });
    // the shipped Max template is itself valid
    expect(MAX_TEMPLATE.columns.chargeCurrency).toBe("Charge currency");
  });

  it("TC-IMP-061 installment and billing fields are parsed as typed fields (parse level)", async () => {
    const m1 = await run(fixture("imp-install2-m1"), install);
    expect(m1.rows[0]).toMatchObject({
      originalDate: "2026-01-10",
      billingDate: "2026-02-02",
      installmentNo: 1,
      installmentTotal: 3,
      amountMinor: 10000n,
    });
    expect(m1.rows[1]).toMatchObject({ installmentNo: null, installmentTotal: null });
    const m3 = await run(fixture("imp-install2-m3"), install);
    expect(m3.rows[0]).toMatchObject({ installmentNo: 3, installmentTotal: 3, billingDate: null });
    const broken = await run(
      "PurchaseDate,Business,ChargeAmount,BillingDate,InstNo,InstTotal,CardLabel\n01/01/2026,x,1.00,,4,3,C\n01/01/2026,x,1.00,32/01/2026,,,C\n",
      install,
    );
    expect(broken.errors).toEqual([
      { line: 2, code: "installment_invalid" },
      { line: 3, code: "billing_date_invalid" },
    ]);
  });

  it("TC-IMP-081 a file in another layout than the template is reported, not mis-parsed (parse level)", async () => {
    const calText = fixture("imp-cal-a").toString();
    // wrong delimiter: reported, no row read as one wide cell
    await expect(run(calText.replaceAll(",", ";"), cal)).rejects.toMatchObject({
      code: "header_not_found",
    });
    // missing and repeated mapped column: file-level, naming the template column, no partial parse
    await expect(run(calText.replace("ChargeAmount", "Other"), cal)).rejects.toMatchObject({
      code: "column_missing",
      column: "ChargeAmount",
    });
    await expect(run(calText.replace("CardLabel", "Merchant"), cal)).rejects.toMatchObject({
      code: "column_repeated",
      column: "Merchant",
    });
    // a moved column fails the header check, naming the template column; nothing is parsed
    await expect(
      run("TxnDate,ChargeAmount,Merchant,CardLabel\n05/03/2026,420.50,Alpha Market,C\n", cal),
    ).rejects.toMatchObject({ code: "column_moved", column: "ChargeAmount" });
    // extra preamble line: found by marker; a fixed header line then fails before anything is read
    const isrText = fixture("imp-isracard-real").toString();
    expect((await run(`extra line\n${isrText}`, isracard)).rows).toHaveLength(4);
    await expect(
      run(`extra line\n${isrText}`, { ...isracard, header: { line: 8, marker: "Purchase date" } }),
    ).rejects.toMatchObject({ code: "header_not_found" });
    await expect(run(isrText.replace("Purchase date", "Changed"), isracard)).rejects.toMatchObject({
      code: "header_not_found",
    });
    // no footer is fine; text after the data is reported by line
    expect((await run(isrText.slice(0, isrText.indexOf("Terms apply")), isracard)).errors).toEqual(
      [],
    );
    const after = await run(fixture("imp-max-real").toString() + "Late text,1\n", MAX_TEMPLATE);
    expect(after.errors).toEqual([{ line: 9, code: "text_after_data" }]);
    expect(after.rows).toHaveLength(3);
    // an appended block of another provider is reported row by row; valid rows import
    const mixed = await run(
      calText + "Date,Details,Reference,Debit,Credit,Balance\n03/04/2026,Employer,R1,,8000.00,1\n",
      cal,
    );
    expect(mixed.rows).toHaveLength(8);
    expect(mixed.errors.map((e) => e.line)).toEqual([10, 11]);
    // reversed signs are not detectable at parse level: the preview shows the direction mix (later task)
  });

  it("TC-SEC-005 formula and markup text is kept as literal data and never evaluated (parse level)", async () => {
    const texts = [
      '=HYPERLINK("x","y")',
      "=1+1",
      "<script>x</script>",
      "<img src=x onerror=x>",
      "'); DROP TABLE x;--",
    ];
    const csv = [
      "TxnDate,Merchant,ChargeAmount,CardLabel",
      ...texts.map((t) => `01/01/2026,"${t.replaceAll('"', '""')}",1.00,C`),
    ].join("\n");
    expect((await run(csv, cal)).rows.map((r) => r.description)).toEqual(texts);
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet("S");
    sheet.addRow(["TxnDate", "Merchant", "ChargeAmount", "CardLabel"]);
    sheet.addRow(["01/01/2026", { formula: "1+1", result: 2 }, 1, "C"]);
    sheet.addRow(["01/01/2026", "=1+1", 1, "C"]);
    const result = await run(Buffer.from(await book.xlsx.writeBuffer()), cal, "xlsx");
    expect(result.rows.map((r) => r.description)).toEqual(["2", "=1+1"]);
  });

  it("TC-IMP-003 rejected uploads are refused in a worker with a code only; limits are exact", async () => {
    const refuse = async (bytes: Buffer, extension: string, limits = {}) => {
      const error = await parseUpload({ bytes, extension, template: cal, limits }).catch(
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(FileError);
      // the message is the bare code: no file name, content or path can reach a caller or a log
      expect((error as FileError).message).toBe((error as FileError).code);
      return (error as FileError).code;
    };
    expect(await refuse(Buffer.from("just text"), "txt")).toBe("unsupported_type");
    expect(await refuse(Buffer.from("%PDF-1.4 ..."), "csv")).toBe("unsupported_type");
    expect(await refuse(Buffer.from([0x4d, 0x5a, 0x90, 0, 3, 0, 0, 0]), "csv")).toBe(
      "unsupported_type",
    );
    expect(await refuse(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0]), "xlsx")).toBe(
      "unsupported_type",
    );
    expect(await refuse(await xlsxBytes([["a"]]), "csv")).toBe("unsupported_type");
    expect(await refuse(Buffer.alloc(0), "csv")).toBe("empty_file");
    expect(
      await refuse(Buffer.from("TxnDate,Merchant,ChargeAmount,CardLabel\n"), "csv", {
        parseTimeoutMs: 1,
      }),
    ).toBe("parse_timeout");

    // One stray value far down or far to the side: a tiny file, and a table of millions of cells.
    const stray = async (cell: string) => {
      const book = new ExcelJS.Workbook();
      const sheet = book.addWorksheet("S");
      sheet.addRow(["TxnDate", "Merchant", "ChargeAmount", "CardLabel"]);
      sheet.getCell(cell).value = 1;
      return Buffer.from(await book.xlsx.writeBuffer());
    };
    const wide = Buffer.from(`${"x,".repeat(200)}x\n`);
    for (const [bytes, extension, code] of [
      [await stray("A1048576"), "xlsx", "too_many_rows"],
      [await stray("XFD1048576"), "xlsx", "too_many_rows"],
      [await stray("XFD2"), "xlsx", "too_many_columns"],
      [wide, "csv", "too_many_columns"],
    ] as const) {
      expect(await refuse(bytes, extension)).toBe(code);
      // The legacy sheet goes through the same reading (migration-spec section 2).
      await expect(parseTables([{ bytes, extension }])).rejects.toMatchObject({ code });
    }
    // An archive is never unpacked beyond what it declares, and a part that was cut short is not read.
    const book = await xlsxBytes([["a"]]);
    const hidden = 100 * 1024 * 1024;
    const heavy = forged(book, "xl/more.bin", hidden, 1_000);
    expect(safeArchive(heavy).length).toBeLessThan(50_000);
    expect(await parseTables([{ bytes: heavy, extension: "xlsx" }])).toEqual([
      { rows: [["a"]], lines: [1] },
    ]);
    expect(await refuse(forged(book, "xl/more.xml", hidden, 1_000), "xlsx")).toBe("parse_failed");
    expect(await refuse(book, "xlsx", { maxUnzippedBytes: 1_000 })).toBe("too_large");

    const header = "TxnDate,Merchant,ChargeAmount,CardLabel\n";
    const rowsText = (n: number) => header + "05/03/2026,Alpha Market,1.00,C\n".repeat(n);
    const ok = await parseUpload({
      bytes: Buffer.from(rowsText(20_000)),
      extension: "csv",
      template: cal,
    });
    expect(ok.rows).toHaveLength(20_000);
    expect(await refuse(Buffer.from(rowsText(20_001)), "csv")).toBe("too_many_rows");
    const xlsxOk = await parseUpload({
      bytes: await xlsxBytes([
        ["TxnDate", "Merchant", "ChargeAmount", "CardLabel"],
        ...Array.from({ length: 20_000 }, () => ["05/03/2026", "Alpha Market", 1, "C"]),
      ]),
      extension: "xlsx",
      template: cal,
    });
    expect(xlsxOk.rows).toHaveLength(20_000);

    const limit = 10 * 1024 * 1024;
    const head = Buffer.from(header + "05/03/2026,");
    const tail = Buffer.from(",1.00,C\n");
    const padded = (size: number) =>
      Buffer.concat([head, Buffer.alloc(size - head.length - tail.length, 0x61), tail]);
    expect(padded(limit).length).toBe(limit);
    expect(
      (await parseUpload({ bytes: padded(limit), extension: "csv", template: cal })).rows,
    ).toHaveLength(1);
    expect(await refuse(padded(limit + 1), "csv")).toBe("too_large");
    expect(
      (await parseUpload({ bytes: Buffer.from(rowsText(3)), extension: "csv", template: cal }))
        .rows,
    ).toHaveLength(3);
  }, 120_000);
});
