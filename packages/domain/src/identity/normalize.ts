// ID v1 description normalization (ADR 0013), frozen with the ID version.

const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u00AD]/gu;
const HEBREW_POINTS = /[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/gu;
const QUOTES_SINGLE = /[\u2018\u2019\u02BC\u05F3]/gu;
const QUOTES_DOUBLE = /[\u201C\u201D\u201E\u05F4]/gu;
const DASHES = /[\u2011-\u2014\u2212\u05BE]/gu;
// Whitespace and control characters (C0, DEL, C1), plus every Unicode space.
// eslint-disable-next-line no-control-regex -- matching control characters is the point (ADR 0013 step 5)
const SPACE_OR_CONTROL = /[\s\u0000-\u001F\u007F-\u009F]+/gu;

/**
 * The single normalization used by the ID, the search and the rule matcher.
 * Order: NFKC, drop invisible marks, drop Hebrew points, map quotes and dashes,
 * collapse whitespace and trim, lower-case (locale independent).
 */
export function normalizeDescription(text: string): string {
  return text
    .normalize("NFKC")
    .replace(INVISIBLE, "")
    .replace(HEBREW_POINTS, "")
    .replace(QUOTES_SINGLE, "'")
    .replace(QUOTES_DOUBLE, '"')
    .replace(DASHES, "-")
    .replace(SPACE_OR_CONTROL, " ")
    .trim()
    .toLowerCase();
}
