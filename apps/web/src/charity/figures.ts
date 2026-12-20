import { formatMicro, toMicro, type Micro } from "@cflow/domain";
import type { CharityFigures, CharityResponse } from "@cflow/contracts";
import { monthPeriod, stepPeriod, type Period } from "../dashboard/period.js";
import { monthLabel } from "../dashboard/format.js";

// Which charity period a screen shows and how its figures are read from the response (FR-CHR-08, D-063).
// Charity always covers a whole calendar month or year by the original date (D-041); a custom dashboard range
// shows the whole month that contains it, or the calendar year when it spans months (the later year when it
// spans years, Q-043 default). Nothing here adds or rounds money: figures are picked and formatted only.
export type Unit = "month" | "year";

export interface CharityPeriod {
  unit: Unit;
  /** `YYYY-MM` for a month, `YYYY` for a year. */
  key: string;
}

export function periodOfPage(period: Period): CharityPeriod {
  if (period.mode === "month") return { unit: "month", key: period.from.slice(0, 7) };
  if (period.mode === "year") return { unit: "year", key: period.from.slice(0, 4) };
  return period.from.slice(0, 7) === period.to.slice(0, 7)
    ? { unit: "month", key: period.from.slice(0, 7) }
    : { unit: "year", key: period.to.slice(0, 4) };
}

/** The same calendar span in the other unit; a year to a month picks `today`'s month inside it, else December. */
export function switchUnit(
  current: CharityPeriod,
  unit: Unit,
  today: Date = new Date(),
): CharityPeriod {
  if (current.unit === unit) return current;
  if (unit === "year") return { unit, key: current.key.slice(0, 4) };
  const sameYear = today.getFullYear() === Number(current.key);
  const month = sameYear ? today.getMonth() + 1 : 12;
  return { unit, key: `${current.key}-${String(month).padStart(2, "0")}` };
}

export function stepCharity(current: CharityPeriod, delta: -1 | 1): CharityPeriod {
  const year = Number(current.key.slice(0, 4));
  const base =
    current.unit === "year"
      ? stepPeriod(
          { mode: "year", from: `${current.key}-01-01`, to: `${current.key}-12-31` },
          delta,
        )
      : stepPeriod(monthPeriod(year, Number(current.key.slice(5, 7))), delta);
  return { unit: current.unit, key: base.from.slice(0, current.unit === "year" ? 4 : 7) };
}

/** The latest month the running balance must reach for this period. */
export const throughOf = (period: CharityPeriod): string =>
  period.unit === "year" ? `${period.key}-12` : period.key;

export const periodLabel = (period: CharityPeriod, locale: string): string =>
  period.unit === "year" ? period.key : monthLabel(period.key, locale);

const ZERO: CharityFigures = {
  base: "0",
  maaser: "0",
  extra: "0",
  required: "0",
  donated: "0",
  remaining: "0",
  carriedIn: "0",
  closing: "0",
};

/** The figures of the period; a period before the first tracked month has none and reads as zeros. */
export function figuresOf(data: CharityResponse, period: CharityPeriod): CharityFigures {
  const found =
    period.unit === "year"
      ? data.years.find((y) => y.year === period.key)
      : data.months.find((m) => m.month === period.key);
  return found ?? ZERO;
}

/** Exact display of a `Micro` decimal string (display option A, D-053): 2 to 6 decimals, never rounded. */
export const microText = (value: string): string => formatMicro(toMicro(BigInt(value)) as Micro);

export const isNegative = (value: string): boolean => BigInt(value) < 0n;

/** Display-only progress in whole percent of required; null when required is not positive (no ratio). */
export function progressPercent(donated: string, required: string): number | null {
  const whole = BigInt(required);
  if (whole <= 0n) return null;
  const part = BigInt(donated) > 0n ? BigInt(donated) : 0n;
  const percent = (part * 100n) / whole;
  return Number(percent > 100n ? 100n : percent);
}
