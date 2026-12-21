import { type Minor } from "@cflow/domain";
import { parseAmountCell, parseDateCell } from "../import/cells.js";
import { checkFile } from "../import/file-check.js";
import { parseSpreadsheet } from "../import/table.js";
import {
  DEFAULT_LIMITS,
  type Cell,
  type ImportLimits,
  type RawTable,
  type RowErrorCode,
} from "../import/types.js";
import {
  DIRECTION_EXPENSE_WORD,
  DIRECTION_INCOME_WORD,
  FLAG_YES_WORD,
  SHEKEL_SIGN,
} from "./vocabulary.js";

// M8-01: reads the legacy data tab (migration-spec sections 2.1 and 4). Pure reading: nothing is stored, no
// category is looked up and no account is mapped here. The column POSITIONS are fixed (the labels are Hebrew
// and are not interpreted): A unique id (ignored, D-130), B date, C amount, D description, E source,
// F category, G expense/income, H ma'aser flag, I notes.

export const MIGRATION_YEAR = 2026;

export type LegacyRowErrorCode =
  RowErrorCode | "source_empty" | "direction_invalid" | "flag_invalid";

export interface LegacyRow {
  /** Physical line (csv) or row (xlsx) of the sheet. */
  readonly line: number;
  /** Always inside the migration year. */
  readonly originalDate: string;
  readonly direction: "debit" | "credit";
  /** Non-negative; the direction carries the sign (D-129). */
  readonly amountMinor: Minor;
  readonly description: string;
  /** The whole text of the source column: the account identifier to map (migration-spec section 3). */
  readonly source: string;
  /** The sheet's category name; null when the cell is empty (stored as unclassified). */
  readonly categoryName: string | null;
  readonly maaserFlag: boolean;
  readonly notes: string | null;
}

export interface LegacySheetRead {
  /** The rows dated inside the migration year, in sheet order. */
  readonly rows: readonly LegacyRow[];
  /** Rows dated outside the year, counted by calendar month "YYYY-MM" and never imported (D-011). */
  readonly outsideYear: Readonly<Record<string, number>>;
  /** Lines that carry no row: blank lines and a header repeated inside the data. */
  readonly skippedLines: readonly { line: number; code: "blank_line" | "repeated_header" }[];
  /** Rows that cannot be read: line and reason code only, never the row's text. */
  readonly errors: readonly { line: number; code: LegacyRowErrorCode }[];
  /** Distinct source labels of the imported rows, with row counts, in order of first appearance. */
  readonly sources: readonly { label: string; rows: number }[];
  /** Rows examined: imported, outside the year and unreadable (not the header, blank or repeated lines). */
  readonly rowsRead: number;
}

const COLUMNS = 9;
// eslint-disable-next-line no-control-regex -- removing control characters is the point
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/g;

export const text = (cell: Cell | undefined): string => {
  if (cell === null || cell === undefined) return "";
  if (cell instanceof Date) return cell.toISOString();
  return String(cell).trim();
};

/** The amount cell without the currency sign and invisible direction marks the sheet's format adds. */
function cleanAmount(cell: Cell | undefined): Cell {
  if (typeof cell !== "string") return cell ?? null;
  return cell.replace(new RegExp(`[${SHEKEL_SIGN}\\s\\u200E\\u200F\\u00A0]`, "g"), "");
}

export interface ReadOptions {
  readonly year?: number;
  readonly limits?: Partial<ImportLimits>;
}

/** The raw table of an uploaded file (.csv, or the first sheet of an .xlsx) under the import limits. */
export async function loadLegacyTable(
  bytes: Uint8Array,
  extension: string,
  limits?: Partial<ImportLimits>,
): Promise<RawTable> {
  const effective: ImportLimits = { ...DEFAULT_LIMITS, ...limits };
  const kind = checkFile(bytes, extension, effective);
  return parseSpreadsheet(bytes, kind, {
    delimiter: undefined,
    maxRows: effective.maxDataRows + 1_000,
  });
}

/** Reads the data tab from an uploaded file (.csv, or the first sheet of an .xlsx). */
export async function readLegacySheet(
  bytes: Uint8Array,
  extension: string,
  options: ReadOptions = {},
): Promise<LegacySheetRead> {
  const table = await loadLegacyTable(bytes, extension, options.limits);
  return interpretLegacyTable(table.rows, table.lines, options.year ?? MIGRATION_YEAR);
}

export function interpretLegacyTable(
  tableRows: readonly (readonly Cell[])[],
  lines: readonly number[],
  year: number,
): LegacySheetRead {
  const rows: LegacyRow[] = [];
  const outsideYear: Record<string, number> = {};
  const skippedLines: { line: number; code: "blank_line" | "repeated_header" }[] = [];
  const errors: { line: number; code: LegacyRowErrorCode }[] = [];
  const sources = new Map<string, number>();
  let rowsRead = 0;

  const header = (tableRows[0] ?? []).slice(0, COLUMNS).map(text).join("\u001f");

  for (let index = 1; index < tableRows.length; index += 1) {
    const cells = tableRows[index] ?? [];
    const line = lines[index] ?? index + 1;
    if (cells.every((cell) => text(cell) === "")) {
      skippedLines.push({ line, code: "blank_line" });
      continue;
    }
    if (header !== "" && cells.slice(0, COLUMNS).map(text).join("\u001f") === header) {
      skippedLines.push({ line, code: "repeated_header" });
      continue;
    }
    rowsRead += 1;
    const fail = (code: LegacyRowErrorCode): void => {
      errors.push({ line, code });
    };

    const date = parseDateCell(cells[1] ?? null, "DD/MM/YYYY", 2000);
    if (!date.ok) {
      fail(date.code);
      continue;
    }
    const amount = parseAmountCell(cleanAmount(cells[2]));
    if (!amount.ok) {
      fail(amount.code);
      continue;
    }
    // Every legacy amount is positive; the direction is only the expense/income word (D-129).
    if (amount.value < 0n) {
      fail("amount_sign_ambiguous");
      continue;
    }
    // As in the sheet (no trimming), except control characters (migration-spec section 4).
    const description = String(cells[3] ?? "").replace(CONTROL_CHARACTERS, "");
    if (description.trim() === "") {
      fail("description_empty");
      continue;
    }
    const source = text(cells[4]);
    if (source === "") {
      fail("source_empty");
      continue;
    }
    const directionWord = text(cells[6]);
    const direction =
      directionWord === DIRECTION_EXPENSE_WORD
        ? "debit"
        : directionWord === DIRECTION_INCOME_WORD
          ? "credit"
          : null;
    if (direction === null) {
      fail("direction_invalid");
      continue;
    }
    const flagText = text(cells[7]);
    if (flagText !== "" && flagText !== FLAG_YES_WORD) {
      fail("flag_invalid");
      continue;
    }

    if (!date.iso.startsWith(`${String(year)}-`)) {
      const month = date.iso.slice(0, 7);
      outsideYear[month] = (outsideYear[month] ?? 0) + 1;
      continue;
    }
    const category = text(cells[5]);
    const notes = text(cells[8]);
    rows.push({
      line,
      originalDate: date.iso,
      direction,
      amountMinor: amount.value,
      description,
      source,
      categoryName: category === "" ? null : category,
      maaserFlag: flagText === FLAG_YES_WORD,
      notes: notes === "" ? null : notes,
    });
    sources.set(source, (sources.get(source) ?? 0) + 1);
  }

  return {
    rows,
    outsideYear,
    skippedLines,
    errors,
    sources: [...sources].map(([label, count]) => ({ label, rows: count })),
    rowsRead,
  };
}
