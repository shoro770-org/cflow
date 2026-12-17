// Exact money (ADR 0015, NFR-MONEY-01): integer units only, never a floating-point number.
// `Minor` is integer agorot, `Micro` is 1/10,000 of an agora (10^-6 shekel). No rounding, no division.

export type Minor = bigint & { readonly __unit: "Minor" };
export type Micro = bigint & { readonly __unit: "Micro" };

export const MICRO_PER_MINOR = 10_000n;

export function toMinor(value: bigint): Minor {
  return value as Minor;
}

export function toMicro(value: bigint): Micro {
  return value as Micro;
}

export function minorToMicro(value: Minor): Micro {
  return toMicro(value * MICRO_PER_MINOR);
}

export function sumMinor(values: readonly Minor[]): Minor {
  let total = 0n;
  for (const value of values) total += value;
  return toMinor(total);
}

export function sumMicro(values: readonly Micro[]): Micro {
  let total = 0n;
  for (const value of values) total += value;
  return toMicro(total);
}

export type ParseAmountResult =
  | { readonly ok: true; readonly value: Minor }
  | { readonly ok: false; readonly reason: "amount_not_a_number" | "amount_precision" };

const AMOUNT_TEXT = /^(-)?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?$/;

/**
 * Reads an amount as written in a provider file ("1,234.50", "12.350", "420.5").
 * More than two significant decimals is rejected as `amount_precision`; nothing is rounded.
 */
export function parseAmountText(text: string): ParseAmountResult {
  const match = AMOUNT_TEXT.exec(text.trim());
  if (match === null) return { ok: false, reason: "amount_not_a_number" };
  const [, sign, integerPart = "", fraction = ""] = match;
  const significant = fraction.replace(/0+$/, "");
  if (significant.length > 2) return { ok: false, reason: "amount_precision" };
  const cents = BigInt(integerPart.replaceAll(",", "")) * 100n + BigInt(significant.padEnd(2, "0"));
  return { ok: true, value: toMinor(sign === "-" ? -cents : cents) };
}

function decimalString(
  value: bigint,
  decimals: number,
  minDecimals: number,
  group: boolean,
): string {
  const negative = value < 0n;
  const digits = (negative ? -value : value).toString().padStart(decimals + 1, "0");
  const whole = digits.slice(0, digits.length - decimals);
  let fraction = digits.slice(digits.length - decimals);
  fraction = fraction.replace(/0+$/, "").padEnd(minDecimals, "0");
  const wholeText = group ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : whole;
  const text = fraction === "" ? wholeText : `${wholeText}.${fraction}`;
  return negative ? `-${text}` : text;
}

/** Wire format for amounts (API, CSV, export): plain decimal string, always two decimals. */
export function minorToDecimalString(value: Minor): string {
  return decimalString(value, 2, 2, false);
}

/** Wire format for derived charity values: plain decimal string, 2 to 6 decimals, exact. */
export function microToDecimalString(value: Micro): string {
  return decimalString(value, 6, 2, false);
}

/** Strict inverse of `minorToDecimalString`; throws on anything else. */
export function decimalStringToMinor(text: string): Minor {
  if (!/^-?\d+\.\d{2}$/.test(text)) throw new Error("Invalid money string");
  const negative = text.startsWith("-");
  const cents = BigInt(text.replace("-", "").replace(".", ""));
  return toMinor(negative ? -cents : cents);
}

/** Display option A (D-053): as many decimals as needed, at least 2, at most 6, grouped thousands. */
export function formatMicro(value: Micro): string {
  return decimalString(value, 6, 2, true);
}

/** Display of a transaction amount: always two decimals, grouped thousands. */
export function formatMinor(value: Minor): string {
  return decimalString(value, 2, 2, true);
}
