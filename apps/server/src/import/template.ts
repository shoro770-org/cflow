import { z } from "zod";
import { parseAmountCell, parseDateCell } from "./cells.js";
import {
  FileError,
  type Cell,
  type ParseResult,
  type ParsedRow,
  type RawTable,
  type RowError,
  type RowErrorCode,
  type RowWarningCode,
} from "./types.js";

const label = z.string().min(1);

/** A date pattern names day, month and year once each (tokens DD, D, MM, M, YYYY, YY); anything else is a literal separator. */
function validDatePattern(pattern: string): boolean {
  const tokens = pattern.match(/YYYY|YY|DD|D|MM|M/g) ?? [];
  const kinds = tokens.map((token) => token[0]);
  const literals = pattern.replace(/YYYY|YY|DD|D|MM|M/g, "");
  return (
    kinds.length === 3 &&
    new Set(kinds).size === 3 &&
    !/[A-Za-z0-9]/.test(literals) &&
    !/[YDM]/.test(literals)
  );
}
const datePattern = label.refine(validDatePattern);

/** A preamble pattern is a regular expression with exactly one capture group (the card digits). */
function validAccountPattern(pattern: string): boolean {
  try {
    return new RegExp(`${pattern}|`).exec("")?.length === 2;
  } catch {
    return false;
  }
}

/** Template data (FR-IMP-03/04). Column values are the header labels of the provider's file. */
export const templateSchema = z
  .object({
    provider: label,
    kind: z.enum(["bank", "card"]),
    delimiter: z.enum([",", ";", "\t"]).optional(),
    /** A fixed physical line, or a marker: the text of a header cell that identifies the header row. */
    header: z
      .object({ line: z.number().int().min(1).optional(), marker: label.optional() })
      .refine((h) => h.line !== undefined || h.marker !== undefined),
    footer: z
      .object({
        stopOnEmptyRow: z.boolean().default(false),
        stopMarkers: z.array(label).default([]),
        /** What a non-empty row after the stop is: reported by line, or ignored (legal footer text). */
        afterStop: z.enum(["report", "ignore"]).default("report"),
      })
      .default({}),
    dateFormat: datePattern,
    billingDateFormat: datePattern.optional(),
    /** Two-digit years are read as base + yy (the pivot rule, written in the template). */
    twoDigitYearBase: z.number().int().default(2000),
    /** With one signed amount column: the direction of a positive amount (a zero takes it too). */
    signConvention: z
      .enum(["positive_is_debit", "positive_is_credit"])
      .default("positive_is_debit"),
    columns: z.object({
      date: label,
      description: label,
      amount: label.optional(),
      debit: label.optional(),
      credit: label.optional(),
      account: label.optional(),
      reference: label.optional(),
      billingDate: label.optional(),
      installmentNo: label.optional(),
      installmentTotal: label.optional(),
      /** Provider transaction type column; values outside `knownTransactionTypes` give a warning, never a guess. */
      transactionType: label.optional(),
      /** Charge currency column; a value other than `chargeCurrency` makes the row unparseable. */
      chargeCurrency: label.optional(),
      extras: z.record(label).default({}),
    }),
    /** Expected left-to-right order of the mapped columns (keys of `columns`); defaults to the declared key order. */
    columnOrder: z.array(label).optional(),
    /** Expected value of the charge currency column (the shekel sign for Max). */
    chargeCurrency: label.optional(),
    /** Transaction type values that are verified; any other value is imported as a normal row with a warning. */
    knownTransactionTypes: z.array(label).default([]),
    /** The card digits live in one named preamble line; no other preamble line is ever read. */
    accountFromPreamble: z
      .object({
        line: z.number().int().min(1),
        pattern: label.refine(validAccountPattern),
      })
      .optional(),
  })
  .refine(
    (t) =>
      (t.columns.amount !== undefined) !==
      (t.columns.debit !== undefined && t.columns.credit !== undefined),
  )
  .refine(
    (t) => (t.columns.installmentNo === undefined) === (t.columns.installmentTotal === undefined),
  )
  // A card template is dated by the purchase date, never by the billing date (D-047).
  .refine((t) => t.columns.billingDate === undefined || t.columns.billingDate !== t.columns.date)
  .refine((t) => (t.columns.chargeCurrency === undefined) === (t.chargeCurrency === undefined))
  .refine((t) => t.columns.transactionType !== undefined || t.knownTransactionTypes.length === 0)
  // The preamble line with the digits must lie above a fixed header line.
  .refine(
    (t) =>
      t.accountFromPreamble === undefined ||
      t.header.line === undefined ||
      t.accountFromPreamble.line < t.header.line,
  )
  // Two mapped fields on one column label would read one cell twice.
  .refine((t) => {
    const labels = [
      ...Object.entries(t.columns)
        .filter(([key]) => key !== "extras")
        .map(([, value]) => value as string | undefined),
      ...Object.values(t.columns.extras),
    ].filter((value): value is string => value !== undefined);
    return new Set(labels).size === labels.length;
  });

