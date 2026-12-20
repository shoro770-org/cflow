// Exact charity arithmetic (ADR 0015 section 2, D-044, FR-CHR-02..05, FR-CHR-10).
// Integers only: `Minor` in, `Micro` out. No rounding and no division anywhere, so every period figure
// is the exact sum of its months and a monthly and a yearly running balance can never disagree.

import type { CategoryKind, TransactionType } from "../classification/derive-type-and-refund.js";
import {
  minorToMicro,
  sumMicro,
  sumMinor,
  toMicro,
  toMinor,
  type Micro,
  type Minor,
} from "../money/index.js";

/** Ma'aser is a fixed 10 percent, in hundredths of a percent (BR-01). */
export const MAASER_HUNDREDTHS = 1000n;
/** The extra percentage is stored as integer hundredths of a percent: 10 percent is 1000. */
export const MAX_EXTRA_HUNDREDTHS = 10_000n;

export interface CharityRow {
  /** The original date, `YYYY-MM-DD` (D-041); the effective date never moves a charity period. */
  readonly date: string;
  readonly type: TransactionType;
  readonly isRefund: boolean;
  readonly amount: Minor;
  /** The stored charity flag of the row (BR-02). */
  readonly flag: boolean;
  readonly categoryKind: CategoryKind;
  /** The row sits in the charity category: it is a donation (or a refund of one), never part of the base. */
  readonly isCharityCategory: boolean;
}

export interface CharityPortions {
  readonly base: Minor;
  readonly maaser: Micro;
  readonly extra: Micro;
  readonly required: Micro;
}

/** The signed effect of one row on the charity base (FR-CHR-02): flagged income adds, flagged expense subtracts, a flagged refund adds back. */
export function baseContribution(row: CharityRow): Minor {
  if (!row.flag || row.isCharityCategory || row.categoryKind === "transfer") return toMinor(0n);
  if (row.type === "income" || row.isRefund) return row.amount;
  return toMinor(-row.amount);
}

/** The signed effect of one row on donated (FR-CHR-04/05): a donation adds, a refund in the charity category reduces. */
export function donatedContribution(row: CharityRow): Minor {
  if (!row.isCharityCategory || row.type !== "expense") return toMinor(0n);
  return toMinor(row.isRefund ? -row.amount : row.amount);
}

export function charityBase(rows: readonly CharityRow[]): Minor {
  return sumMinor(rows.map(baseContribution));
}

export function charityDonated(rows: readonly CharityRow[]): Micro {
  return minorToMicro(sumMinor(rows.map(donatedContribution)));
}

/** Ma'aser, extra and required of a base: plain integer products, a negative base stays negative (Q-034). */
export function charityPortions(base: Minor, extraHundredths: bigint): CharityPortions {
  const maaser = toMicro(base * MAASER_HUNDREDTHS);
  const extra = toMicro(base * extraHundredths);
  return { base, maaser, extra, required: toMicro(maaser + extra) };
}

/** Required minus donated, exact; an overpayment is negative and never clamped (FR-CHR-04). */
export function charityRemaining(required: Micro, donated: Micro): Micro {
  return toMicro(required - donated);
}

export type ParseExtraPercentResult =
  | { readonly ok: true; readonly hundredths: bigint }
  | {
      readonly ok: false;
      readonly reason: "percent_not_a_number" | "percent_precision" | "percent_out_of_range";
    };

const PERCENT_TEXT = /^(-)?(\d+)(?:\.(\d+))?$/;

/** Reads the extra percentage setting: 0 to 100 with at most two decimals (FR-CHR-03#6); nothing is rounded. */
export function parseExtraPercent(text: string): ParseExtraPercentResult {
  const match = PERCENT_TEXT.exec(text.trim());
  if (match === null) return { ok: false, reason: "percent_not_a_number" };
  const [, sign, whole = "", fraction = ""] = match;
  if (fraction.replace(/0+$/, "").length > 2) return { ok: false, reason: "percent_precision" };
  const hundredths = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0").slice(0, 2));
  if ((sign === "-" && hundredths !== 0n) || hundredths > MAX_EXTRA_HUNDREDTHS) {
    return { ok: false, reason: "percent_out_of_range" };
  }
  return { ok: true, hundredths };
}

export interface CharityMonth extends CharityPortions {
  /** `YYYY-MM` */
  readonly month: string;
  readonly donated: Micro;
  readonly remaining: Micro;
  readonly carriedIn: Micro;
  readonly closing: Micro;
}

export interface CharityYear extends CharityPortions {
  readonly year: string;
  readonly donated: Micro;
  readonly remaining: Micro;
  readonly carriedIn: Micro;
  readonly closing: Micro;
}

export interface CharityOptions {
  readonly extraHundredths: bigint;
  /** Opening charity balance (FR-CHR-10#5), added exactly once before the first tracked month. */
  readonly openingBalance?: Minor;
  /** Last month to report, `YYYY-MM`; default is the month of the latest row. */
  readonly throughMonth?: string;
}

function monthOf(date: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Invalid charity row date");
  return date.slice(0, 7);
}

function nextMonth(month: string): string {
  const year = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  return m === 12
    ? `${String(year + 1).padStart(4, "0")}-01`
    : `${String(year).padStart(4, "0")}-${String(m + 1).padStart(2, "0")}`;
}

/**
 * The running balance month by month. The first tracked month is the month of the earliest row of any kind
 * (D-073, FR-CHR-10#6); months without rows carry the balance. closing = opening + cumulative required - cumulative donated.
 */
export function charityMonths(
  rows: readonly CharityRow[],
  options: CharityOptions,
): CharityMonth[] {
  if (rows.length === 0) return [];
  const byMonth = new Map<string, CharityRow[]>();
  for (const row of rows) {
    const key = monthOf(row.date);
    const list = byMonth.get(key);
    if (list === undefined) byMonth.set(key, [row]);
    else list.push(row);
  }
  const keys = [...byMonth.keys()].sort();
  const first = keys[0] as string;
  const last = options.throughMonth ?? (keys[keys.length - 1] as string);
  const months: CharityMonth[] = [];
  let balance = minorToMicro(options.openingBalance ?? toMinor(0n));
  for (let month = first; month <= last; month = nextMonth(month)) {
    const monthRows = byMonth.get(month) ?? [];
    const portions = charityPortions(charityBase(monthRows), options.extraHundredths);
    const donated = charityDonated(monthRows);
    const carriedIn = balance;
    balance = toMicro(carriedIn + portions.required - donated);
    months.push({
      month,
      ...portions,
      donated,
      remaining: charityRemaining(portions.required, donated),
      carriedIn,
      closing: balance,
    });
  }
  return months;
}

/** Calendar-year view built from the months: sums of parts, carried in of the first month, closing of the last. */
export function charityYears(months: readonly CharityMonth[]): CharityYear[] {
  const years = new Map<string, CharityMonth[]>();
  for (const month of months) {
    const key = month.month.slice(0, 4);
    const list = years.get(key);
    if (list === undefined) years.set(key, [month]);
    else list.push(month);
  }
  return [...years.entries()].map(([year, list]) => {
    const required = sumMicro(list.map((m) => m.required));
    const donated = sumMicro(list.map((m) => m.donated));
    return {
      year,
      base: sumMinor(list.map((m) => m.base)),
      maaser: sumMicro(list.map((m) => m.maaser)),
      extra: sumMicro(list.map((m) => m.extra)),
      required,
      donated,
      remaining: charityRemaining(required, donated),
      carriedIn: (list[0] as CharityMonth).carriedIn,
      closing: (list[list.length - 1] as CharityMonth).closing,
    };
  });
}
