// Response shapes of the generic query endpoints (ADR 0016). Money is integer agorot as a decimal string.

/** One row: column id -> value (money and numbers as decimal strings, dates as ISO text, booleans as booleans). Enum columns with a display label also carry `<id>__label`. */
export type ViewRow = Record<string, string | boolean | null>;

export interface RowsResult {
  rows: ViewRow[];
  /** Rows matching the filters over all pages. */
  count: number;
  offset: number;
  limit: number;
}

export interface TotalsResult {
  count: number;
  /** Absent for views without money totals. */
  incomeMinor?: string;
  expenseMinor?: string;
}

export interface GroupRow {
  /** Group value; null is the "(empty)" group. Booleans are "true" or "false". */
  key: string | null;
  label: string | null;
  count: number;
  incomeMinor?: string;
  expenseMinor?: string;
}

export interface GroupsResult {
  groups: GroupRow[];
}

export interface ColumnValue {
  value: string | null;
  label: string | null;
  count: number;
}

export interface ValuesResult {
  values: ColumnValue[];
}