export type ImportTemplate = z.infer<typeof templateSchema>;

export function validateTemplate(input: unknown): ImportTemplate {
  const parsed = templateSchema.safeParse(input);
  if (!parsed.success) throw new FileError("template_invalid");
  const declared = (input as { columns?: Record<string, unknown> }).columns ?? {};
  return { ...parsed.data, columnOrder: parsed.data.columnOrder ?? Object.keys(declared) };
}

const blank = (cell: Cell | undefined): boolean =>
  cell === null || cell === undefined || (typeof cell === "string" && cell.trim() === "");
const rowBlank = (row: readonly Cell[]): boolean => row.every(blank);
const text = (cell: Cell | undefined): string =>
  cell === null || cell === undefined ? "" : cell instanceof Date ? "" : String(cell);

function findHeader(table: RawTable, template: ImportTemplate): number {
  const { line, marker } = template.header;
  const hasText = (row: readonly Cell[], wanted: string): boolean =>
    row.some((cell) => typeof cell === "string" && cell.trim() === wanted);
  if (line !== undefined) {
    const index = table.lines.indexOf(line);
    const row = table.rows[index];
    if (row === undefined || !hasText(row, marker ?? template.columns.date)) {
      throw new FileError("header_not_found");
    }
    return index;
  }
  const index = table.rows.findIndex((row) => hasText(row, marker as string));
  if (index < 0) throw new FileError("header_not_found");
  return index;
}

function columnIndex(header: readonly Cell[], wanted: string): number {
  const found = header.flatMap((cell, index) =>
    typeof cell === "string" && cell.trim() === wanted ? [index] : [],
  );
  if (found.length === 0) throw new FileError("column_missing", wanted);
  if (found.length > 1) throw new FileError("column_repeated", wanted);
  return found[0] as number;
}

function preambleAccount(
  table: RawTable,
  headerIndex: number,
  template: ImportTemplate,
): string | null {
  const spec = template.accountFromPreamble;
  if (spec === undefined) return null;
  const index = table.lines.indexOf(spec.line);
  if (index < 0 || index >= headerIndex) return null;
  const joined = (table.rows[index] ?? []).map((cell) => text(cell)).join(" ");
  return new RegExp(spec.pattern).exec(joined)?.[1] ?? null;
}

type Amount =
  | { ok: true; value: bigint; direction: "debit" | "credit"; noise: boolean }
  | { ok: false; code: RowErrorCode };

