import { readFileSync } from "node:fs";
import { join } from "node:path";
import he from "./fixtures/classify-hebrew.json" with { type: "json" };
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  classify,
  generateSeedRows,
  type ClassifyCategory,
  type ClassifyResult,
  type ClassifyRule,
  type Direction,
  type RuleList,
} from "../src/index.js";

// Expected values come from docs/qa/fixtures (ds-rules.csv, ds-rules-descriptions.csv) and the case tables,
// never from running the engine.
const FIXTURES = join(import.meta.dirname, "../../../docs/qa/fixtures");

function csv(name: string): string[][] {
  const lines = readFileSync(join(FIXTURES, name), "utf8").trim().split("\n").slice(1);
  return lines.map((l) => parseLine(l.replace(/\r$/, "")));
}

// Minimal quoted-field splitter (the fixtures hold quoted commas in comments).
function parseLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i] as string;
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

const INCOME_SUBS = new Set(["Salary", "Freelance", "Rent income"]);

function kindOf(sub: string, list: RuleList): ClassifyCategory["kind"] {
  if (sub === "Unclassified") return "unclassified";
  if (sub === "Internal transfer") return "transfer";
  if (INCOME_SUBS.has(sub) && list === "income") return "income";
  return "expense";
}

interface Loaded {
  rules: ClassifyRule[];
  categories: Map<string, ClassifyCategory>;
}

function loadRules(): Loaded {
  const categories = new Map<string, ClassifyCategory>();
  const rules = csv("ds-rules.csv").map((c): ClassifyRule => {
    const [list, position, keyword, , sub, flag, , whole] = c as [
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
    ];
    const categoryId = sub;
    categories.set(categoryId, { kind: kindOf(sub, list as RuleList), active: true });
    return {
      id: `${list}-${position}`,
      list: list as RuleList,
      position: Number(position),
      keyword,
      wholeWord: whole === "1",
      targetCategoryId: categoryId,
      maaserFlag: flag === "1",
    };
  });
  return { rules, categories };
}

function run(
  loaded: Loaded,
  description: string,
  direction: Direction = "debit",
  rules: readonly ClassifyRule[] = loaded.rules,
): ClassifyResult {
  return classify({
    direction,
    providerKind: "card",
    description,
    rules,
    categories: loaded.categories,
  });
}

function winner(r: ClassifyResult): string {
  return r.ruleId ?? "default";
}

function userRule(
  id: string,
  list: RuleList,
  position: number,
  keyword: string,
  target: string,
  opts: { wholeWord?: boolean; flag?: boolean } = {},
): ClassifyRule {
  return {
    id,
    list,
    position,
    keyword,
    wholeWord: opts.wholeWord ?? false,
    targetCategoryId: target,
    maaserFlag: opts.flag ?? false,
  };
}

const L = loadRules();

