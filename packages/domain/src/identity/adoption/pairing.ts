import { classifyPair, type PairClass } from "./loose-key.js";

// ADR 0021 sections 1 and 3: which legacy rows are candidates for an incoming row, and how a group of
// candidates is paired one to one. Pure: the caller supplies rows of ONE provider and account.

export interface AdoptionIncoming {
  readonly originalDate: string;
  /** Set for card installment rows: the legacy row's date may equal it (criterion 5). */
  readonly billingDate: string | null;
  readonly direction: "debit" | "credit";
  readonly amountMinor: bigint;
  readonly description: string;
}

export interface AdoptionLegacy {
  readonly originalDate: string;
  readonly direction: "debit" | "credit";
  readonly amountMinor: bigint;
  readonly description: string;
}

/** One candidate pair, by position in the input arrays. */
export interface AdoptionEdge {
  readonly incoming: number;
  readonly legacy: number;
  readonly class: PairClass;
  /** "date differs: sheet used the billing date" (criterion 5). */
  readonly dateDiffers: boolean;
}

export interface AdoptionGroup {
  /** Incoming and legacy positions of the group, ascending (file order and migration order). */
  readonly incoming: readonly number[];
  readonly legacy: readonly number[];
  /** Every candidate pair of the group. */
  readonly edges: readonly AdoptionEdge[];
  /** The one-to-one pairing: class A first, then class B, in order. Applies as proposed only when not ambiguous. */
  readonly pairs: readonly AdoptionEdge[];
  readonly ambiguous: boolean;
}

function edgeOf(
  incoming: AdoptionIncoming,
  legacy: AdoptionLegacy,
  i: number,
  l: number,
): AdoptionEdge | null {
  if (legacy.direction !== incoming.direction || legacy.amountMinor !== incoming.amountMinor) {
    return null;
  }
  const sameDate = legacy.originalDate === incoming.originalDate;
  const billingDate = incoming.billingDate !== null && legacy.originalDate === incoming.billingDate;
  if (!sameDate && !billingDate) return null;
  const cls = classifyPair(legacy.description, incoming.description);
  if (cls === null) return null;
  return { incoming: i, legacy: l, class: cls, dateDiffers: !sameDate };
}

/**
 * Candidate groups and their pairing. Groups are the connected sets of candidate pairs (same direction, exact
 * amount, same date or the billing date, text class A or B). Inside a group, incoming rows keep file order and
 * legacy rows keep migration order; class A pairs first, then class B, one to one. A group is ambiguous when
 * a leftover row competes with a paired row of the same class (examples 14 and 15 of ADR 0021).
 */
export function proposeAdoptions(
  incoming: readonly AdoptionIncoming[],
  legacy: readonly AdoptionLegacy[],
): AdoptionGroup[] {
  const edges: AdoptionEdge[] = [];
  const byKey = new Map<string, number[]>();
  legacy.forEach((l, index) => {
    const key = `${l.direction}|${l.amountMinor}`;
    byKey.set(key, [...(byKey.get(key) ?? []), index]);
  });
  incoming.forEach((row, i) => {
    for (const l of byKey.get(`${row.direction}|${row.amountMinor}`) ?? []) {
      const edge = edgeOf(row, legacy[l] as AdoptionLegacy, i, l);
      if (edge !== null) edges.push(edge);
    }
  });

  // Union-find over rows: incoming rows are 0..n-1, legacy rows n..n+m-1.
  const parent = Array.from({ length: incoming.length + legacy.length }, (_, k) => k);
  const find = (x: number): number => {
    let root = x;
    while (parent[root] !== root) root = parent[root] as number;
    parent[x] = root;
    return root;
  };
  for (const e of edges) parent[find(e.incoming)] = find(incoming.length + e.legacy);

  const members = new Map<number, AdoptionEdge[]>();
  for (const e of edges) {
    const root = find(e.incoming);
    members.set(root, [...(members.get(root) ?? []), e]);
  }
  const groups: AdoptionGroup[] = [];
  for (const groupEdges of members.values()) {
    const inc = [...new Set(groupEdges.map((e) => e.incoming))].sort((x, y) => x - y);
    const leg = [...new Set(groupEdges.map((e) => e.legacy))].sort((x, y) => x - y);
    const usedIncoming = new Set<number>();
    const usedLegacy = new Set<number>();
    const pairs: AdoptionEdge[] = [];
    for (const cls of ["A", "B"] as const) {
      for (const i of inc) {
        if (usedIncoming.has(i)) continue;
        const match = groupEdges
          .filter((e) => e.incoming === i && e.class === cls && !usedLegacy.has(e.legacy))
          .sort((x, y) => x.legacy - y.legacy)[0];
        if (match === undefined) continue;
        pairs.push(match);
        usedIncoming.add(i);
        usedLegacy.add(match.legacy);
      }
    }
    pairs.sort((x, y) => x.incoming - y.incoming);
    // A leftover row is a competitor of a paired row when it is a candidate of the SAME class as that pairing
    // (ADR 0021 section 3); edges between two paired rows are the identical-rows case and never ambiguous.
    const classOfIncoming = new Map(pairs.map((p) => [p.incoming, p.class]));
    const classOfLegacy = new Map(pairs.map((p) => [p.legacy, p.class]));
    const ambiguous = groupEdges.some((e) => {
      const incomingLeft = !classOfIncoming.has(e.incoming);
      const legacyLeft = !classOfLegacy.has(e.legacy);
      if (incomingLeft && legacyLeft) return true;
      if (incomingLeft) return classOfLegacy.get(e.legacy) === e.class;
      if (legacyLeft) return classOfIncoming.get(e.incoming) === e.class;
      return false;
    });
    groups.push({
      incoming: inc,
      legacy: leg,
      edges: [...groupEdges].sort((x, y) => x.incoming - y.incoming || x.legacy - y.legacy),
      pairs,
      ambiguous,
    });
  }
  return groups.sort((x, y) => (x.incoming[0] ?? 0) - (y.incoming[0] ?? 0));
}
