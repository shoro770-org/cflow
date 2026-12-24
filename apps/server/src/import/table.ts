import { parse as parseCsv } from "csv-parse/sync";
import ExcelJS from "exceljs";
import { decodeCsv } from "./decode.js";
import { safeArchive, type FileKind } from "./file-check.js";
import { FileError, type Cell, type RawTable } from "./types.js";

const DELIMITERS = [",", ";", "\t"] as const;

/** Far above any export; a value further out is a stray one, and every row would be read up to it. */
export const MAX_COLUMNS = 200;

/** Picks the delimiter that splits the first lines into the most fields, used only when the template names none. */
function sniffDelimiter(text: string): string {
  const lines = text
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "")
    .slice(0, 10);
  let best: string = ",";
  let bestCount = -1;
  for (const delimiter of DELIMITERS) {
    const count = lines.reduce((sum, line) => sum + line.split(delimiter).length - 1, 0);
    if (count > bestCount) {
      best = delimiter;
      bestCount = count;
    }
  }
  return best;
}

function csvTable(bytes: Uint8Array, delimiter: string | undefined, maxRows: number): RawTable {
  const text = decodeCsv(bytes);
  let records: { record: string[]; info: { lines: number } }[];
  try {
    records = parseCsv(text, {
      delimiter: delimiter ?? sniffDelimiter(text),
      relax_column_count: true,
      skip_empty_lines: false,
      info: true,
      bom: false,
    }) as unknown as typeof records;
  } catch {
    throw new FileError("parse_failed");
  }
  if (records.length > maxRows) throw new FileError("too_many_rows");
  if (records.some(({ record }) => record.length > MAX_COLUMNS))
    throw new FileError("too_many_columns");
  const rows: Cell[][] = [];
  const lines: number[] = [];
  for (const { record, info } of records) {
    // `info.lines` is where the record ends; fields holding line breaks start earlier.
    const inner = record.reduce((sum, field) => sum + (field.match(/\n/g)?.length ?? 0), 0);
    rows.push(record);
    lines.push(info.lines - inner);
  }
  return { rows, lines };
}

function cellValue(value: ExcelJS.CellValue): Cell {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" || typeof value === "number") return value;
  if (value instanceof Date) return value;
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if ("richText" in value) return value.richText.map((part) => part.text).join("");
  if ("formula" in value || "sharedFormula" in value) {
    // The cached result is read as data; a formula is never evaluated (NFR-SEC-03).
    const result = (value as { result?: unknown }).result;
    return typeof result === "string" || typeof result === "number" || result instanceof Date
      ? result
      : null;
  }
  if ("text" in value) return String(value.text);
  return null;
}

async function xlsxTable(bytes: Uint8Array, maxRows: number): Promise<RawTable> {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(Buffer.from(safeArchive(bytes)) as unknown as ExcelJS.Buffer);
  } catch {
    throw new FileError("parse_failed");
  }
  const sheet = workbook.worksheets[0];
  if (sheet === undefined) throw new FileError("parse_failed");
  // The place of the last value, from the cells that hold one. Counting the filled rows is not enough: one value in
  // the far corner is two filled rows and a table of 17 billion cells.
  let height = 0;
  let width = 0;
  sheet.eachRow((row, rowNumber) => {
    height = rowNumber;
    row.eachCell((_cell, column) => {
      if (column > width) width = column;
    });
  });
  if (height > maxRows) throw new FileError("too_many_rows");
  if (width > MAX_COLUMNS) throw new FileError("too_many_columns");
  const rows: Cell[][] = [];
  const lines: number[] = [];
  for (let line = 1; line <= height; line += 1) {
    const row = sheet.getRow(line);
    const cells: Cell[] = [];
    for (let column = 1; column <= width; column += 1) {
      cells.push(cellValue(row.getCell(column).value));
    }
    rows.push(cells);
    lines.push(line);
  }
  return { rows, lines };
}

/** Parser boundary (ADR 0017): the library choice stays behind this function. */
export function parseSpreadsheet(
  bytes: Uint8Array,
  kind: FileKind,
  options: { delimiter?: string | undefined; maxRows: number },
): Promise<RawTable> {
  if (kind === "csv") return Promise.resolve(csvTable(bytes, options.delimiter, options.maxRows));
  return xlsxTable(bytes, options.maxRows);
}
