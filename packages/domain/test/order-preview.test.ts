import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  findShadowingRules,
  keywordMatches,
  shadows,
  type ClassifyCategory,
  type ClassifyRule,
  type RuleList,
} from "../src/index.js";
import { normalizeDescription } from "../src/identity/normalize.js";

// The rule-order preview (M3-08, UXD-06, R-003). Expected values come from docs/qa/fixtures/ds-rules.csv (its note
// marks "shop x" as shadowed by "shop") and from the matching rules of FR-RUL-02, never from running the code.
const FIXTURES = join(import.meta.dirname, "../../../docs/qa/fixtures");

const active: ClassifyCategory = { kind: "expense", active: true };

function rule(
  id: string,
  list: RuleList,
  position: number,
  keyword: string,
  wholeWord = false,
  target = "t",
): ClassifyRule {
  return { id, list, position, keyword, wholeWord, targetCategoryId: target, maaserFlag: false };
}

describe("rule-order preview", () => {
  it("M3-08 UXD-06 R-003 a rule is shadowed only when an earlier rule of its list matches everything it matches", () => {
    // ds-rules.csv: only "shop x" (expense 8) is shadowed, by "shop" (expense 7).
    const lines = readFileSync(join(FIXTURES, "ds-rules.csv"), "utf8").trim().split("\n").slice(1);
    const fixture = lines.map((line) => {
      const [list = "", position = "", keyword = "", , , , , whole] = line
        .replace(/\r$/, "")
        .split(",");
      return rule(
        `${list}-${position}`,
        list as RuleList,
        Number(position),
        keyword,
        whole === "1",
      );
    });
    const all = new Map([["t", active]]);
    expect([...findShadowingRules(fixture, all)].map(([id, by]) => [id, by.id])).toEqual([
      ["expense-8", "expense-7"],
    ]);

    // Pairs (earlier, later): substring, whole word on either side, case, empty keywords.
    const vectors: [string, boolean, string, boolean, boolean][] = [
      ["shop", false, "shop x", false, true],
      ["shop", false, "SHOP", false, true],
      ["shop x", false, "shop", false, false],
      ["market", false, "supermarket", true, true],
      ["bit", false, "orbit", false, true],
      ["bit", true, "bit transfer", true, true],
      ["bit", true, "pay bit x", false, true],
      ["bit", true, "bit x", false, false],
      ["bit", true, "orbit", true, false],
      ["bit", true, "bit-pay", true, true],
      ["   ", false, "shop", false, false],
    ];
    for (const [e, ew, l, lw, expected] of vectors) {
      expect(
        shadows({ keyword: e, wholeWord: ew }, { keyword: l, wholeWord: lw }),
        `${e}/${ew} -> ${l}/${lw}`,
      ).toBe(expected);
    }

    // The earliest shadowing rule is named; a rule of an inactive category shadows nothing; lists stay apart.
    const list = [
      rule("a", "expense", 1, "kiosk kappa", false, "off"),
      rule("b", "expense", 2, "kiosk"),
      rule("c", "expense", 3, "kios"),
      rule("d", "expense", 4, "mystery kiosk kappa"),
      rule("e", "income", 1, "kiosk"),
    ];
    const cats = new Map([
      ["t", active],
      ["off", { kind: "expense", active: false } as const],
    ]);
    expect([...findShadowingRules(list, cats)].map(([id, by]) => [id, by.id])).toEqual([
      ["d", "b"],
    ]);

    // Property: whenever the preview says "shadowed", every text the later rule matches the earlier one matches
    // too (seed recorded so a failure is reproducible).
    const word = fc.stringMatching(/^[ab -]{1,4}$/);
    fc.assert(
      fc.property(word, fc.boolean(), word, fc.boolean(), word, (e, ew, l, lw, text) => {
        if (!shadows({ keyword: e, wholeWord: ew }, { keyword: l, wholeWord: lw })) return;
        const t = normalizeDescription(text + l + text);
        const ne = normalizeDescription(e);
        const nl = normalizeDescription(l);
        if (keywordMatches(t, nl, lw)) expect(keywordMatches(t, ne, ew)).toBe(true);
      }),
      { seed: 830, numRuns: 2000 },
    );
  });
});
