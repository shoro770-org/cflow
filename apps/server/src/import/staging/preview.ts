import type { RowErrorCode } from "../types.js";
import type { LedgerReader } from "./ledger-reader.js";
import { identifyRows } from "./identify.js";
import type { StagedImport } from "./store.js";

const SAMPLE_SIZE = 10;

export interface PreviewRow {
  readonly line: number;
  readonly date: string;
  readonly direction: "debit" | "credit";
  /** Agorot as a decimal string (money is never a JSON number). */
  readonly amountMinor: string;
  readonly description: string;
}

export interface Preview {
  readonly counts: {
    readonly new: number;
    readonly duplicate: number;
    readonly unparseable: number;
    readonly zeroAmount: number;
    readonly floatNoiseNormalized: number;
  };
  readonly sample: readonly PreviewRow[];
  /** Each duplicate: the file line and the ID of the transaction that already exists. */
  readonly duplicates: readonly { line: number; existingId: string }[];
  readonly unparseable: readonly { line: number; code: RowErrorCode }[];
  readonly zeroAmountLines: readonly number[];
  /** Groups of identical rows in the file: how many in the file, how many already stored, how many to add. */
  readonly groups: readonly {
    /** The file line of the first row of the group. */
    readonly line: number;
    readonly date: string;
    readonly direction: "debit" | "credit";
    readonly amountMinor: string;
    readonly description: string;
    readonly inFile: number;
    readonly inLedger: number;
    readonly toAdd: number;
  }[];
  readonly warnings: {
    /** New rows on dates that already hold rows of the account (descriptions may differ between exports). */
    readonly sameDayOtherBatch?: { readonly rows: number; readonly dates: readonly string[] };
    /** New rows dated in months before the latest imported date (ADR 0019 improvement 5). */
    readonly lateArrival?: {
      readonly rows: number;
      readonly latestImportedDate: string;
      readonly byMonth: readonly { month: string; rows: number }[];
      readonly inApprovedMonths: number;
    };
  };
}

/**
 * Computes what a commit would do with a staged import, from read-only ledger questions. It writes
 * nothing; the commit (M2-05) recomputes under the advisory lock.
 */
export async function buildPreview(staged: StagedImport, ledger: LedgerReader): Promise<Preview> {
  const { provider, accountKey, parsed } = staged;
  const identified = identifyRows(parsed.rows, provider, accountKey);
  const existing = await ledger.existingIds(identified.map((r) => r.id));
  const fresh = identified.filter((r) => !existing.has(r.id));

  const groupStats = new Map<number, { first: (typeof identified)[number]; file: number }>();
  for (const r of identified) {
    const stat = groupStats.get(r.group) ?? { first: r, file: 0 };
    stat.file += 1;
    groupStats.set(r.group, stat);
  }
  const held = await ledger.contentCounts([...groupStats.values()].map((g) => g.first.contentKey));
  // A group is reported when the file repeats a row or when the ledger holds more copies than the file (R-007).
  const groups = [...groupStats.values()]
    .map((g) => ({ g, stored: held.get(g.first.contentKey) ?? 0 }))
    .filter(({ g, stored }) => g.file > 1 || stored > g.file)
    .map(({ g, stored }) => ({
      line: g.first.row.line,
      date: g.first.row.originalDate,
      direction: g.first.row.direction,
      amountMinor: g.first.row.amountMinor.toString(),
      description: g.first.row.description,
      inFile: g.file,
      inLedger: stored,
      toAdd: Math.max(0, g.file - stored),
    }));

  const warnings: { -readonly [K in keyof Preview["warnings"]]: Preview["warnings"][K] } = {};
  if (fresh.length > 0) {
    const dates = [...new Set(fresh.map((r) => r.row.originalDate))];
    const sameDay = await ledger.datesWithRows(accountKey, dates);
    const hits = fresh.filter((r) => sameDay.has(r.row.originalDate));
    if (hits.length > 0) {
      warnings.sameDayOtherBatch = {
        rows: hits.length,
        dates: [...new Set(hits.map((r) => r.row.originalDate))].sort(),
      };
    }
    const latest = await ledger.latestDate(accountKey);
    if (latest !== null) {
      const latestMonth = latest.slice(0, 7);
      const early = fresh.filter((r) => r.row.originalDate.slice(0, 7) < latestMonth);
      if (early.length > 0) {
        const approved = await ledger.approvedMonths(accountKey);
        const byMonth = new Map<string, number>();
        for (const r of early) {
          const month = r.row.originalDate.slice(0, 7);
          byMonth.set(month, (byMonth.get(month) ?? 0) + 1);
        }
        warnings.lateArrival = {
          rows: early.length,
          latestImportedDate: latest,
          byMonth: [...byMonth]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([month, rows]) => ({ month, rows })),
          inApprovedMonths: early.filter((r) => approved.has(r.row.originalDate.slice(0, 7)))
            .length,
        };
      }
    }
  }

  const zeroAmountLines = parsed.rows
    .filter((r) => r.notes.includes("zero_amount"))
    .map((r) => r.line);
  return {
    counts: {
      new: fresh.length,
      duplicate: identified.length - fresh.length,
      unparseable: parsed.errors.length,
      zeroAmount: zeroAmountLines.length,
      floatNoiseNormalized: parsed.rows.filter((r) => r.warnings.includes("float_noise_normalized"))
        .length,
    },
    sample: fresh.slice(0, SAMPLE_SIZE).map(({ row }) => ({
      line: row.line,
      date: row.originalDate,
      direction: row.direction,
      amountMinor: row.amountMinor.toString(),
      description: row.description,
    })),
    duplicates: identified
      .filter((r) => existing.has(r.id))
      .map((r) => ({ line: r.row.line, existingId: r.id })),
    unparseable: parsed.errors.map((e) => ({ line: e.line, code: e.code })),
    zeroAmountLines,
    groups,
    warnings,
  };
}
