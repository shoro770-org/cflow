import {
  diffLooseKeys,
  normalizeDescription,
  proposeAdoptions,
  type AdoptionGroup,
  type DiffSegment,
  type PairClass,
} from "@cflow/domain/identity";
import type { IdentifiedRow } from "./identify.js";
import type { LedgerReader, LegacyRowView } from "./ledger-reader.js";

// The adoption step of the import preview (M8-06, ADR 0021, ADR 0013): pairs incoming rows that are not
// duplicates by ID with unmatched `legacy` rows. Read-only; the commit applies the confirmed pairs.

/** One candidate pair as the owner sees it, side by side (ADR 0021 section 4). Text is for the screen only. */
export interface AdoptionPairView {
  readonly line: number;
  readonly legacyId: string;
  readonly class: PairClass;
  /** "date differs: sheet used the billing date". */
  readonly dateDiffers: boolean;
  readonly direction: "debit" | "credit";
  readonly amountMinor: string;
  readonly incoming: {
    readonly date: string;
    readonly billingDate: string | null;
    readonly installmentNo: number | null;
    readonly installmentTotal: number | null;
    readonly description: string;
    readonly normalized: string;
    readonly diff: readonly DiffSegment[];
  };
  readonly legacy: {
    readonly date: string;
    readonly description: string;
    readonly normalized: string;
    readonly diff: readonly DiffSegment[];
    readonly category: string;
    readonly maaserFlag: boolean;
    readonly notes: string | null;
    readonly approved: boolean;
  };
}

export interface AdoptionGroupView {
  /** The file line of the group's first incoming row; identifies the group in the screen. */
  readonly id: number;
  readonly ambiguous: boolean;
  /** Proposed pairs of a clear group; every candidate pair of an ambiguous group (the owner picks per row). */
  readonly pairs: readonly AdoptionPairView[];
}

export interface AdoptionPreview {
  readonly counters: {
    /** Incoming rows whose ID is already stored (same as `counts.duplicate`). */
    readonly duplicateById: number;
    readonly proposedA: number;
    readonly proposedB: number;
    readonly ambiguousGroups: number;
    /** Incoming rows with no candidate at all. */
    readonly new: number;
    /** Legacy rows dated in the file's range that no incoming row matched by ID or proposes. */
    readonly legacyUnmatchedInRange: number;
  };
  readonly groups: readonly AdoptionGroupView[];
}

/** The pairs by file line and legacy ID: what the commit validates the owner's choices against. */
export interface AdoptionPlan {
  readonly groups: readonly {
    readonly ambiguous: boolean;
    readonly pairs: readonly { line: number; legacyId: string; class: PairClass }[];
  }[];
  /** Legacy rows by ID, for the audit entry of a re-key. */
  readonly legacy: ReadonlyMap<string, LegacyRowView>;
}

export interface AdoptionResult {
  readonly preview: AdoptionPreview;
  readonly plan: AdoptionPlan;
}

/**
 * Computes the adoption proposals for the rows of a file that are new by ID. `existing` holds the IDs of the
 * file that the ledger already stores; `fileRange` is the first and last original date of the file.
 */
export async function computeAdoption(input: {
  readonly accountKey: string;
  readonly identified: readonly IdentifiedRow[];
  readonly existing: ReadonlySet<string>;
  readonly ledger: LedgerReader;
}): Promise<AdoptionResult> {
  const { accountKey, identified, existing, ledger } = input;
  const fresh = identified.filter((r) => !existing.has(r.id));
  const dates = new Set<string>();
  for (const r of fresh) {
    dates.add(r.row.originalDate);
    if (r.row.billingDate !== null) dates.add(r.row.billingDate);
  }
  const amounts = [...new Set(fresh.map((r) => r.row.amountMinor.toString()))];
  const legacy = await ledger.legacyCandidates(accountKey, amounts, [...dates]);
  const groups = proposeAdoptions(
    fresh.map((r) => ({
      originalDate: r.row.originalDate,
      billingDate: r.row.billingDate,
      direction: r.row.direction,
      amountMinor: BigInt(r.row.amountMinor),
      description: r.row.description,
    })),
    legacy,
  );

  const sorted = identified.map((r) => r.row.originalDate).sort();
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const inRange =
    first === undefined || last === undefined
      ? []
      : await ledger.legacyIdsInRange(accountKey, first, last);

  const viewOf = (g: AdoptionGroup["edges"][number]): AdoptionPairView => {
    const incoming = (fresh[g.incoming] as IdentifiedRow).row;
    const stored = legacy[g.legacy] as LegacyRowView;
    const diff = diffLooseKeys(stored.description, incoming.description);
    return {
      line: incoming.line,
      legacyId: stored.id,
      class: g.class,
      dateDiffers: g.dateDiffers,
      direction: incoming.direction,
      amountMinor: incoming.amountMinor.toString(),
      incoming: {
        date: incoming.originalDate,
        billingDate: incoming.billingDate,
        installmentNo: incoming.installmentNo,
        installmentTotal: incoming.installmentTotal,
        description: incoming.description,
        normalized: normalizeDescription(incoming.description),
        diff: diff.incoming,
      },
      legacy: {
        date: stored.originalDate,
        description: stored.description,
        normalized: normalizeDescription(stored.description),
        diff: diff.legacy,
        category: stored.categoryName,
        maaserFlag: stored.maaserFlag,
        notes: stored.notes,
        approved: stored.approved,
      },
    };
  };

  const views: AdoptionGroupView[] = groups.map((g) => ({
    id: (fresh[g.incoming[0] as number] as IdentifiedRow).row.line,
    ambiguous: g.ambiguous,
    pairs: (g.ambiguous ? g.edges : g.pairs).map(viewOf),
  }));
  const clear = groups.filter((g) => !g.ambiguous);
  const inAGroup = new Set(groups.flatMap((g) => g.incoming));
  const touchedLegacy = new Set(
    groups.flatMap((g) => g.legacy.map((l) => (legacy[l] as LegacyRowView).id)),
  );
  const unmatched = inRange.filter((id) => !existing.has(id) && !touchedLegacy.has(id));
  const count = (cls: PairClass): number =>
    clear.reduce((n, g) => n + g.pairs.filter((p) => p.class === cls).length, 0);

  return {
    preview: {
      counters: {
        duplicateById: identified.length - fresh.length,
        proposedA: count("A"),
        proposedB: count("B"),
        ambiguousGroups: groups.length - clear.length,
        new: fresh.length - inAGroup.size,
        legacyUnmatchedInRange: unmatched.length,
      },
      groups: views,
    },
    plan: {
      groups: groups.map((g) => ({
        ambiguous: g.ambiguous,
        pairs: (g.ambiguous ? g.edges : g.pairs).map((e) => ({
          line: (fresh[e.incoming] as IdentifiedRow).row.line,
          legacyId: (legacy[e.legacy] as LegacyRowView).id,
          class: e.class,
        })),
      })),
      legacy: new Map(legacy.map((l) => [l.id, l])),
    },
  };
}
