import { toMinor } from "@cflow/domain";
import { formatAmount } from "../format/index.js";

/** Integer agorot as a decimal string (from the server) to the display text, exactly, never rounded. */
export function money(minor: string): string {
  return formatAmount(toMinor(BigInt(minor)));
}

/** "2026-03" as a month name in the display language (the Gregorian calendar, named from a fixed noon UTC). */
export function monthLabel(month: string, locale: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (match === null) return month;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1, 12));
  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    calendar: "gregory",
    month: "long",
    year: "numeric",
  }).format(date);
}

/** Display-only share in tenths of a percent ("12.3%"); never used in a calculation (dashboard UX section 4). */
export function share(part: string, whole: string): string {
  const total = BigInt(whole);
  if (total <= 0n) return "";
  const tenths = (BigInt(part) * 1000n) / total;
  const text = tenths.toString().padStart(2, "0");
  return `${text.slice(0, -1)}.${text.slice(-1)}%`;
}

export function compareMinor(a: string, b: string): number {
  const x = BigInt(a);
  const y = BigInt(b);
  return x < y ? -1 : x > y ? 1 : 0;
}
