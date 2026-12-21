import type { CategoryKind } from "@cflow/domain";

// M8-04: the reconciliation report of a legacy migration (migration-spec section 8, FR-MIG-02). It compares the
// legacy sheet, row by row, with the rows now stored under the same ids, per category and calendar month on the
// ORIGINAL-date basis (FR-DATE-05), exactly in minor units. The report holds aggregates only: no description,
// no id and no file content, so it stays reproducible after later re-parenting or category changes (ADR 0018).
// The function is pure: the caller reads the stored rows.

/** Which reserved category a row belongs to; null for an ordinary category. */
export type ReservedCategory = "unclassified" | "internal_transfer" | null;

/** One sheet row, as the sheet says it (category by the sheet's own name). */
export interface SourceRow {
  /** The transaction id the row gets; null when the row could not be placed (it has no stored counterpart). */
  readonly id: string | null;
  readonly originalDate: string;
  readonly direction: "debit" | "credit";
  readonly amountMinor: bigint;
  readonly description: string;
  /** Category name, or the reserved key for an unclassified or internal-transfer row. */
  readonly category: string;
  readonly reserved: ReservedCategory;
  /** Null when the sheet's category is unknown; the sign then follows the direction alone. */
  readonly kind: CategoryKind | null;
  readonly maaserFlag: boolean;
  readonly isRefund: boolean;
}

/** One stored row, as the ledger holds it now. */
export interface StoredRow {
  readonly originalDate: string;
  readonly direction: "debit" | "credit";
  readonly amountMinor: bigint;
  readonly description: string;
  readonly category: string;
  readonly reserved: ReservedCategory;
  readonly kind: CategoryKind;
  readonly maaserFlag: boolean;
  readonly isRefund: boolean;
}

/** Amounts are integer minor units written as decimal strings (exact in JSON). */
export interface ReconciliationCell {
  readonly category: string;
  readonly reserved: boolean;
  readonly month: string;
  readonly source: string;
  readonly migrated: string;
  /** Source minus migrated. */
  readonly difference: string;
}

export interface ReconciliationLine {
  readonly month: string;
  readonly sourceCount: number;
  readonly sourceTotal: string;
  readonly migratedCount: number;
  readonly migratedTotal: string;
}

export interface ReconciliationReport {
  readonly basis: "original_date";
  readonly cells: readonly ReconciliationCell[];
  /** Cells whose difference is not zero, with and without the internal-transfer category (D-084). */
  readonly differences: number;
  readonly differencesWithoutTransfers: number;
  /** Internal transfers per month, outside the category totals (the sheet may or may not have counted them). */
  readonly internalTransfers: readonly ReconciliationLine[];
  /** Refunds per month: count and amount, in addition to their (negative) effect on the category totals. */
  readonly refunds: readonly ReconciliationLine[];
  readonly unclassified: readonly ReconciliationLine[];
  readonly sourceRows: number;
  /** Sheet rows with no stored counterpart (could not be placed, or removed by an undo). */
  readonly missingFromLedger: number;
  /** Sheet rows whose stored row differs in date, direction, amount, description, category or ma'aser flag. */
  readonly differingFromStored: number;
  /** The grand totals agree to the agora. */
  readonly matches: boolean;
}

/** Signed effect on a category total: refunds are negative (ADR 0015); income categories count credits. */
function effect(kind: CategoryKind | null, direction: "debit" | "credit", amount: bigint): bigint {
  const positive = kind === "income" ? direction === "credit" : direction === "debit";
  return positive ? amount : -amount;
}

const month = (date: string): string => date.slice(0, 7);

interface Totals {
  count: number;
  total: bigint;
}
const zero = (): Totals => ({ count: 0, total: 0n });

interface Side {
  category: string;
  reserved: ReservedCategory;
  date: string;
  kind: CategoryKind | null;
  direction: "debit" | "credit";
  amountMinor: bigint;
  isRefund: boolean;
}

