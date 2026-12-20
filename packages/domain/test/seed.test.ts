import { describe, expect, it } from "vitest";
import {
  LV1_MERCHANTS,
  SEED_INCOME_MERCHANT,
  SEED_RESERVED,
  SEED_TAXONOMY,
  generateSeedRows,
  minorToDecimalString,
  sumMinor,
  toMinor,
  type SeedGroup,
  type SeedRow,
} from "../src/index.js";

// Reference values come from docs/qa/fixtures/README.md section 8, never from running the generator.
const MONTHS_5000 = [428, 390, 432, 404, 412, 421, 483, 407, 350, 435, 426, 412];

interface Reference {
  n: number;
  expense: string;
  income: string;
  groups: Record<Exclude<SeedGroup, "income">, [number, string]>;
  first?: [string, string, string, string];
  last?: [string, string, string, string];
}

const REFERENCES: Reference[] = [
  {
    n: 2000,
    expense: "488872.33",
    income: "97191.20",
    groups: {
      refund: [17, "3380.85"],
      transfer: [24, "7947.82"],
      unclassified: [24, "7240.11"],
      ordinary: [1895, "470303.55"],
    },
    first: ["2026-07-07", "card-0", "Epsilon Fund", "121.00"],
    last: ["2026-12-29", "card-1", "Gamma Pharmacy", "415.58"],
  },
  {
    n: 5000,
    expense: "1236776.25",
    income: "247927.90",
    groups: {
      refund: [41, "10308.62"],
      transfer: [61, "18138.77"],
      unclassified: [61, "15356.19"],
      ordinary: [4737, "1192972.67"],
    },
  },
  {
    n: 20000,
    expense: "4885330.72",
    income: "986412.60",
    groups: {
      refund: [163, "38919.61"],
      transfer: [245, "61761.02"],
      unclassified: [245, "64831.16"],
      ordinary: [18947, "4719818.93"],
    },
  },
];

function total(rows: readonly SeedRow[], pick: (row: SeedRow) => boolean): string {
  return minorToDecimalString(sumMinor(rows.filter(pick).map((row) => row.amountMinor)));
}

function describeRow(row: SeedRow | undefined): string[] {
  return row ? [row.date, row.card, row.merchant, minorToDecimalString(row.amountMinor)] : [];
}

describe("seed generator LV1+", () => {
  it("TC-PERF-005 rows a and c: checksums and overlay groups for N = 2,000, 5,000 and 20,000", () => {
    for (const ref of REFERENCES) {
      const rows = generateSeedRows(ref.n);
      expect(rows).toHaveLength(ref.n);
      // The expense total of LV1 counts every non-income row, a refund as the original debit amount.
      expect(total(rows, (r) => r.group !== "income")).toBe(ref.expense);
      expect(total(rows, (r) => r.group === "income")).toBe(ref.income);
      for (const [group, [count, sum]] of Object.entries(ref.groups)) {
        expect(rows.filter((r) => r.group === group)).toHaveLength(count);
        expect(total(rows, (r) => r.group === group)).toBe(sum);
      }
      if (ref.first) expect(describeRow(rows[0])).toEqual(ref.first);
      if (ref.last) expect(describeRow(rows[rows.length - 1])).toEqual(ref.last);
    }
    // N = 5,000: rows per month and the net expense (ordinary + unclassified - refunds, transfers excluded).
    const rows = generateSeedRows(5000);
    const perMonth = Array.from(
      { length: 12 },
      (_, m) => rows.filter((r) => Number(r.date.slice(5, 7)) === m + 1).length,
    );
    expect(perMonth).toEqual(MONTHS_5000);
    const net =
      sumMinor(
        rows
          .filter((r) => r.group === "ordinary" || r.group === "unclassified")
          .map((r) => r.amountMinor),
      ) - sumMinor(rows.filter((r) => r.group === "refund").map((r) => r.amountMinor));
    expect(minorToDecimalString(toMinor(net))).toBe("1198020.24");
  });

  it("TC-PERF-005 row b: two runs, and a run after another generator, are identical", () => {
    const first = generateSeedRows(5000);
    generateSeedRows(2000);
    generateSeedRows(777);
    const second = generateSeedRows(5000);
    expect(second).toEqual(first);
  });

  it("TC-PERF-005 row d: only invented merchants and invented categories", () => {
    const rows = generateSeedRows(5000);
    const merchants = new Set<string>([...LV1_MERCHANTS, SEED_INCOME_MERCHANT]);
    const categories = new Set<string>([
      ...SEED_TAXONOMY.flatMap((entry) => entry.subs),
      ...Object.values(SEED_RESERVED),
    ]);
    for (const row of rows) {
      expect(merchants.has(row.merchant)).toBe(true);
      expect(categories.has(row.category)).toBe(true);
    }
  });
});
