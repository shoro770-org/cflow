import { loadLegacyTable, text } from "./legacy-reader.js";
import { FLAG_YES_WORD } from "./vocabulary.js";
import type { Cell, ImportLimits } from "../import/types.js";

// M8-02 inputs (migration-spec section 2): the legacy Settings tab's rule block (keyword, category, ma'aser
// "yes"; data from row 2) and the sub-to-parent mapping (sub category, parent category; data from row 2). Each
// is uploaded as its own file, so the column positions are all that is read.

export interface LegacyRuleRow {
  /** 1-based place among the non-blank rows: the legacy order. */
  readonly position: number;
  /** Physical line of the file, for messages. */
  readonly line: number;
  readonly keyword: string;
  readonly category: string;
  readonly maaserFlag: boolean;
}

export interface LegacyMappingRow {
  readonly line: number;
  readonly sub: string;
  readonly parent: string;
}

export interface TableIssue {
  readonly line: number;
  readonly code: "category_empty" | "flag_invalid" | "sub_empty" | "parent_empty";
}

const blank = (cells: readonly Cell[]): boolean => cells.every((cell) => text(cell) === "");

export function interpretRules(
  tableRows: readonly (readonly Cell[])[],
  lines: readonly number[],
): { rows: LegacyRuleRow[]; errors: TableIssue[] } {
  const rows: LegacyRuleRow[] = [];
  const errors: TableIssue[] = [];
  for (let index = 1; index < tableRows.length; index += 1) {
    const cells = tableRows[index] ?? [];
    if (blank(cells)) continue;
    const line = lines[index] ?? index + 1;
    const category = text(cells[1]);
    const flag = text(cells[2]);
    if (category === "") {
      errors.push({ line, code: "category_empty" });
      continue;
    }
    if (flag !== "" && flag !== FLAG_YES_WORD) {
      errors.push({ line, code: "flag_invalid" });
      continue;
    }
    // The keyword is kept as written; an empty keyword is a legacy rule the clean-up removes.
    rows.push({
      position: rows.length + 1,
      line,
      keyword: String(cells[0] ?? "").trim(),
      category,
      maaserFlag: flag === FLAG_YES_WORD,
    });
  }
  return { rows, errors };
}

export function interpretMapping(
  tableRows: readonly (readonly Cell[])[],
  lines: readonly number[],
): { rows: LegacyMappingRow[]; errors: TableIssue[] } {
  const rows: LegacyMappingRow[] = [];
  const errors: TableIssue[] = [];
  for (let index = 1; index < tableRows.length; index += 1) {
    const cells = tableRows[index] ?? [];
    if (blank(cells)) continue;
    const line = lines[index] ?? index + 1;
    const sub = text(cells[0]);
    const parent = text(cells[1]);
    if (sub === "") errors.push({ line, code: "sub_empty" });
    else if (parent === "") errors.push({ line, code: "parent_empty" });
    else rows.push({ line, sub, parent });
  }
  return { rows, errors };
}

export async function readLegacyRules(
  bytes: Uint8Array,
  extension: string,
  limits?: Partial<ImportLimits>,
) {
  const table = await loadLegacyTable(bytes, extension, limits);
  return interpretRules(table.rows, table.lines);
}

export async function readLegacyMapping(
  bytes: Uint8Array,
  extension: string,
  limits?: Partial<ImportLimits>,
) {
  const table = await loadLegacyTable(bytes, extension, limits);
  return interpretMapping(table.rows, table.lines);
}
