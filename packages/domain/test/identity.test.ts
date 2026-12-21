import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  assignOccurrences,
  buildContentKey,
  normalizeDescription,
  parseAmountMinor,
  transactionId,
  type RowContent,
} from "../src/identity/index.js";
import vectors from "./fixtures/id-vectors.json" with { type: "json" };

interface Vector {
  case: string;
  provider: string;
  account_key: string;
  original_date: string;
  direction: "debit" | "credit";
  amount_minor: number;
  description: string;
  extras: [string, string][];
  occurrence: number;
  id: string;
}

const byCase = new Map((vectors as Vector[]).map((v) => [v.case, v]));

function rowOf(v: Vector): RowContent {
  return {
    provider: v.provider,
    accountKey: v.account_key,
    originalDate: v.original_date,
    direction: v.direction,
    amountMinor: BigInt(v.amount_minor),
    description: v.description,
    extras: v.extras,
  };
}

function idOf(name: string): string {
  const v = byCase.get(name);
  if (v === undefined) throw new Error(`missing vector ${name}`);
  return transactionId(rowOf(v), v.occurrence);
}

const base: RowContent = {
  provider: "cal",
  accountKey: "card-a",
  originalDate: "2026-03-05",
  direction: "debit",
  amountMinor: 42050n,
  description: "Alpha Market",
};
const idBase = (row: RowContent) => transactionId(row, 1);

describe("TC-ID-020 fixed-ID golden vectors", () => {
  it("TC-ID-020 every fixed vector V01..V15 reproduces its ID", () => {
    expect(byCase.size).toBe(15);
    for (const name of byCase.keys()) expect(idOf(name)).toBe(byCase.get(name)?.id);
  });

  it("TC-ID-020 v1 equal pairs, v2 different pairs", () => {
    for (const [a, b] of [
      ["V01", "V02"],
      ["V07", "V08"],
      ["V09", "V10"],
    ] as const)
      expect(idOf(a)).toBe(idOf(b));
    for (const [a, b] of [
      ["V01", "V03"],
      ["V04", "V05"],
      ["V11", "V12"],
    ] as const)
      expect(idOf(a)).not.toBe(idOf(b));
  });

  it("TC-ID-020 v3 a credit of -35.00 differs from a charge of 35.00", () => {
    const credit = parseAmountMinor("-35.00");
    const debit = parseAmountMinor("35.00");
    if (!credit.ok || !debit.ok) throw new Error("amounts must parse");
    const shop = { ...base, description: "Shop" };
    expect(idBase({ ...shop, direction: "credit", amountMinor: credit.value })).not.toBe(
      idBase({ ...shop, direction: "debit", amountMinor: debit.value }),
    );
  });

  it("TC-ID-020 a1 one change each gives 7 distinct IDs, a2 noise gives an equal ID", () => {
    const changed: RowContent[] = [
      base,
      { ...base, provider: "max" },
      { ...base, accountKey: "card-b" },
      { ...base, originalDate: "2026-03-06" },
      { ...base, direction: "credit" },
      { ...base, amountMinor: 42051n },
      { ...base, description: "Alpha Markes" },
    ];
    expect(new Set(changed.map(idBase)).size).toBe(7);
    for (const noisy of ["ALPHA MARKET", "  Alpha \t market ", "alpha\u200f market"])
      expect(idBase({ ...base, description: noisy })).toBe(idBase(base));
  });

  it("TC-ID-020 a3 parsed dates 2026-03-04 and 2026-04-03 give different IDs", () => {
    expect(idBase({ ...base, originalDate: "2026-03-04" })).not.toBe(
      idBase({ ...base, originalDate: "2026-04-03" }),
    );
  });

  it("TC-ID-020 m1, m2 equal amount forms give one value", () => {
    const rows: [(string | number)[], bigint][] = [
      [["420.5", "420.50", "420.500", "0420.50"], 42050n],
      [["1,234.50", 1234.5], 123450n],
    ];
    for (const [inputs, expected] of rows)
      for (const input of inputs)
        expect(parseAmountMinor(input)).toEqual({ ok: true, value: expected });
  });

  it("TC-ID-020 m3 420.505 is unparseable and never rounded", () => {
    expect(parseAmountMinor("420.505")).toEqual({ ok: false, reason: "amount_precision" });
  });

  it("TC-ID-020 n1..n5 normalize to the expected text", () => {
    const rows: [string, string][] = [
      ["\uFF21\uFF2C\uFF30\uFF28\uFF21 market", "alpha market"],
      ["Alpha\u200f market", "alpha market"],
      ["Alpha\u202b market\u202c", "alpha market"],
      ["\u05de\u05b7\u05e9\u05b0\u05db\u05d5\u05e8\u05ea", "\u05de\u05e9\u05db\u05d5\u05e8\u05ea"],
      ["Alpha \u201cMarket\u201d \u2013 2", 'alpha "market" - 2'],
      ["  Alpha \t\u00a0 market  ", "alpha market"],
      ["ALPHA MARKET", "alpha market"],
    ];
    for (const [input, expected] of rows) expect(normalizeDescription(input)).toBe(expected);
  });

  it("TC-ID-020 n6 Alpha Market and Alpha Markets differ", () => {
    expect(normalizeDescription("Alpha Market")).not.toBe(normalizeDescription("Alpha Markets"));
  });

  // Found by the M2 mutation check: no golden vector carried a noisy extra value (ADR 0013: values are
  // normalized like descriptions).
  it("TC-ID-020 x1 an identity extra value is normalized like a description", () => {
    const withExtra = (value: string) => idBase({ ...base, extras: [["installment", value]] });
    for (const noisy of [" 2/12 ", "2/12\u200f", "\u00a02/12\t"])
      expect(withExtra(noisy)).toBe(withExtra("2/12"));
    expect(withExtra("2/12")).not.toBe(idBase(base));
    expect(withExtra("2/12")).not.toBe(withExtra("3/12"));
  });
});

