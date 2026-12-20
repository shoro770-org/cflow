// Dashboard period (FR-DASH-02): a calendar month, a calendar year or a custom inclusive range. All dates are
// IsoDate strings handled with integer arithmetic; a range boundary belongs to exactly one period because both
// ends are inclusive and the next period starts the day after.
export type PeriodMode = "month" | "year" | "range";

export interface Period {
  mode: PeriodMode;
  /** First day, inclusive (yyyy-mm-dd). */
  from: string;
  /** Last day, inclusive (yyyy-mm-dd). */
  to: string;
}

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad = (n: number, width = 2): string => String(n).padStart(width, "0");

export function isIsoDate(text: string): boolean {
  const match = ISO.exec(text);
  if (match === null) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return leap ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function monthPeriod(year: number, month: number): Period {
  return {
    mode: "month",
    from: `${pad(year, 4)}-${pad(month)}-01`,
    to: `${pad(year, 4)}-${pad(month)}-${pad(daysInMonth(year, month))}`,
  };
}

export function yearPeriod(year: number): Period {
  return { mode: "year", from: `${pad(year, 4)}-01-01`, to: `${pad(year, 4)}-12-31` };
}

export function rangePeriod(from: string, to: string): Period {
  return { mode: "range", from, to };
}

/** The month of the given ISO date, e.g. "2026-03-15" -> March 2026. */
export function monthOf(date: string): Period {
  const match = ISO.exec(date);
  return monthPeriod(Number(match?.[1] ?? 1970), Number(match?.[2] ?? 1));
}

/** Previous (-1) or next (+1) month or year. A custom range does not step. */
export function stepPeriod(period: Period, delta: -1 | 1): Period {
  const match = ISO.exec(period.from);
  const year = Number(match?.[1] ?? 1970);
  const month = Number(match?.[2] ?? 1);
  if (period.mode === "year") return yearPeriod(year + delta);
  if (period.mode === "month") {
    const index = year * 12 + (month - 1) + delta;
    const next = index - (index % 12);
    return monthPeriod(next / 12, (index % 12) + 1);
  }
  return period;
}

/** True when the period is a complete calendar month or year, so a stepper makes sense. */
export function isWellFormed(period: Period): boolean {
  return isIsoDate(period.from) && isIsoDate(period.to) && period.from <= period.to;
}

/** "2026-03" for the month input, or "" when the period is not a month. */
export function monthText(period: Period): string {
  return period.from.slice(0, 7);
}

export function parseMonthText(text: string): Period | null {
  const match = /^(\d{4})-(\d{2})$/.exec(text);
  if (match === null) return null;
  const month = Number(match[2]);
  return month >= 1 && month <= 12 ? monthPeriod(Number(match[1]), month) : null;
}

export function currentMonth(today: Date = new Date()): Period {
  return monthPeriod(today.getFullYear(), today.getMonth() + 1);
}

/** The inclusive date range of a "yyyy-mm" month column of the matrix, as a filter pair. */
export function monthRange(month: string): { from: string; to: string } {
  const period = parseMonthText(month);
  return period === null ? { from: month, to: month } : { from: period.from, to: period.to };
}

/** The part of `range` inside `period`: a month cell of a custom range never reaches outside the range. */
export function clampRange(
  range: { from: string; to: string },
  period: Period,
): { from: string; to: string } {
  return {
    from: range.from > period.from ? range.from : period.from,
    to: range.to < period.to ? range.to : period.to,
  };
}
