// Words the legacy sheet itself contains (docs/architecture/migration-spec.md section 2.1). They are kept as
// escapes so that source files stay English-only (docs/guidelines/english-only.md).

/** The expense/income column: the ONLY source of a legacy row's direction (D-129). */
export const DIRECTION_EXPENSE_WORD = "\u05D4\u05D5\u05E6\u05D0\u05D4";
export const DIRECTION_INCOME_WORD = "\u05D4\u05DB\u05E0\u05E1\u05D4";

/** The ma'aser column: this word means "relevant", an empty cell means "not relevant". */
export const FLAG_YES_WORD = "\u05DB\u05DF";

/** Sheet category names that stand for the two reserved categories (migration-spec section 5). */
export const SHEET_UNCLASSIFIED = "\u05DC\u05D0 \u05DE\u05E1\u05D5\u05D5\u05D2";
export const SHEET_INTERNAL_TRANSFER =
  "\u05D4\u05E2\u05D1\u05E8\u05D4 \u05E4\u05E0\u05D9\u05DE\u05D9\u05EA";

/** The shekel sign, which the sheet's currency format puts in front of an amount. */
export const SHEKEL_SIGN = "\u20AA";

/**
 * The column titles of the empty templates that the migration page offers, in each of its languages, to tell a file
 * made from one of them. The page writes them from its catalogs; TC-MIG-019 fails when the two differ.
 */
export const TEMPLATE_HEADERS = {
  rules: [
    [
      "\u05DE\u05D9\u05DC\u05EA \u05DE\u05E4\u05EA\u05D7",
      "\u05E7\u05D8\u05D2\u05D5\u05E8\u05D9\u05D4",
      "\u05DE\u05E2\u05E9\u05E8",
    ],
    ["Keyword", "Category", "Ma'aser"],
  ],
  mapping: [
    [
      "\u05EA\u05EA\u05BE\u05E7\u05D8\u05D2\u05D5\u05E8\u05D9\u05D4",
      "\u05E7\u05D8\u05D2\u05D5\u05E8\u05D9\u05D9\u05EA \u05D0\u05D1",
    ],
    ["Sub category", "Parent category"],
  ],
  dataSheet: [
    [
      "\u05DE\u05D6\u05D4\u05D4",
      "\u05EA\u05D0\u05E8\u05D9\u05DA",
      "\u05E1\u05DB\u05D5\u05DD",
      "\u05EA\u05D9\u05D0\u05D5\u05E8",
      "\u05DB\u05E8\u05D8\u05D9\u05E1 \u05D0\u05D5 \u05D7\u05E9\u05D1\u05D5\u05DF",
      "\u05E7\u05D8\u05D2\u05D5\u05E8\u05D9\u05D4",
      "\u05D4\u05D5\u05E6\u05D0\u05D4 \u05D0\u05D5 \u05D4\u05DB\u05E0\u05E1\u05D4",
      "\u05DE\u05E2\u05E9\u05E8",
      "\u05D4\u05E2\u05E8\u05D5\u05EA",
    ],
    [
      "Id",
      "Date",
      "Amount",
      "Description",
      "Card or account",
      "Category",
      "Expense or income",
      "Ma'aser",
      "Notes",
    ],
  ],
} as const;
