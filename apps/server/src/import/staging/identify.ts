import { createHash } from "node:crypto";
import {
  assignOccurrences,
  buildContentKey,
  transactionId,
  type RowContent,
} from "@cflow/domain/identity";
import type { ParsedRow } from "../types.js";

/** The ID v1 inputs of a parsed row (ADR 0013, ADR 0019: an installment row carries the extra `installment=n/N`). */
export function rowContent(row: ParsedRow, provider: string, accountKey: string): RowContent {
  const installment =
    row.installmentNo !== null && row.installmentTotal !== null
      ? ([["installment", `${row.installmentNo}/${row.installmentTotal}`]] as const)
      : undefined;
  return {
    provider,
    accountKey,
    originalDate: row.originalDate,
    direction: row.direction,
    amountMinor: row.amountMinor,
    description: row.description,
    ...(installment === undefined ? {} : { extras: installment }),
  };
}

export interface IdentifiedRow {
  readonly row: ParsedRow;
  readonly id: string;
  /** Rows with the same content share a group; the group key never leaves the server. */
  readonly group: number;
  readonly occurrence: number;
  /** The stored `content_key`: SHA-256 of the canonical content without the occurrence (ADR 0013). */
  readonly contentKey: string;
  /** The ID v1 identity extras that were hashed, for `id_extras`; null when there are none. */
  readonly idExtras: string | null;
}

/** Identifies every row of a file: occurrence numbers per identical content, then the ID. */
export function identifyRows(
  rows: readonly ParsedRow[],
  provider: string,
  accountKey: string,
): IdentifiedRow[] {
  const contents = rows.map((row) => rowContent(row, provider, accountKey));
  const occurrences = assignOccurrences(contents);
  const groups = new Map<string, number>();
  return rows.map((row, index) => {
    const content = contents[index] as RowContent;
    const occurrence = occurrences[index] as number;
    const key = [
      content.originalDate,
      content.direction,
      content.amountMinor.toString(),
      content.description,
      content.extras?.map((pair: readonly string[]) => pair.join("=")).join(";") ?? "",
    ].join("\u001f");
    if (!groups.has(key)) groups.set(key, groups.size);
    return {
      row,
      id: transactionId(content, occurrence),
      group: groups.get(key) as number,
      occurrence,
      contentKey: createHash("sha256").update(buildContentKey(content), "utf8").digest("hex"),
      idExtras: content.extras?.map((pair) => pair.join("=")).join(";") ?? null,
    };
  });
}
