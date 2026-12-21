import { describe, expect, it } from "vitest";
import { NONE, resolveDecisions, NO_DECISIONS } from "../src/features/import/AdoptionStep.js";
import type { AdoptionGroup, AdoptionPair } from "../src/features/import/api.js";

// TC-MIG-029 (screen level): the owner's decisions turn into the pairs sent with the commit, and nothing is
// confirmed by default.
const pair = (line: number, legacyId: string): AdoptionPair => ({
  line,
  legacyId,
  class: "B",
  dateDiffers: false,
  direction: "debit",
  amountMinor: "50000",
  incoming: {
    date: "2026-03-05",
    billingDate: null,
    installmentNo: null,
    installmentTotal: null,
    description: "Alpha Market Branch 3",
    normalized: "alpha market branch 3",
    diff: [],
  },
  legacy: {
    date: "2026-03-05",
    description: "Alpha Market",
    normalized: "alpha market",
    diff: [],
    category: "Groceries",
    maaserFlag: false,
    notes: null,
    approved: true,
  },
});
const clear: AdoptionGroup = { id: 2, ambiguous: false, pairs: [pair(2, "t1_a")] };
const clearToo: AdoptionGroup = { id: 3, ambiguous: false, pairs: [pair(3, "t1_b")] };
const unclear: AdoptionGroup = {
  id: 4,
  ambiguous: true,
  pairs: [pair(4, "t1_c"), pair(4, "t1_d")],
};

describe("TC-MIG-029 adoption decisions on the preview", () => {
  it("confirms nothing and waits for a decision on every proposal", () => {
    expect(resolveDecisions([clear, unclear], NO_DECISIONS)).toEqual({
      choices: [],
      pending: true,
      conflict: false,
    });
  });

  it("sends the confirmed pairs of clear groups and the picked row of an unclear group", () => {
    const result = resolveDecisions([clear, clearToo, unclear], {
      groups: { 2: "confirm", 3: "reject" },
      rows: { 4: "t1_d" },
    });
    expect(result).toEqual({
      choices: [
        { line: 2, legacyId: "t1_a" },
        { line: 4, legacyId: "t1_d" },
      ],
      pending: false,
      conflict: false,
    });
  });

  it("treats none as a new row and flags one legacy row chosen twice", () => {
    expect(resolveDecisions([unclear], { groups: {}, rows: { 4: NONE } }).choices).toEqual([]);
    const twice = resolveDecisions([clear, { ...unclear, pairs: [pair(4, "t1_a")] }], {
      groups: { 2: "confirm" },
      rows: { 4: "t1_a" },
    });
    expect(twice.conflict).toBe(true);
  });
});