function readAmount(
  row: readonly Cell[],
  cols: Record<string, number>,
  template: ImportTemplate,
): Amount {
  if (cols["amount"] !== undefined) {
    const parsed = parseAmountCell(row[cols["amount"]] ?? null);
    if (!parsed.ok) return parsed;
    const negative = parsed.value < 0n;
    const positiveDirection = template.signConvention === "positive_is_debit" ? "debit" : "credit";
    const opposite = positiveDirection === "debit" ? "credit" : "debit";
    return {
      ok: true,
      value: negative ? -parsed.value : parsed.value,
      direction: negative ? opposite : positiveDirection,
      noise: parsed.noise,
    };
  }
  // Separate debit and credit columns: the filled column decides; a sign inside a column is ambiguous.
  const sides = (["debit", "credit"] as const).flatMap((direction) => {
    const cell = row[cols[direction] as number] ?? null;
    return blank(cell) ? [] : [{ direction, parsed: parseAmountCell(cell) }];
  });
  if (sides.length === 0) return { ok: false, code: "amount_not_a_number" };
  for (const side of sides) if (!side.parsed.ok) return side.parsed;
  const values = sides.map((side) => ({
    direction: side.direction,
    value: (side.parsed as { value: bigint }).value,
    noise: (side.parsed as { noise: boolean }).noise,
  }));
  if (values.some((v) => v.value < 0n)) return { ok: false, code: "amount_sign_ambiguous" };
  const nonZero = values.filter((v) => v.value !== 0n);
  if (nonZero.length > 1) return { ok: false, code: "amount_both_columns" };
  const chosen = nonZero[0] ?? { direction: "debit" as const, value: 0n, noise: false };
  return { ok: true, ...chosen };
}

function readInt(cell: Cell | undefined): number | null {
  if (typeof cell === "number") return Number.isInteger(cell) ? cell : null;
  const value = text(cell).trim();
  return /^\d{1,4}$/.test(value) ? Number(value) : null;
}

/** Template mapping engine: raw table to rows and row errors. File-level problems throw FileError. */
export function mapTable(
  table: RawTable,
  template: ImportTemplate,
  limits: { maxDataRows: number },
): ParseResult {
  const headerIndex = findHeader(table, template);
  const header = table.rows[headerIndex] as readonly Cell[];
  const c = template.columns;
  const cols: Record<string, number> = {
    date: columnIndex(header, c.date),
    description: columnIndex(header, c.description),
  };
  const optional = [
    "amount",
    "debit",
    "credit",
    "account",
    "reference",
    "billingDate",
    "installmentNo",
    "installmentTotal",
    "transactionType",
    "chargeCurrency",
  ] as const;
  for (const key of optional) {
    const wanted = c[key];
    if (wanted !== undefined) cols[key] = columnIndex(header, wanted);
  }
  const extraIndex = Object.entries(c.extras).map(
    ([name, wanted]) => [name, columnIndex(header, wanted)] as const,
  );
  // The header must match the template's expected order; a moved column is a layout change (TC-IMP-081).
  const labelOf = (key: string): string | undefined =>
    key === "extras" ? undefined : (c as Record<string, unknown>)[key]?.toString();
  const ordered = (template.columnOrder ?? Object.keys(c)).flatMap((key) => {
    if (key === "extras")
      return extraIndex.map(([name, index]) => [c.extras[name] as string, index] as const);
    const index = cols[key];
    const wanted = labelOf(key);
    return index === undefined || wanted === undefined ? [] : [[wanted, index] as const];
  });
  for (let k = 1; k < ordered.length; k += 1) {
    if (
      (ordered[k] as readonly [string, number])[1] <
      (ordered[k - 1] as readonly [string, number])[1]
    ) {
      throw new FileError("column_moved", (ordered[k] as readonly [string, number])[0]);
    }
  }
  const needed = Math.max(...Object.values(cols), ...extraIndex.map(([, index]) => index)) + 1;
  const presetAccount = preambleAccount(table, headerIndex, template);

  const rows: ParsedRow[] = [];
  const errors: RowError[] = [];
  let stopped = false;
  let dataRows = 0;
  for (let i = headerIndex + 1; i < table.rows.length; i += 1) {
    const row = table.rows[i] as readonly Cell[];
    const line = table.lines[i] as number;
    if (rowBlank(row)) {
      if (template.footer.stopOnEmptyRow) stopped = true;
      continue;
    }
    if (stopped) {
      if (template.footer.afterStop === "report") errors.push({ line, code: "text_after_data" });
      continue;
    }
    const first = text(row.find((cell) => !blank(cell))).trim();
    if (template.footer.stopMarkers.includes(first)) {
      stopped = true;
      continue;
    }
    dataRows += 1;
    if (dataRows > limits.maxDataRows) throw new FileError("too_many_rows");
    const result = mapRow(row, line, cols, extraIndex, needed, presetAccount, template);
    if ("code" in result) errors.push({ line, code: result.code });
    else rows.push(result);
  }
  return { rows, errors };
}

