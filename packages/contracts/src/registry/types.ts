// Column registry types (ADR 0016, FR-XC-01/02). One registry per view; the generic table, the query builder
// and the generated registry test (TC-XC-001) all read it, so a column cannot exist without sort and filter.

export const COLUMN_TYPES = ["text", "number", "money", "date", "enum", "boolean"] as const;
export type ColumnType = (typeof COLUMN_TYPES)[number];

/** Filter operators; which ones a column accepts follows only from its type. */
export const FILTER_OPS = ["contains", "range", "in", "is", "is_empty"] as const;
export type FilterOp = (typeof FILTER_OPS)[number];

export const OPS_BY_TYPE: Readonly<Record<ColumnType, readonly FilterOp[]>> = {
  text: ["contains", "is_empty"],
  number: ["range", "is_empty"],
  money: ["range", "is_empty"],
  date: ["range", "is_empty"],
  enum: ["in"],
  boolean: ["is"],
};

export interface ColumnDef {
  /** Stable column id (also the key of a row object and the SQL alias). Lowercase, digits, underscore. */
  readonly id: string;
  /** i18n key of the header label (no user-visible text lives in the registry). */
  readonly labelKey: string;
  readonly type: ColumnType;
  /** SQL expression over the view's FROM clause; computed columns (signed effect, running balance) live here too. */
  readonly expr: string;
  /** Enum columns: SQL expression of the display label; the value stays the stable id or code. */
  readonly labelExpr?: string;
  /** Enum columns with a fixed set of codes: i18n key prefix of the value labels (`<prefix>.<value>`). It wins over
   *  labelExpr, so the label follows the interface language. Boolean columns: the prefix of `<prefix>.true` and
   *  `<prefix>.false`, the value as text instead of yes/no. */
  readonly valueLabelKey?: string;
  /** Enum columns: i18n key of the text for a value that the server has no label for (a deleted user). */
  readonly missingLabelKey?: string;
  /** True for derived values (signed effect, running balance); they are still filterable and sortable. */
  readonly computed?: boolean;
  /** The column follows the date basis selector (original or effective date, M5). */
  readonly followsDateBasis?: boolean;
  /** Shown by default; false means "available in the column chooser". */
  readonly defaultVisible: boolean;
}

export interface ViewDef {
  readonly id: string;
  readonly labelKey: string;
  /** SQL FROM clause with joins; the tables are aliased, the aliases are used by the column expressions. */
  readonly from: string;
  readonly columns: readonly ColumnDef[];
  /** Controls without data (checkbox, action menu): the only entries allowed to have no filter and sort. */
  readonly controls: readonly string[];
  /** SQL aliases that totals need but that are not displayed columns. */
  readonly helpers?: Readonly<Record<string, string>>;
  /** Sort tie-break (ADR 0016): column ids, always ascending, last one unique. */
  readonly tieBreak: readonly string[];
  /** Totals over the filtered set; expressions use column ids and helper names. Absent: count only. */
  readonly totals?: { readonly incomeExpr: string; readonly expenseExpr: string };
}

export function column(def: ColumnDef): ColumnDef {
  return def;
}
