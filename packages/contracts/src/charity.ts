// Response shapes of the charity endpoints (M4-03, FR-CHR-04/08/09/10, FR-DASH-07). Money travels as integer
// decimal strings, never rounded (ADR 0015): `Minor` fields are agorot, `Micro` fields are 1/10,000 agora.
// The client formats and never adds.

/** The figures of one calendar month or year. A negative `remaining` or `closing` is an overpayment. */
export interface CharityFigures {
  /** Agorot: flagged income minus flagged expenses net of refunds; negative stays negative (D-058). */
  base: string;
  /** Micro. */
  maaser: string;
  extra: string;
  required: string;
  donated: string;
  /** Required minus donated for the period alone. */
  remaining: string;
  /** Running balance brought in from earlier periods, including the opening balance (FR-CHR-10). */
  carriedIn: string;
  /** Running balance at the end of the period; this is the amount still to donate (D-108). */
  closing: string;
}

export interface CharityMonthFigures extends CharityFigures {
  /** `YYYY-MM` */
  month: string;
}

export interface CharityYearFigures extends CharityFigures {
  /** `YYYY` */
  year: string;
}

export interface CharityResponse {
  /** Hundredths of a percent (10 percent is "1000"); read-only here, edited in M6-03. */
  extraHundredths: string;
  /** Agorot, a configuration value (D-022). */
  openingBalanceMinor: string;
  months: CharityMonthFigures[];
  years: CharityYearFigures[];
}

/** The figure a drill-down list stands behind (FR-CHR-09). */
export const CHARITY_DRILL_FIGURES = ["flagged_income", "flagged_expenses", "donated"] as const;
export type CharityDrillFigure = (typeof CHARITY_DRILL_FIGURES)[number];

export interface CharityDrillRow {
  id: string;
  /** Original date `YYYY-MM-DD` (D-041). */
  date: string;
  description: string;
  /** The row amount in agorot, always positive. */
  amountMinor: string;
  isRefund: boolean;
  category: string;
  /** Signed effect on the figure (a refund reduces it); the contributions sum to `totalMinor`. */
  contributionMinor: string;
}

export interface CharityDrill {
  /** `YYYY-MM` or `YYYY`. */
  period: string;
  figure: CharityDrillFigure;
  rows: CharityDrillRow[];
  /** Equals the figure shown for the period: flagged income, flagged expenses (net of refunds) or donated. */
  totalMinor: string;
}