function lines(
  source: readonly Side[],
  migrated: readonly Side[],
  pick: (s: Side) => boolean,
  amountOf: (s: Side) => bigint,
): ReconciliationLine[] {
  const months = new Map<string, { source: Totals; migrated: Totals }>();
  const add = (rows: readonly Side[], which: "source" | "migrated"): void => {
    for (const s of rows) {
      if (!pick(s)) continue;
      const entry = months.get(month(s.date)) ?? { source: zero(), migrated: zero() };
      entry[which].count += 1;
      entry[which].total += amountOf(s);
      months.set(month(s.date), entry);
    }
  };
  add(source, "source");
  add(migrated, "migrated");
  return [...months]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([m, v]) => ({
      month: m,
      sourceCount: v.source.count,
      sourceTotal: v.source.total.toString(),
      migratedCount: v.migrated.count,
      migratedTotal: v.migrated.total.toString(),
    }));
}

/**
 * Compares the sheet rows with the stored rows. `stored` maps a transaction id to the row now in the ledger; a
 * sheet row whose id is not there counts as missing and shows up as a difference in its category and month.
 */
export function reconcile(
  source: readonly SourceRow[],
  stored: ReadonlyMap<string, StoredRow>,
): ReconciliationReport {
  const sourceSides: Side[] = source.map((r) => ({
    category: r.category,
    reserved: r.reserved,
    date: r.originalDate,
    kind: r.kind,
    direction: r.direction,
    amountMinor: r.amountMinor,
    isRefund: r.isRefund,
  }));
  const migratedSides: Side[] = [];
  let missing = 0;
  let differing = 0;
  for (const r of source) {
    const s = r.id === null ? undefined : stored.get(r.id);
    if (s === undefined) {
      missing += 1;
      continue;
    }
    migratedSides.push({
      category: s.category,
      reserved: s.reserved,
      date: s.originalDate,
      kind: s.kind,
      direction: s.direction,
      amountMinor: s.amountMinor,
      isRefund: s.isRefund,
    });
    if (
      s.originalDate !== r.originalDate ||
      s.direction !== r.direction ||
      s.amountMinor !== r.amountMinor ||
      s.description !== r.description ||
      s.category !== r.category ||
      s.reserved !== r.reserved ||
      s.maaserFlag !== r.maaserFlag
    )
      differing += 1;
  }

  const sums = new Map<
    string,
    { category: string; reserved: boolean; month: string; source: bigint; migrated: bigint }
  >();
  const add = (rows: readonly Side[], which: "source" | "migrated"): void => {
    for (const s of rows) {
      const key = `${s.reserved ?? "name"}\u0000${s.category}\u0000${month(s.date)}`;
      const cell = sums.get(key) ?? {
        category: s.category,
        reserved: s.reserved !== null,
        month: month(s.date),
        source: 0n,
        migrated: 0n,
      };
      cell[which] += effect(s.kind, s.direction, s.amountMinor);
      sums.set(key, cell);
    }
  };
  add(sourceSides, "source");
  add(migratedSides, "migrated");
  const all = [...sums.values()].sort(
    (a, b) =>
      Number(a.reserved) - Number(b.reserved) ||
      a.category.localeCompare(b.category) ||
      a.month.localeCompare(b.month),
  );
  const cells: ReconciliationCell[] = all.map((c) => ({
    category: c.category,
    reserved: c.reserved,
    month: c.month,
    source: c.source.toString(),
    migrated: c.migrated.toString(),
    difference: (c.source - c.migrated).toString(),
  }));
  const differs = (c: (typeof all)[number]): boolean => c.source !== c.migrated;
  const signed = (s: Side): bigint => effect(s.kind, s.direction, s.amountMinor);
  const sumOf = (rows: readonly Side[]): bigint => rows.reduce((a, s) => a + signed(s), 0n);

  return {
    basis: "original_date",
    cells,
    differences: all.filter(differs).length,
    differencesWithoutTransfers: all.filter(
      (c) => differs(c) && !(c.reserved && c.category === "internal_transfer"),
    ).length,
    internalTransfers: lines(
      sourceSides,
      migratedSides,
      (s) => s.reserved === "internal_transfer",
      signed,
    ),
    refunds: lines(
      sourceSides,
      migratedSides,
      (s) => s.isRefund,
      (s) => s.amountMinor,
    ),
    unclassified: lines(sourceSides, migratedSides, (s) => s.reserved === "unclassified", signed),
    sourceRows: source.length,
    missingFromLedger: missing,
    differingFromStored: differing,
    matches: all.every((c) => !differs(c)) && sumOf(sourceSides) === sumOf(migratedSides),
  };
}
