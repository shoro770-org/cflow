import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  DIRECTION_EXPENSE_WORD,
  DIRECTION_INCOME_WORD,
  FLAG_YES_WORD,
  SHEET_INTERNAL_TRANSFER,
  SHEET_UNCLASSIFIED,
} from "../../apps/server/src/migration/vocabulary.js";

// The invented DS-LEGACY dataset (docs/qa/fixtures/legacy-*.csv) laid out as the legacy sheet's own files, for
// the migration journey. The sheet's Hebrew words come from the server's vocabulary module, so this file stays
// English-only.

const FIXTURES = join(import.meta.dirname, "../../docs/qa/fixtures");

const rows = (file: string): string[][] =>
  readFileSync(join(FIXTURES, file), "utf8")
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => line.replace(/\r$/, "").split(","));

/** The sheet's name of a fixture category: the two reserved names are Hebrew in the real sheet. */
const sheetName = (name: string): string =>
  name === "Unclassified"
    ? SHEET_UNCLASSIFIED
    : name === "Internal transfer"
      ? SHEET_INTERNAL_TRANSFER
      : name;

export function rulesFile(list: "expense" | "income"): string {
  const lines = rows("legacy-rules.csv")
    .filter((r) => r[0] === list)
    .map(([, , keyword = "", sub = "", flag = ""]) =>
      [keyword, sheetName(sub), flag === "1" ? FLAG_YES_WORD : ""].join(","),
    );
  return ["keyword,category,flag", ...lines].join("\n");
}

export function mappingFile(): string {
  const lines = rows("legacy-mapping.csv").map(([sub = "", parent = ""]) =>
    [sheetName(sub), sheetName(parent)].join(","),
  );
  return ["sub,parent", ...lines].join("\n");
}

export const SOURCES: Record<string, string> = {
  Cal: "Cal 0001",
  Discount: "Discount 0002",
  Poalei: "Discount 0003",
};

/** The invented DS-LEGACY rows laid out as the real sheet's nine columns (words from the vocabulary module). */
export function sheetFile(): string {
  const lines = rows("legacy-sheet-2026.csv").map((r) => {
    const [
      ,
      date = "",
      provider = "",
      ,
      description = "",
      direction = "",
      amount = "",
      sub = "",
      flag = "",
      notes = "",
    ] = r;
    const [y, m, d] = date.split("-");
    return [
      "",
      `${d}/${m}/${y}`,
      amount.replace("-", ""),
      description,
      SOURCES[provider] ?? provider,
      sheetName(sub),
      direction === "income" ? DIRECTION_INCOME_WORD : DIRECTION_EXPENSE_WORD,
      flag === "1" ? FLAG_YES_WORD : "",
      notes,
    ].join(",");
  });
  return ["id,date,amount,description,source,category,direction,flag,notes", ...lines].join("\n");
}
