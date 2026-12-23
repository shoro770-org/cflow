import { normalizeDescription } from "@cflow/domain/identity";
import type { RowErrorCode } from "../types.js";
import type { LedgerReader } from "./ledger-reader.js";
import { computeAdoption, type AdoptionPlan, type AdoptionPreview } from "./adoption.js";
import { identifyRows, type IdentifiedRow } from "./identify.js";
import type { StagedImport } from "./store.js";

const SAMPLE_SIZE = 10;

export type ChangedRowReason = "reference_differs" | "reference_on_other_row";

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
  /**
   * "Possible changed row" notes (ADR 0013 reference_mode `check`, scenario S10): the row is still decided by its
   * ID alone; the note only tells the user that the provider's reference disagrees with what is stored.
   * `reference_differs`: a duplicate whose reference is not the one stored for that content.
   * `reference_on_other_row`: a new row whose reference is already stored on another row of the account.
   * Line numbers and IDs only; the reference value itself never leaves the server.
   */
  readonly changedRows: readonly {
    readonly line: number;
    readonly existingId: string;
    readonly reason: ChangedRowReason;
  }[];
  /**
   * The adoption step (ADR 0021): proposed pairs of an incoming row with an unmatched legacy row, side by side.
   * The counts in `counts` are unchanged; a proposed pair is still counted in `counts.new` until it is confirmed.
   */
  readonly adoption: AdoptionPreview;
  readonly warnings: {
    /**
     * The file's rows name more than one card or account, and all of them go to the chosen one. A count only: the
     * file's identifiers are never shown (FR-MGT-07#3).
     */
    readonly severalAccounts?: { readonly accounts: number };
    /** New rows that another account of this provider already holds: same date, direction, amount and description. */
    readonly inOtherAccount?: { readonly rows: number };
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
  return (await buildPreviewWithPlan(staged, ledger)).preview;
}

/** The preview plus the adoption plan (pairs by file line and legacy ID) that the commit validates choices against. */
export async function buildPreviewWithPlan(
  staged: StagedImport,
  ledger: LedgerReader,
): Promise<{ preview: Preview; plan: AdoptionPlan }> {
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
  const named = new Set(parsed.rows.map((r) => r.account?.trim() ?? "").filter((a) => a !== ""));
  if (named.size > 1) warnings.severalAccounts = { accounts: named.size };
  if (fresh.length > 0) {
    const dates = [...new Set(fresh.map((r) => r.row.originalDate))];
    const amounts = [...new Set(fresh.map((r) => r.row.amountMinor.toString()))];
    const others = new Set(
      (await ledger.rowsOfOtherAccounts(provider, accountKey, dates, amounts)).map((r) =>
        JSON.stringify([r.date, r.direction, r.amountMinor, r.description]),
      ),
    );
    const elsewhere = fresh.filter(({ row }) =>
      others.has(
        JSON.stringify([
          row.originalDate,
          row.direction,
          row.amountMinor.toString(),
          normalizeDescription(row.description),
        ]),
      ),
    ).length;
    if (elsewhere > 0) warnings.inOtherAccount = { rows: elsewhere };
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

  const changedRows = await findChangedRows(identified, existing, accountKey, ledger);

  const adoption = await computeAdoption({
    accountKey,
    identified,
    existing,
    ledger,
  });

  const zeroAmountLines = parsed.rows
    .filter((r) => r.notes.includes("zero_amount"))
    .map((r) => r.line);
  const preview: Preview = {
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
    changedRows,
    adoption: adoption.preview,
    warnings,
  };
  return { preview, plan: adoption.plan };
}

/**
 * The reference check of ADR 0013 (reference_mode `check`, the V1 default when the template maps a reference
 * column). Rows without a reference are never noted. Within one content group the file's references are matched
 * against the stored ones as a set, so identical rows that only arrive in another order are not noted.
 */
async function findChangedRows(
  identified: readonly IdentifiedRow[],
  existing: ReadonlySet<string>,
  accountKey: string,
  ledger: LedgerReader,
): Promise<Preview["changedRows"]> {
  const withRef = identified.filter((r) => r.row.reference !== null && r.row.reference !== "");
  if (withRef.length === 0) return [];
  const stored = await ledger.storedReferences([...new Set(withRef.map((r) => r.contentKey))]);
  const fileRefs = new Map<string, Set<string>>();
  for (const r of withRef) {
    fileRefs.set(
      r.contentKey,
      (fileRefs.get(r.contentKey) ?? new Set<string>()).add(r.row.reference ?? ""),
    );
  }
  const fresh = withRef.filter((r) => !existing.has(r.id));
  const holders = await ledger.referenceHolders(accountKey, [
    ...new Set(fresh.map((r) => r.row.reference ?? "")),
  ]);

  const notes: { line: number; existingId: string; reason: ChangedRowReason }[] = [];
  for (const r of withRef) {
    const ref = r.row.reference ?? "";
    if (existing.has(r.id)) {
      const storedRefs = stored.get(r.contentKey) ?? [];
      // A stored row without a reference says nothing; one whose reference another file row carries is matched.
      const unmatched = storedRefs.filter((s) => !(fileRefs.get(r.contentKey)?.has(s) ?? false));
      if (!storedRefs.includes(ref) && unmatched.length > 0) {
        notes.push({ line: r.row.line, existingId: r.id, reason: "reference_differs" });
      }
    } else {
      const other = (holders.get(ref) ?? []).find((h) => h.contentKey !== r.contentKey);
      if (other !== undefined) {
        notes.push({ line: r.row.line, existingId: other.id, reason: "reference_on_other_row" });
      }
    }
  }
  return notes.sort((a, b) => a.line - b.line);
}
