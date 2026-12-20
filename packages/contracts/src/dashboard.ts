// Response shapes of the dashboard aggregate endpoints (M1-05, FR-DASH-01..06). Every figure is integer agorot
// as a decimal string, summed in SQL (ADR 0015); the client formats and never adds. Internal transfers are
// excluded from all figures (FR-CAT-04) and refunds are netted (BR-19).

/** Summary tiles for the filtered period: totals, the unclassified indicator and the excluded transfers. */
export interface DashboardSummary {
  incomeMinor: string;
  expenseMinor: string;
  /** Income minus net expenses. */
  netMinor: string;
  /** Rows counted in the totals (transfers excluded). */
  count: number;
  /** Unclassified rows of the period (the period filters only; the work queue ignores the other filters). */
  unclassified: { count: number; totalMinor: string };
  /** Internal-transfer rows of the filtered set: visible, never part of a total. */
  transfers: { count: number; totalMinor: string };
}

/** One line of the category table. Without `parent` these are parent categories; with it, its sub categories. */
export interface DashboardCategoryRow {
  categoryId: string;
  label: string;
  count: number;
  incomeMinor: string;
  expenseMinor: string;
  netMinor: string;
}

export interface DashboardCategories {
  /** Absent: parent level. Present: the sub categories of that parent (drill-down). */
  parentId?: string;
  rows: DashboardCategoryRow[];
  /** Totals of the same filtered set; they equal the sum of the rows. */
  totals: { count: number; incomeMinor: string; expenseMinor: string; netMinor: string };
}

export interface MatrixCell {
  month: string;
  /** Signed effect: income and expenses positive, refunds negative. */
  minor: string;
}

export interface MatrixRow {
  categoryId: string;
  label: string;
  /** Category kind: income, expense or unclassified. */
  kind: string;
  cells: MatrixCell[];
  totalMinor: string;
}

export interface MatrixParent {
  categoryId: string;
  label: string;
  kind: string;
  cells: MatrixCell[];
  totalMinor: string;
  /** Sub categories (a parent that holds rows itself appears among them). */
  children: MatrixRow[];
}

export interface MatrixSide {
  cells: MatrixCell[];
  totalMinor: string;
}

/** Month-by-category matrix (FR-DASH-05). Months are the months that have rows; a missing cell is zero. */
export interface DashboardMatrix {
  months: string[];
  parents: MatrixParent[];
  income: MatrixSide;
  expense: MatrixSide;
  /** Income minus net expenses per month. */
  net: MatrixSide;
}
