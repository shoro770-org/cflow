// The files the migration wizard asks for, column by column in the order the server reads them
// (docs/architecture/migration-spec.md section 2): the header row of the template to download, and the rule of each
// column with a few example rows for the page. The template holds the headers only, so that no example can be
// migrated by mistake. TC-MIG-019 uploads both, so a change of the reader cannot leave them behind.

export type TemplateFile = "expense" | "income" | "mapping" | "sheet";

export const TEMPLATE_NAMES: Record<TemplateFile, string> = {
  expense: "expense-rules.csv",
  income: "income-rules.csv",
  mapping: "category-mapping.csv",
  sheet: "transactions.csv",
};

// The only words the reader accepts in these cells, in every language of the page (the server's vocabulary.ts).
const YES = "\u05DB\u05DF";
const EXPENSE = "\u05D4\u05D5\u05E6\u05D0\u05D4";
const INCOME = "\u05D4\u05DB\u05E0\u05E1\u05D4";

const RULE_COLUMNS = ["keyword", "category", "flag"] as const;
const COLUMNS = {
  expense: RULE_COLUMNS,
  income: RULE_COLUMNS,
  mapping: ["sub", "parent"],
  sheet: [
    "id",
    "date",
    "amount",
    "description",
    "source",
    "sheetCategory",
    "direction",
    "flag",
    "notes",
  ],
} as const satisfies Record<TemplateFile, readonly string[]>;

type Translate = (key: string, values: Record<string, string>) => string;

export interface TemplateLayout {
  readonly columns: readonly { readonly name: string; readonly rule: string }[];
  readonly examples: readonly (readonly string[])[];
}

export function templateLayout(file: TemplateFile, t: Translate): TemplateLayout {
  const words = { yes: YES, expense: EXPENSE, income: INCOME };
  const e = (name: string): string => t(`migration.layout.example.${name}`, {});
  const examples: Record<TemplateFile, string[][]> = {
    expense: [
      [e("market"), e("category"), ""],
      [e("school"), e("schoolCategory"), YES],
    ],
    income: [
      [e("salary"), e("salaryCategory"), YES],
      [e("gift"), e("giftCategory"), ""],
    ],
    mapping: [
      [e("category"), e("parent")],
      [e("schoolCategory"), e("parent")],
      [e("salaryCategory"), e("incomeParent")],
      [e("giftCategory"), e("incomeParent")],
    ],
    sheet: [
      ["", "01/03/2026", "8000", e("salary"), e("bank"), e("salaryCategory"), INCOME, YES, ""],
      ["", "05/03/2026", "120.50", e("market"), e("card"), e("category"), EXPENSE, "", e("note")],
      ["", "07/03/2026", "45", e("kiosk"), e("card"), "", EXPENSE, "", ""],
    ],
  };
  return {
    columns: COLUMNS[file].map((column) => ({
      name: t(`migration.layout.column.${column}`, {}),
      rule: t(`migration.layout.rule.${column}`, words),
    })),
    examples: examples[file],
  };
}

/** A csv that spreadsheet programs open as UTF-8. No header or example holds a comma or a quote. */
export const templateCsv = (rows: readonly (readonly string[])[]): string =>
  `\uFEFF${rows.map((row) => row.join(",")).join("\r\n")}\r\n`;
