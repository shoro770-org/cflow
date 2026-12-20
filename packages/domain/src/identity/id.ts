import { createHash } from "node:crypto";
import type { Minor } from "../money/index.js";
import type { Direction } from "../classification/derive-type-and-refund.js";
import { normalizeDescription } from "./normalize.js";

/** Content of one parsed row; the inputs of ID v1 except the occurrence number (ADR 0013). */
export interface RowContent {
  readonly provider: string;
  readonly accountKey: string;
  /** Calendar date YYYY-MM-DD (purchase date for cards), never the effective date. */
  readonly originalDate: string;
  readonly direction: Direction;
  /** Absolute amount in agorot. */
  readonly amountMinor: Minor | bigint;
  readonly description: string;
  /** Ordered identity extras, for example [["installment", "2/12"]]. */
  readonly extras?: readonly (readonly [string, string])[];
}

const FIELD_SEP = "\u001F";
const EXTRA_SEP = "\u001E";
const VERSION_TAG = "cflow-txid-v1";

function contentFields(row: RowContent): string[] {
  const extras = (row.extras ?? [])
    .map(([name, value]) => `${name}=${normalizeDescription(value)}`)
    .join(EXTRA_SEP);
  return [
    VERSION_TAG,
    row.provider,
    row.accountKey,
    row.originalDate,
    row.direction,
    row.amountMinor.toString(),
    normalizeDescription(row.description),
    extras,
  ];
}

/** The canonical string without the occurrence number; the stored `content_key` is its hash. */
export function buildContentKey(row: RowContent): string {
  return contentFields(row).join(FIELD_SEP);
}

/** ID v1: "t1_" plus the first 32 hex characters of SHA-256 over the canonical string. */
export function transactionId(row: RowContent, occurrence: number): string {
  const canonical = [...contentFields(row), occurrence.toString()].join(FIELD_SEP);
  return `t1_${createHash("sha256").update(canonical, "utf8").digest("hex").slice(0, 32)}`;
}

/**
 * Numbers rows 1..n per identical content group, in input order. Identical rows are
 * interchangeable, so the set of (content key, occurrence) pairs does not depend on the order.
 */
export function assignOccurrences(rows: readonly RowContent[]): number[] {
  const seen = new Map<string, number>();
  return rows.map((row) => {
    const key = buildContentKey(row);
    const next = (seen.get(key) ?? 0) + 1;
    seen.set(key, next);
    return next;
  });
}
