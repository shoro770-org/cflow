import { parseAmountText, toMinor, type Minor } from "@cflow/domain";
import type { Cell, RowErrorCode } from "./types.js";

const MAX_MINOR = 9_999_999_999n; // 99,999,999.99 (FR-IMP-08)
const NOISE = 0.000001;

export type AmountResult =
  | { readonly ok: true; readonly value: Minor; readonly noise: boolean }
  | { readonly ok: false; readonly code: RowErrorCode };

function bounded(value: Minor, noise: boolean): AmountResult {
  const magnitude = value < 0n ? -value : value;
  return magnitude > MAX_MINOR
    ? { ok: false, code: "amount_too_large" }
    : { ok: true, value, noise };
}

/** Nearest two-decimal value of a number's shortest text, and its distance, without float rounding of the money itself. */
function nearestTwoDecimals(text: string): { minor: Minor; distance: number } | null {
  if (text.includes("e")) return { minor: toMinor(0n), distance: Math.abs(Number(text)) };
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text);
  if (match === null) return null;
  const [, sign, whole = "", fraction = ""] = match;
  const padded = fraction.padEnd(3, "0");
  const rest = Number(`0.${padded.slice(2)}`); // part of a hundredth, 0 to below 1
  const up = rest >= 0.5;
  const magnitude = BigInt(whole + padded.slice(0, 2)) + (up ? 1n : 0n);
  return {
    minor: toMinor(sign === "-" ? -magnitude : magnitude),
    distance: (up ? 1 - rest : rest) / 100,
  };
}

function numberCell(value: number): AmountResult {
  if (!Number.isFinite(value)) return { ok: false, code: "amount_not_a_number" };
  if (Math.abs(value) >= 1e9) return { ok: false, code: "amount_too_large" };
  // A spreadsheet number is a binary double: use its shortest round-trip text first (ADR 0017).
  const text = String(value);
  if (!text.includes("e")) {
    const exact = parseAmountText(text);
    if (exact.ok) return bounded(exact.value, false);
  }
  // Floating-point noise only (ADR 0017): a value within 0.000001 of a two-decimal value, read from its text.
  const near = nearestTwoDecimals(text);
  if (near !== null && near.distance <= NOISE + 1e-12) return bounded(near.minor, true);
  return { ok: false, code: "amount_precision" };
}

/** Reads an amount cell. Text is exact or rejected; only a number cell may carry floating-point noise. */
export function parseAmountCell(cell: Cell): AmountResult {
  if (typeof cell === "number") return numberCell(cell);
  if (typeof cell !== "string") return { ok: false, code: "amount_not_a_number" };
  const parsed = parseAmountText(cell);
  return parsed.ok ? bounded(parsed.value, false) : { ok: false, code: parsed.reason };
}

export type DateResult =
  | { readonly ok: true; readonly iso: string }
  | { readonly ok: false; readonly code: "date_invalid" | "date_pattern_mismatch" };

const patternCache = new Map<string, RegExp>();

/** Tokens: DD, D, MM, M (2 digits, or 1 to 2 for the single-letter form), YYYY, YY. Anything else is literal. */
function compile(pattern: string): RegExp {
  const cached = patternCache.get(pattern);
  if (cached !== undefined) return cached;
  const source = pattern.replace(/YYYY|YY|DD|D|MM|M|[^YDM]+/g, (token) => {
    switch (token) {
      case "YYYY":
        return "(?<Y>\\d{4})";
      case "YY":
        return "(?<y>\\d{2})";
      case "DD":
        return "(?<D>\\d{2})";
      case "D":
        return "(?<D>\\d{1,2})";
      case "MM":
        return "(?<M>\\d{2})";
      case "M":
        return "(?<M>\\d{1,2})";
      default:
        return token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
  });
  const regex = new RegExp(`^${source}$`);
  patternCache.set(pattern, regex);
  return regex;
}

function iso(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Reads a date cell by the template's pattern; a date is never guessed or corrected. Spreadsheet
 * date cells are read from their UTC fields, so no time-zone shift can move the day.
 */
export function parseDateCell(cell: Cell, pattern: string, twoDigitYearBase: number): DateResult {
  if (cell instanceof Date) {
    if (Number.isNaN(cell.getTime())) return { ok: false, code: "date_invalid" };
    return { ok: true, iso: iso(cell.getUTCFullYear(), cell.getUTCMonth() + 1, cell.getUTCDate()) };
  }
  if (typeof cell !== "string") return { ok: false, code: "date_pattern_mismatch" };
  const groups = compile(pattern).exec(cell.trim())?.groups;
  if (groups === undefined) return { ok: false, code: "date_pattern_mismatch" };
  const year =
    groups["Y"] !== undefined ? Number(groups["Y"]) : twoDigitYearBase + Number(groups["y"]);
  const month = Number(groups["M"]);
  const day = Number(groups["D"]);
  const probe = new Date(Date.UTC(2000, month - 1, day));
  probe.setUTCFullYear(year);
  const real =
    month >= 1 &&
    month <= 12 &&
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day;
  return real ? { ok: true, iso: iso(year, month, day) } : { ok: false, code: "date_invalid" };
}
