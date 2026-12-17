import { formatMinor, type Minor } from "@cflow/domain";

// Formatting utilities (F-06). Money goes through the exact money module (ADR 0015); dates are
// IsoDate strings (YYYY-MM-DD) shown with Intl in the Hebrew locale and Gregorian calendar, never via JS Date
// arithmetic on transaction dates.
export type IsoDate = string;

export function formatAmount(value: Minor): string {
  return formatMinor(value);
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatIsoDate(value: IsoDate, locale: string): string {
  const match = ISO_DATE.exec(value);
  if (match === null) throw new Error("Invalid IsoDate");
  // Noon UTC avoids any day shift; the Date is used only to name the already-known calendar day.
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    calendar: "gregory",
    dateStyle: "medium",
  }).format(date);
}
