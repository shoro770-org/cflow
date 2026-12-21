import { describe, expect, it } from "vitest";
import {
  deriveTypeAndRefund,
  type CategoryKind,
  type Direction,
  type ProviderKind,
  type TransactionType,
} from "../src/index.js";

// The bank refund word of data-model section 3, written as escapes so the source stays English-only.
const REFUND_WORD = "\u05D6\u05D9\u05DB\u05D5\u05D9";
const KINDS: readonly CategoryKind[] = ["income", "expense", "transfer", "unclassified"];
const PROVIDERS: readonly ProviderKind[] = ["bank", "card"];
const TEXTS = ["invented shop", `${REFUND_WORD} invented shop`] as const;

interface Row {
  row: string;
  direction: Direction;
  providers: readonly ProviderKind[];
  kinds: readonly CategoryKind[];
  texts: readonly string[];
  type: TransactionType;
  isRefund: boolean;
}

// The vector table of TC-MONEY-007, one line per row of data-model section 3. "Any" columns expand to every
// value, so each row is checked across the inputs it says do not matter.
const TABLE: readonly Row[] = [
  {
    row: "a",
    direction: "debit",
    providers: PROVIDERS,
    kinds: KINDS,
    texts: TEXTS,
    type: "expense",
    isRefund: false,
  },
  {
    row: "b",
    direction: "credit",
    providers: PROVIDERS,
    kinds: ["income"],
    texts: TEXTS,
    type: "income",
    isRefund: false,
  },
  {
    row: "c",
    direction: "credit",
    providers: PROVIDERS,
    kinds: ["expense"],
    texts: TEXTS,
    type: "expense",
    isRefund: true,
  },
  {
    row: "d",
    direction: "credit",
    providers: ["card"],
    kinds: ["unclassified"],
    texts: TEXTS,
    type: "expense",
    isRefund: true,
  },
  {
    row: "e",
    direction: "credit",
    providers: ["bank"],
    kinds: ["unclassified"],
    texts: [`${REFUND_WORD} invented shop`, `invented ${REFUND_WORD}`],
    type: "expense",
    isRefund: true,
  },
  {
    row: "f",
    direction: "credit",
    providers: ["bank"],
    kinds: ["unclassified"],
    texts: ["invented shop", ""],
    type: "income",
    isRefund: false,
  },
  {
    row: "g debit",
    direction: "debit",
    providers: ["bank"],
    kinds: ["transfer"],
    texts: TEXTS,
    type: "expense",
    isRefund: false,
  },
  {
    row: "g credit",
    direction: "credit",
    providers: ["bank"],
    kinds: ["transfer"],
    texts: TEXTS,
    type: "income",
    isRefund: false,
  },
];

describe("deriveTypeAndRefund", () => {
  it("TC-MONEY-007 FR-IMP-14 BR-19 BR-24 D-043 type and refund follow the kind of the category", () => {
    for (const r of TABLE)
      for (const providerKind of r.providers)
        for (const categoryKind of r.kinds)
          for (const description of r.texts) {
            const input = { direction: r.direction, providerKind, categoryKind, description };
            expect(deriveTypeAndRefund(input), `row ${r.row} ${JSON.stringify(input)}`).toEqual({
              type: r.type,
              isRefund: r.isRefund,
            });
          }
  });
});
