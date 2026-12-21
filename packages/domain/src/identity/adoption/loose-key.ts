import { normalizeDescription } from "../normalize.js";

// ADR 0021 section 2: the loose key and the pair classes of the adoption step. Pure functions with integer
// thresholds; there is no fuzzy score, no edit distance and no word reordering.

/** The thresholds of ADR 0021, in one object; changing them needs a new ADR. */
export const ADOPTION_CONFIG = {
  /** Class B: the shorter loose key has at least this many characters. */
  minShorterChars: 6,
  /** Class B: the shorter loose key covers at least this percent of the longer one. */
  minCoveragePercent: 60,
} as const;

const COMBINING_MARKS = /\p{M}/gu;
const KEEP_LETTER_OR_NUMBER = /[^\p{L}\p{N}]/gu;
const FINAL_LETTERS: Readonly<Record<string, string>> = {
  "\u05DA": "\u05DB",
  "\u05DD": "\u05DE",
  "\u05DF": "\u05E0",
  "\u05E3": "\u05E4",
  "\u05E5": "\u05E6",
};
const FINAL_LETTER = /[\u05DA\u05DD\u05DF\u05E3\u05E5]/gu;

/**
 * The loose key K(x): normalizeDescription, NFD without combining marks, Hebrew final letters folded to their
 * regular forms, then only letters and numbers kept.
 */
export function looseKey(text: string): string {
  return normalizeDescription(text)
    .normalize("NFD")
    .replace(COMBINING_MARKS, "")
    .replace(FINAL_LETTER, (c) => FINAL_LETTERS[c] ?? c)
    .replace(KEEP_LETTER_OR_NUMBER, "");
}

export type PairClass = "A" | "B";

const length = (text: string): number => Array.from(text).length;

/**
 * The class of a (legacy text, incoming text) pair, or null when the texts do not match. Class A: equal loose
 * keys (same text with other punctuation, spacing or final letters). Class B: one key is one contiguous part of
 * the other, at least 6 characters and at least 60 percent of the longer. Equal normalized texts (the exact
 * case) are class A here: they only reach this step when the IDs differ for another reason, the installment
 * extras (ADR 0013, ADR 0019), which is why installments always go through adoption.
 */
export function classifyPair(legacyText: string, incomingText: string): PairClass | null {
  if (normalizeDescription(legacyText) === normalizeDescription(incomingText)) return "A";
  const a = looseKey(legacyText);
  const b = looseKey(incomingText);
  if (a === b) return a === "" ? null : "A";
  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  const shortLen = length(shorter);
  const longLen = length(longer);
  if (
    shortLen >= ADOPTION_CONFIG.minShorterChars &&
    100 * shortLen >= ADOPTION_CONFIG.minCoveragePercent * longLen &&
    longer.includes(shorter)
  ) {
    return "B";
  }
  return null;
}

/** A run of characters of a loose key, marked when it is not shared with the other key. */
export interface DiffSegment {
  readonly text: string;
  readonly changed: boolean;
}

const DIFF_LIMIT = 400;

function segments(chars: readonly string[], keep: readonly boolean[]): DiffSegment[] {
  const out: { text: string; changed: boolean }[] = [];
  chars.forEach((c, i) => {
    const changed = !keep[i];
    const last = out[out.length - 1];
    if (last !== undefined && last.changed === changed) last.text += c;
    else out.push({ text: c, changed });
  });
  return out;
}

/**
 * Character-level difference of the two loose keys (longest common subsequence): the removed characters of
 * the legacy key and the inserted characters of the incoming key are the `changed` segments.
 */
export function diffLooseKeys(
  legacyText: string,
  incomingText: string,
): { legacy: DiffSegment[]; incoming: DiffSegment[] } {
  const a = Array.from(looseKey(legacyText));
  const b = Array.from(looseKey(incomingText));
  if (a.length > DIFF_LIMIT || b.length > DIFF_LIMIT) {
    return {
      legacy: segments(
        a,
        a.map(() => false),
      ),
      incoming: segments(
        b,
        b.map(() => false),
      ),
    };
  }
  const width = b.length + 1;
  const table = new Uint16Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i * width + j] =
        a[i] === b[j]
          ? (table[(i + 1) * width + j + 1] as number) + 1
          : Math.max(table[(i + 1) * width + j] as number, table[i * width + j + 1] as number);
    }
  }
  const keepA = a.map(() => false);
  const keepB = b.map(() => false);
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      keepA[i] = true;
      keepB[j] = true;
      i++;
      j++;
    } else if ((table[(i + 1) * width + j] as number) >= (table[i * width + j + 1] as number)) i++;
    else j++;
  }
  return { legacy: segments(a, keepA), incoming: segments(b, keepB) };
}
