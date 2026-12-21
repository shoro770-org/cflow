import { describe, expect, it } from "vitest";
import {
  classifyPair,
  diffLooseKeys,
  looseKey,
  proposeAdoptions,
  type AdoptionIncoming,
  type AdoptionLegacy,
} from "../src/identity/index.js";

// TC-MIG-029 (engine level): the invented examples of ADR 0021 section 7.
describe("TC-MIG-029 adoption matching rules (ADR 0021)", () => {
  const classes: [number, string, string, "A" | "B" | null][] = [
    [1, "SUPER-SHOP  TLV", "Super Shop TLV", "A"],
    [2, "SUPER SHOP #12", "SUPER SHOP 12", "A"],
    // Hebrew "shalom" spelled with a final mem versus a regular mem (escapes keep this file English-only).
    [3, "\u05E9\u05DC\u05D5\u05DE", "\u05E9\u05DC\u05D5\u05DD", "A"],
    [4, "MARKET NORTH", "MARKET NORTH BRANCH 7", "B"],
    [5, "MARKET", "MARKET NORTH BRANCH 7", null],
    [6, "SUPER SHOP", "CARD A SUPER SHOP", "B"],
    [7, "STORE 12", "STORE 21", null],
    [8, "ABCDEF", "ABCDEFGHIJ", "B"],
    [9, "ABCDEF", "ABCDEFGHIJK", null],
    [10, "ABCDE", "ABCDEFGH", null],
  ];
  it.each(classes)("example %i: %s vs %s", (_n, legacy, incoming, expected) => {
    expect(classifyPair(legacy, incoming)).toBe(expected);
    expect(classifyPair(incoming, legacy)).toBe(expected);
  });

  it("builds the loose key: letters and numbers only, accents and final letters folded", () => {
    expect(looseKey("Café – No. 5 / \u05DD")).toBe("cafeno5\u05DE");
    expect(looseKey("*** ---")).toBe("");
  });

  it("never matches two texts that reduce to nothing", () => {
    expect(classifyPair("***", "---")).toBeNull();
  });

  it("marks the characters that differ", () => {
    const diff = diffLooseKeys("MARKET NORTH", "MARKET NORTH BRANCH 7");
    expect(diff.legacy).toEqual([{ text: "marketnorth", changed: false }]);
    expect(diff.incoming).toEqual([
      { text: "marketnorth", changed: false },
      { text: "branch7", changed: true },
    ]);
  });

  const row = (
    description: string,
    over: Partial<AdoptionIncoming & AdoptionLegacy> = {},
  ): AdoptionIncoming & AdoptionLegacy => ({
    originalDate: "2026-03-05",
    billingDate: null,
    direction: "debit",
    amountMinor: 50000n,
    description,
    ...over,
  });

  it("requires the exact amount and the same date (examples 11 and 12)", () => {
    expect(proposeAdoptions([row("Shop")], [row("Shop", { amountMinor: 50001n })])).toEqual([]);
    expect(proposeAdoptions([row("Shop")], [row("Shop", { originalDate: "2026-03-06" })])).toEqual(
      [],
    );
    expect(proposeAdoptions([row("Shop")], [row("Shop", { direction: "credit" })])).toEqual([]);
  });

  it("accepts the billing date of an installment row and labels it (example 13)", () => {
    const [group] = proposeAdoptions(
      [row("Shop", { originalDate: "2026-02-01", billingDate: "2026-03-05" })],
      [row("Shop")],
    );
    expect(group?.pairs).toMatchObject([{ incoming: 0, legacy: 0, class: "A", dateDiffers: true }]);
    expect(group?.ambiguous).toBe(false);
  });

  it("pairs identical rows one to one in order, not ambiguous (example 14)", () => {
    const [group] = proposeAdoptions([row("Shop"), row("Shop")], [row("shop "), row("shop")]);
    expect(group?.pairs.map((p) => [p.incoming, p.legacy])).toEqual([
      [0, 0],
      [1, 1],
    ]);
    expect(group?.ambiguous).toBe(false);
  });

  it("flags two class B legacy candidates of one incoming row as ambiguous (example 15)", () => {
    const [group] = proposeAdoptions(
      [row("MARKET NORTH BRANCH 7")],
      [row("MARKET NORTH"), row("MARKET NORTH BRANCH")],
    );
    expect(group?.ambiguous).toBe(true);
    expect(group?.edges).toHaveLength(2);
  });

  it("pairs class A before class B and keeps a different class leftover unambiguous", () => {
    const [group] = proposeAdoptions(
      [row("Market North Branch")],
      [row("MARKET NORTH"), row("Market-North-Branch")],
    );
    expect(group?.pairs).toMatchObject([{ incoming: 0, legacy: 1, class: "A" }]);
    expect(group?.ambiguous).toBe(false);
  });

  it("proposes nothing for rows with no candidate", () => {
    expect(proposeAdoptions([row("Parking", { amountMinor: 4100n })], [row("Parking")])).toEqual(
      [],
    );
  });
});