const descriptionArb = fc
  .array(fc.constantFrom("a", "b", "c", " "), { minLength: 1, maxLength: 6 })
  .map((chars) => chars.join(""));
const rowArb = fc.record({
  provider: fc.constantFrom("cal", "max"),
  accountKey: fc.constantFrom("card-a", "card-b"),
  originalDate: fc.constantFrom("2026-03-02", "2026-03-03"),
  direction: fc.constantFrom("debit" as const, "credit" as const),
  amountMinor: fc.constantFrom(0n, 5n, 1800n),
  description: descriptionArb,
});
const noiseArb = fc.constantFrom("", " ", "\u200f", "\u00a0", "\u200e ", "\t");

function idPairs(rows: readonly RowContent[]): string[] {
  const occurrences = assignOccurrences(rows);
  return rows.map((row, i) => transactionId(row, occurrences[i] ?? 0)).sort();
}

describe("TC-ID-021 ID properties", () => {
  const params = { numRuns: 1000, seed: 20261217 };

  it("TC-ID-021 order independence, noise independence, idempotence, no repeated IDs", () => {
    fc.assert(
      fc.property(
        fc.array(rowArb, { minLength: 1, maxLength: 12 }),
        fc.array(noiseArb, { minLength: 12, maxLength: 12 }),
        fc.integer({ min: 0, max: 1_000_000 }),
        (rows, noise, shift) => {
          const expected = idPairs(rows);
          // (1) a rotation and a reversal of the file give the same IDs
          const k = shift % rows.length;
          const rotated = [...rows.slice(k), ...rows.slice(0, k)];
          expect(idPairs(rotated)).toEqual(expected);
          expect(idPairs([...rows].reverse())).toEqual(expected);
          // (2) invisible characters, spaces and case change no ID
          const noisy = rows.map((row, i) => ({
            ...row,
            description: `${noise[i]}${row.description.toUpperCase()}${noise[i]}`,
          }));
          expect(idPairs(noisy)).toEqual(expected);
          for (const row of rows) {
            const once = normalizeDescription(row.description);
            expect(normalizeDescription(once)).toBe(once);
          }
          // (3) no repeats within one file
          expect(new Set(expected).size).toBe(rows.length);
        },
      ),
      params,
    );
  });

  it("TC-ID-021 occurrences are numbered per identical group", () => {
    const coffee = (date: string): RowContent => ({
      ...base,
      originalDate: date,
      description: "Coffee Kiosk Nu",
      amountMinor: 1800n,
    });
    const rows = [coffee("2026-03-02"), coffee("2026-03-03"), coffee("2026-03-02")];
    expect(assignOccurrences(rows)).toEqual([1, 1, 2]);
    expect(buildContentKey(rows[0] as RowContent)).toBe(buildContentKey(rows[2] as RowContent));
  });
});
