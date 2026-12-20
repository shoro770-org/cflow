import { parseAmountText, toMinor, type Minor, type ParseAmountResult } from "../money/index.js";

/**
 * Absolute amount in agorot from the text or the number of a provider file (ADR 0013).
 * "1,234.50" and the number 1234.5 both give 123450; more than two decimals is
 * `amount_precision` and is never rounded. The sign is the file's direction, not part of the ID amount.
 */
export function parseAmountMinor(input: string | number): ParseAmountResult {
  const text = typeof input === "number" ? numberToPlainText(input) : input;
  if (text === null) return { ok: false, reason: "amount_not_a_number" };
  const parsed = parseAmountText(text);
  if (!parsed.ok) return parsed;
  return { ok: true, value: toMinor(parsed.value < 0n ? -parsed.value : parsed.value) };
}

function numberToPlainText(value: number): string | null {
  if (!Number.isFinite(value)) return null;
  const text = String(value);
  // Exponent notation (very large or very small numbers) is not a plain amount.
  return /e/i.test(text) ? null : text;
}

export type { Minor };