describe("classification engine", () => {
  it("TC-RUL-001 FR-RUL-01 FR-RUL-02 matching vectors: order, lists, case, substring, no guessing", () => {
    // o1: shop (7) precedes shop x (8) and market (13).
    for (const d of ["SHOP X ltd", "Shop Y", "Alpha Market Shop"]) {
      const r = run(L, d);
      expect([winner(r), r.categoryId, r.maaserFlag]).toEqual(["expense-7", "Maintenance", false]);
    }

    // o2: after moving "shop x" above "shop".
    const moved = L.rules.map((r) =>
      r.id === "expense-8"
        ? { ...r, position: 7 }
        : r.id === "expense-7"
          ? { ...r, position: 8 }
          : r,
    );
    const shopX = run(L, "SHOP X ltd", "debit", moved);
    expect([shopX.categoryId, shopX.maaserFlag]).toEqual(["Tools", true]);
    expect(run(L, "Shop Y", "debit", moved).categoryId).toBe("Maintenance");

    // c1: case-insensitive, mixed scripts; an upper-case keyword matches lower-case text.
    expect(
      ["Alpha MARKET", "FUEL STATION", "fUeL 24h", he.fuelStation, "Gamma PHARMACY"].map(
        (d) => run(L, d).categoryId,
      ),
    ).toEqual(["Groceries", "Fuel", "Fuel", "Fuel", "Pharmacy"]);
    const upperKeyword = [userRule("u", "expense", 1, "MARKET", "Groceries")];
    expect(run(L, "alpha market", "debit", upperKeyword).ruleId).toBe("u");

    // c2
    const freelance = run(L, "FREELANCE Theta", "credit");
    expect([
      freelance.categoryId,
      freelance.maaserFlag,
      freelance.type,
      freelance.isRefund,
    ]).toEqual(["Freelance", true, "income", false]);

    // s1: plain substring for ordinary rules.
    const market = [userRule("m", "expense", 1, "market", "Groceries")];
    expect(
      ["Supermarket Beta", "MARKETING Fee"].map((d) => run(L, d, "debit", market).ruleId),
    ).toEqual(["m", "m"]);

    // s2: special characters are plain characters.
    const special = ["a.c", "(", "*", "50%", "[x]"].map((k, i) =>
      userRule(`k${i}`, "expense", i + 1, k, "Groceries"),
    );
    const hits = (d: string) => winner(run(L, d, "debit", special));
    expect(["abc", "a.c", "pay (cash)", "50% off", "[x] test"].map(hits)).toEqual([
      "default",
      "k0",
      "k1",
      "k3",
      "k4",
    ]);
    expect(hits("x * y")).toBe("k2");
    const long = [userRule("long", "expense", 1, "a".repeat(200), "Groceries")];
    const t0 = performance.now();
    expect(run(L, "a".repeat(5000), "debit", long).ruleId).toBe("long");
    expect(performance.now() - t0).toBeLessThan(1000);

    // l1 to l5: list selection.
    expect(winner(run(L, "Employer Payroll Alpha", "debit"))).toBe("default");
    expect(run(L, "Alpha Market", "debit").categoryId).toBe("Groceries");
    const salary = run(L, "Employer Payroll Alpha", "credit");
    expect([salary.categoryId, salary.type]).toEqual(["Salary", "income"]);
    const refund = run(L, "Alpha Market refund", "credit");
    expect([refund.categoryId, refund.type, refund.isRefund]).toEqual([
      "Groceries",
      "expense",
      true,
    ]);
    for (const [d, dir] of [
      ["Unknown Credit Source", "credit"],
      ["Mystery Kiosk Kappa", "debit"],
    ] as const) {
      const r = run(L, d, dir);
      expect([r.source, r.categoryId, r.maaserFlag]).toEqual(["default", null, false]);
    }

    // u1: the shared normalization applies to keywords and descriptions alike.
    const mk = [userRule("n", "expense", 1, "market", "Groceries")];
    const variants = [
      "MARKET",
      "\u200Fmarket",
      "ma\u200Frket",
      "xx  market  yy",
      "alpha\u00A0market",
    ];
    expect(variants.map((d) => run(L, d, "debit", mk).ruleId)).toEqual(["n", "n", "n", "n", "n"]);
    const combining = [userRule("cm", "expense", 1, "cafe\u0301", "Groceries")];
    expect(run(L, "CAF\u00E9 Alpha", "debit", combining).ruleId).toBe("cm");
    const pointed = [userRule("h", "expense", 1, he.market, "Groceries")];
    expect(run(L, he.marketPointed, "debit", pointed).ruleId).toBe("h");
    expect(
      run(L, he.market, "debit", [userRule("h2", "expense", 1, he.marketPointed, "Groceries")])
        .ruleId,
    ).toBe("h2");

    // f1: flags are per rule, never per category.
    const flags = [
      userRule("f0", "expense", 1, "market", "Groceries"),
      userRule("f1", "expense", 2, "organic", "Groceries", { flag: true }),
    ];
    expect([
      run(L, "Alpha Market", "debit", flags).maaserFlag,
      run(L, "Organic Beta", "debit", flags).maaserFlag,
    ]).toEqual([false, true]);
  });

  it("TC-RUL-012 FR-RUL-04 payment-app rules: whole words, first in the list", () => {
    // Every description of the reference table: winning rule position and category.
    for (const c of csv("ds-rules-descriptions.csv")) {
      const [id, list, description, position, sub, flag] = c as [
        string,
        string,
        string,
        string,
        string,
        string,
      ];
      const direction: Direction = list === "income" ? "credit" : "debit";
      const r = run(L, description, direction);
      if (position === "none") {
        expect([id, r.source, r.categoryId]).toEqual([id, "default", null]);
      } else {
        const winnerList = r.ruleId?.split("-")[0];
        const expectedList = id === "M22" ? "expense" : list;
        expect([id, winnerList, r.ruleId?.split("-")[1], r.categoryId, r.maaserFlag]).toEqual([
          id,
          expectedList,
          position,
          sub,
          flag === "1",
        ]);
      }
    }
    // The extra rows named in the case.
    const caught = [
      "pay via bit",
      "bit-123",
      "PayBox 2026",
      "bit transfer Lambda",
      "BIT",
      "Bit-payment Mu",
      "PAYBOX*Alpha Market",
      "(bit) Lambda",
      "bit transfer Mu",
      "PAYBOX Alpha Market",
    ];
    for (const d of caught) {
      const r = run(L, d);
      expect([d, r.source, r.categoryId]).toEqual([d, "rule", "Unclassified"]);
    }
    for (const d of ["Orbit Cafe", "bit2go Kiosk", he.paymentGlued, "habit store"]) {
      expect([d, run(L, d).source]).toEqual([d, "default"]);
    }
    expect([
      run(L, "Bitan Market").categoryId,
      run(L, "Rabbit Hole Fuel").categoryId,
      run(L, "paybox2 Market").categoryId,
    ]).toEqual(["Groceries", "Fuel", "Groceries"]);
    // imp-payapp: exactly three rows are left for the work queue.
    const left = [
      "bit transfer Mu",
      "PAYBOX Alpha Market",
      "Alpha Market",
      "Orbit Cafe",
      "Bitan Market",
      "paybox2 Market",
    ].filter((d) => run(L, d).categoryId === "Unclassified" || run(L, d).categoryId === null);
    expect(left).toEqual(["bit transfer Mu", "PAYBOX Alpha Market", "Orbit Cafe"]);
    // A payment-app credit lands in the expense list, so it is a provisional refund on a card (FR-IMP-14).
    const credit = run(L, "bit transfer from Nu", "credit");
    expect([credit.ruleId, credit.isRefund]).toEqual(["expense-1", true]);
  });

  it("TC-RUL-036 BR-05 classification is deterministic and equals an independent oracle", () => {
    // Independent oracle: a regular-expression matcher over a simplified normalization.
    const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const oracle = (rules: readonly ClassifyRule[], text: string, dir: Direction): string => {
      const t = text.trim().replace(/\s+/g, " ").toLowerCase();
      const lists: RuleList[] = dir === "credit" ? ["income", "expense"] : ["expense"];
      for (const list of lists) {
        const ordered = rules
          .filter((r) => r.list === list)
          .sort((a, b) => a.position - b.position);
        for (const r of ordered) {
          const k = esc(r.keyword.trim().replace(/\s+/g, " ").toLowerCase());
          const re = r.wholeWord
            ? new RegExp(`(?<![\\p{L}\\p{N}])${k}(?![\\p{L}\\p{N}])`, "u")
            : new RegExp(k, "u");
          if (re.test(t)) return r.id;
        }
      }
      return "default";
    };

    const seedRows = generateSeedRows(5000);
    const WORDS = [
      "bit",
      "pay",
      "box",
      "market",
      "shop",
      "fuel",
      "x",
      "orbit",
      "ab",
      "a1",
      "kiosk",
    ];
    const SEPS = [" ", "-", "*", "", "  ", "("];
    // Seed merchants plus words glued with separators, so whole-word edges are exercised (fixed LCG).
    let state = 36;
    const next = (n: number) => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return state % n;
    };
    const descriptions = seedRows.map((r, i) =>
      i % 2 === 0
        ? r.merchant
        : Array.from({ length: 1 + next(3) }, () => WORDS[next(WORDS.length)] as string).reduce(
            (a, w) => a + (SEPS[next(SEPS.length)] as string) + w,
          ),
    );
    const directions = seedRows.map((r) => r.direction);
    const wordArb = fc.constantFrom(...WORDS);
    const ruleArb = fc.record({
      keyword: fc.array(wordArb, { minLength: 1, maxLength: 2 }).map((w) => w.join(" ")),
      wholeWord: fc.boolean(),
      list: fc.constantFrom<RuleList>("income", "expense"),
    });

    fc.assert(
      fc.property(
        fc.array(ruleArb, { minLength: 1, maxLength: 12 }),
        fc.integer({ min: 1, max: 977 }),
        (defs, batch) => {
          const counters: Record<RuleList, number> = { income: 0, expense: 0 };
          const rules = defs.map((d, i) =>
            userRule(`r${i}`, d.list, ++counters[d.list], d.keyword, "C", {
              wholeWord: d.wholeWord,
            }),
          );
          const cats = new Map<string, ClassifyCategory>([
            ["C", { kind: "expense", active: true }],
          ]);
          const classifyAll = (idx: number[], rs: readonly ClassifyRule[]) =>
            new Map(
              idx.map((i) => [
                i,
                classify({
                  direction: directions[i] as Direction,
                  providerKind: "card",
                  description: descriptions[i] as string,
                  rules: rs,
                  categories: cats,
                }).ruleId ?? "default",
              ]),
            );
          const forward = Array.from({ length: descriptions.length }, (_, i) => i);
          const first = classifyAll(forward, rules);
          // Different row order, rule array order and batch size give identical results.
          const shuffled = [...forward].reverse();
          const second = new Map<number, string>();
          for (let s = 0; s < shuffled.length; s += batch) {
            for (const [k, v] of classifyAll(shuffled.slice(s, s + batch), [...rules].reverse()))
              second.set(k, v);
          }
          for (const i of forward) {
            const expected = oracle(rules, descriptions[i] as string, directions[i] as Direction);
            if (first.get(i) !== expected || second.get(i) !== expected) return false;
          }
          return true;
        },
      ),
      { numRuns: 20, seed: 36 },
    );
  });
});