function mapRow(
  row: readonly Cell[],
  line: number,
  cols: Record<string, number>,
  extraIndex: readonly (readonly [string, number])[],
  needed: number,
  presetAccount: string | null,
  template: ImportTemplate,
): ParsedRow | { code: RowErrorCode } {
  if (row.length < needed) return { code: "missing_columns" };
  const at = (key: string): Cell | undefined =>
    cols[key] === undefined ? undefined : row[cols[key]];
  const date = parseDateCell(at("date") ?? null, template.dateFormat, template.twoDigitYearBase);
  if (!date.ok) return { code: date.code };
  const description = text(at("description"));
  if (description.trim() === "") return { code: "description_empty" };
  const amount = readAmount(row, cols, template);
  if (!amount.ok) return { code: amount.code };
  if (
    template.chargeCurrency !== undefined &&
    text(at("chargeCurrency")).trim() !== template.chargeCurrency
  ) {
    return { code: "charge_currency_not_shekel" };
  }

  let billingDate: string | null = null;
  if (cols["billingDate"] !== undefined && !blank(at("billingDate"))) {
    const billing = parseDateCell(
      at("billingDate") ?? null,
      template.billingDateFormat ?? template.dateFormat,
      template.twoDigitYearBase,
    );
    if (!billing.ok) return { code: "billing_date_invalid" };
    billingDate = billing.iso;
  }
  let installmentNo: number | null = null;
  let installmentTotal: number | null = null;
  if (cols["installmentNo"] !== undefined && cols["installmentTotal"] !== undefined) {
    const noCell = at("installmentNo");
    const totalCell = at("installmentTotal");
    if (!(blank(noCell) && blank(totalCell))) {
      installmentNo = readInt(noCell);
      installmentTotal = readInt(totalCell);
      if (
        installmentNo === null ||
        installmentTotal === null ||
        installmentNo < 1 ||
        installmentNo > installmentTotal
      ) {
        return { code: "installment_invalid" };
      }
    }
  }
  const extras: Record<string, string> = {};
  for (const [name, index] of extraIndex) {
    const value = text(row[index]);
    if (value.trim() !== "") extras[name] = value;
  }
  const accountCell = at("account");
  const account = blank(accountCell) ? presetAccount : text(accountCell).trim();
  const referenceCell = at("reference");
  const warnings: RowWarningCode[] = amount.noise ? ["float_noise_normalized"] : [];
  // An unverified transaction type is not interpreted: a normal row, the value kept, a warning (ADR 0017).
  const typeValue = text(at("transactionType")).trim();
  if (typeValue !== "" && !template.knownTransactionTypes.includes(typeValue)) {
    warnings.push("unknown_transaction_type");
    extras["transactionType"] = typeValue;
  }
  return {
    line,
    direction: amount.direction,
    amountMinor: amount.value as ParsedRow["amountMinor"],
    originalDate: date.iso,
    description,
    account,
    reference: blank(referenceCell) ? null : text(referenceCell).trim(),
    billingDate,
    installmentNo,
    installmentTotal,
    extras,
    warnings,
    notes: amount.value === 0n ? ["zero_amount"] : [],
  };
}
