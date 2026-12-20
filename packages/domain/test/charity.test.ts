import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  charityBase,
  charityDonated,
  charityMonths,
  charityPortions,
  charityRemaining,
  charityYears,
  microToDecimalString,
  minorToDecimalString,
  parseExtraPercent,
  sumMicro,
  toMinor,
  type CharityRow,
} from "../src/index.js";

const FIXTURES = join(import.meta.dirname, "../../../docs/qa/fixtures");
const TEN = 1000n;

// Fixture CSV: the notes column may hold commas, so only the first 15 commas split.
function load(...names: string[]): CharityRow[] {
  const rows: CharityRow[] = [];
  for (const name of names) {
    const lines = readFileSync(join(FIXTURES, name), "utf8").trim().split("\n").slice(1);
    for (const line of lines) {
      const c = line.split(",", 15);
      const cents = decimalToCents(c[7] as string);
      rows.push({
        date: c[1] as string,
        type: c[5] as "income" | "expense",
        isRefund: c[6] === "1",
        amount: toMinor(cents),
        flag: c[10] === "1",
        categoryKind: c[8] === "Transfers" ? "transfer" : "expense",
        isCharityCategory: c[8] === "Charity",
      });
    }
  }
  return rows;
}

function decimalToCents(text: string): bigint {
  const [whole = "0", fraction = "00"] = text.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

function row(
  date: string,
  type: "income" | "expense",
  amount: string,
  options: { refund?: boolean; flag?: boolean; charity?: boolean } = {},
): CharityRow {
  return {
    date,
    type,
    isRefund: options.refund ?? false,
    amount: toMinor(decimalToCents(amount)),
    flag: options.flag ?? false,
    categoryKind: "expense",
    isCharityCategory: options.charity ?? false,
  };
}

const money = (v: bigint) => microToDecimalString(v as never);
const portions = (rows: CharityRow[], extra = TEN) => {
  const p = charityPortions(charityBase(rows), extra);
  return [minorToDecimalString(p.base), money(p.maaser), money(p.extra), money(p.required)];
};

describe("charity calculation", () => {
  it("TC-CHR-001 FR-CHR-02 which rows enter the charity base", () => {
    const a = load("ds-chr-a.csv");
    // a: PRD example; b, c, d are the excluded and included rows of the same dataset.
    expect(portions(a)).toEqual(["8000.00", "800.00", "800.00", "1600.00"]);
    // e: flagged refund reduces the net flagged expenses; income stays 10,000.00.
    const b = load("ds-chr-b.csv");
    expect(portions(b)).toEqual(["8500.00", "850.00", "850.00", "1700.00"]);
    // f: the refund row's own flag decides (QR-20).
    expect(charityBase([...a, row("2026-05-21", "expense", "100.00", { refund: true })])).toBe(
      toMinor(800000n),
    );
    // g: a month with only a flagged refund has a positive base (linear rule).
    expect(charityBase([row("2026-05-21", "expense", "20.00", { refund: true, flag: true })])).toBe(
      toMinor(2000n),
    );
  });

  it("TC-CHR-024 NFR-MONEY-01#3 exact arithmetic, no rounding, negative base allowed", () => {
    const c45 = load("ds-chr-c45.csv");
    const month = (rows: CharityRow[], m: string) => rows.filter((r) => r.date.startsWith(m));
    const round = load("ds-chr-round.csv");
    const rows: [string, string[], string[]][] = [
      ["C1", portions(load("ds-chr-a.csv")), ["8000.00", "800.00", "800.00", "1600.00"]],
      ["C2", portions(load("ds-chr-b.csv")), ["8500.00", "850.00", "850.00", "1700.00"]],
      [
        "C3",
        portions(load("ds-chr-c3.csv"), 1234n),
        ["1234.56", "123.456", "152.344704", "275.800704"],
      ],
      ["C4", portions(month(c45, "2026-10")), ["-2000.00", "-200.00", "-200.00", "-400.00"]],
      ["C5", portions(month(c45, "2026-11")), ["500.00", "50.00", "50.00", "100.00"]],
      ["C6", portions(c45), ["-1500.00", "-150.00", "-150.00", "-300.00"]],
      ["R1", portions(month(round, "2026-07")), ["100.05", "10.005", "10.005", "20.01"]],
      ["R2", portions(month(round, "2026-08")), ["100.03", "10.003", "10.003", "20.006"]],
      [
        "R3",
        portions([...month(round, "2026-08"), ...month(round, "2026-09")]),
        ["200.06", "20.006", "20.006", "40.012"],
      ],
      ["N1", portions(load("ds-chr-neg.csv")), ["-600.00", "-60.00", "-60.00", "-120.00"]],
      [
        "G1",
        portions([row("2026-01-01", "income", "1234567.89", { flag: true })]),
        ["1234567.89", "123456.789", "123456.789", "246913.578"],
      ],
      [
        "G2",
        portions([
          row("2026-01-01", "income", "0.10", { flag: true }),
          row("2026-01-02", "income", "0.20", { flag: true }),
        ]),
        ["0.30", "0.03", "0.03", "0.06"],
      ],
      [
        "G3",
        portions(
          Array.from({ length: 1000 }, () => row("2026-01-01", "income", "0.01", { flag: true })),
        ),
        ["10.00", "1.00", "1.00", "2.00"],
      ],
      [
        "G4",
        portions([row("2026-01-01", "income", "0.01", { flag: true })]),
        ["0.01", "0.001", "0.001", "0.002"],
      ],
    ];
    for (const [id, actual, expected] of rows) {
      // The trailing-zero rule of the wire format: at least two decimals.
      const pad = (t: string) => (/\.\d$/.test(t) ? `${t}0` : t.includes(".") ? t : `${t}.00`);
      expect([id, actual.map(pad)]).toEqual([id, expected.map(pad)]);
    }
    // Ma'aser plus extra equals required exactly, and C6 equals C4 plus C5.
    const p = (rs: CharityRow[]) => charityPortions(charityBase(rs), TEN);
    expect(p(c45).required).toBe(
      p(month(c45, "2026-10")).required + p(month(c45, "2026-11")).required,
    );
    expect(p(c45).maaser + p(c45).extra).toBe(p(c45).required);
  });

  it("TC-CHR-007 FR-CHR-04 donated and remaining", () => {
    const check = (rows: CharityRow[]) => {
      const required = charityPortions(charityBase(rows), TEN).required;
      const donated = charityDonated(rows);
      return [money(required), money(donated), money(charityRemaining(required, donated))];
    };
    expect(check(load("ds-chr-a.csv"))).toEqual(["1600.00", "300.00", "1300.00"]);
    expect(check(load("ds-chr-b.csv"))).toEqual(["1700.00", "200.00", "1500.00"]);
    const extra = [
      ...load("ds-chr-a.csv"),
      row("2026-05-25", "expense", "2000.00", { charity: true }),
    ];
    expect(check(extra)).toEqual(["1600.00", "2300.00", "-700.00"]);
  });

  it("TC-CHR-010 FR-CHR-10 invariants: parts add up, periods equal the sum of months, balances agree", () => {
    const rowArb = fc.record({
      month: fc.integer({ min: 1, max: 24 }),
      type: fc.constantFrom("income" as const, "expense" as const),
      refund: fc.boolean(),
      cents: fc.integer({ min: 1, max: 5_000_000 }),
      flag: fc.boolean(),
      charity: fc.boolean(),
    });
    fc.assert(
      fc.property(
        fc.array(rowArb, { minLength: 1, maxLength: 60 }),
        fc.integer({ min: 0, max: 10_000 }),
        fc.integer({ min: -100_000, max: 100_000 }),
        (generated, extra, opening) => {
          const rows: CharityRow[] = generated.map((g) => ({
            date: `${2025 + (g.month > 12 ? 1 : 0)}-${String(((g.month - 1) % 12) + 1).padStart(2, "0")}-15`,
            type: g.type,
            isRefund: g.type === "expense" && g.refund,
            amount: toMinor(BigInt(g.cents)),
            flag: g.flag,
            categoryKind: "expense",
            isCharityCategory: g.charity,
          }));
          const options = {
            extraHundredths: BigInt(extra),
            openingBalance: toMinor(BigInt(opening)),
          };
          const months = charityMonths(rows, options);
          const years = charityYears(months);
          // 1. portions add up.
          for (const m of months) expect(m.maaser + m.extra).toBe(m.required);
          // 2. the whole period equals the sum of its months, exactly.
          const whole = charityPortions(charityBase(rows), BigInt(extra));
          expect(whole.required).toBe(sumMicro(months.map((m) => m.required)));
          expect(charityDonated(rows)).toBe(sumMicro(months.map((m) => m.donated)));
          // 3. closing = opening + cumulative (required - donated); year closing = last month closing.
          let balance = BigInt(opening) * 10_000n;
          for (const m of months) {
            balance += m.required - m.donated;
            expect(m.closing).toBe(balance);
          }
          expect(years[years.length - 1]?.closing).toBe(months[months.length - 1]?.closing);
          for (const y of years) expect(y.closing).toBe(y.carriedIn + y.required - y.donated);
        },
      ),
      { seed: 20261220, numRuns: 200 },
    );
    // Pinned: DS-CHR-ROUND July to September, and DS-CORE year 2026.
    const round = load("ds-chr-round.csv");
    const roundMonths = charityMonths(round, { extraHundredths: TEN });
    expect(roundMonths.map((m) => money(m.required))).toEqual(["20.01", "20.006", "20.006"]);
    expect(money(charityYears(roundMonths)[0]?.required as never)).toBe("60.022");
    const core = charityMonths(load("ds-core-ledger.csv"), { extraHundredths: TEN });
    const year = charityYears(core)[0];
    expect([
      money(year?.required as never),
      money(year?.maaser as never),
      money(year?.extra as never),
    ]).toEqual(["6880.00", "3440.00", "3440.00"]);
    expect(core.map((m) => money(m.required))).toEqual([
      "1456.00",
      "1824.00",
      "2000.00",
      "1600.00",
    ]);
  });

  it("TC-CHR-018 FR-CHR-10 carry-over and the first tracked period", () => {
    const view = (rows: CharityRow[], opening = 0n) => {
      const months = charityMonths(rows, {
        extraHundredths: TEN,
        openingBalance: toMinor(opening),
      });
      return { months, years: charityYears(months) };
    };
    const closing = (m: { closing: bigint } | undefined) => money(m?.closing as never);
    const find = (months: ReturnType<typeof view>["months"], key: string) =>
      months.find((m) => m.month === key);
    const carry = load("ds-chr-carry.csv");

    // a
    const a = view(carry);
    expect(
      a.years.map((y) => [
        y.year,
        money(y.required as never),
        money(y.donated as never),
        money(y.carriedIn as never),
        closing(y),
      ]),
    ).toEqual([
      ["2025", "1600.00", "1000.00", "0.00", "600.00"],
      ["2026", "1000.00", "1000.00", "600.00", "600.00"],
    ]);
    expect(["2025-03", "2025-09", "2026-02"].map((k) => closing(find(a.months, k)))).toEqual([
      "1200.00",
      "600.00",
      "600.00",
    ]);

    // b
    const b = view(load("ds-chr-carry.csv", "ds-chr-carry-over-addon.csv"));
    const apr = find(b.months, "2026-04");
    const may = find(b.months, "2026-05");
    expect([
      money(apr?.carriedIn as never),
      money(apr?.required as never),
      money(apr?.donated as never),
      closing(apr),
    ]).toEqual(["600.00", "0.00", "1500.00", "-900.00"]);
    expect([
      money(may?.carriedIn as never),
      money(may?.required as never),
      money(may?.donated as never),
      closing(may),
    ]).toEqual(["-900.00", "1000.00", "0.00", "100.00"]);
    const y26 = b.years[1];
    expect([
      money(y26?.required as never),
      money(y26?.donated as never),
      money(y26?.carriedIn as never),
      closing(y26),
    ]).toEqual(["2000.00", "2500.00", "600.00", "100.00"]);

    // c: opening 250.00 is added exactly once.
    const c = view(carry, 25000n);
    expect(c.years.map((y) => [money(y.carriedIn as never), closing(y)])).toEqual([
      ["250.00", "850.00"],
      ["850.00", "850.00"],
    ]);
    expect(view(carry, 0n).years[0]?.closing).toBe(a.years[0]?.closing);

    // d: October donation 300.00 on top of DS-CHR-C45.
    const d = view(load("ds-chr-c45.csv"));
    expect([closing(find(d.months, "2026-10")), closing(find(d.months, "2026-11"))]).toEqual([
      "-700.00",
      "-600.00",
    ]);
    const d2026 = d.years[0];
    expect([
      money(d2026?.required as never),
      money(d2026?.donated as never),
      closing(d2026),
    ]).toEqual(["-300.00", "300.00", "-600.00"]);

    // e: DS-CHR-NEG then a month with base 500.00.
    const e = view([
      ...load("ds-chr-neg.csv"),
      row("2026-09-05", "income", "500.00", { flag: true }),
    ]);
    expect([closing(find(e.months, "2026-08")), closing(find(e.months, "2026-09"))]).toEqual([
      "-120.00",
      "-20.00",
    ]);

    // f, g: the first tracked period is the month of the earliest row of any kind.
    const f = view(load("ds-chr-a.csv"), 25000n);
    expect(f.months).toHaveLength(1);
    expect([
      money(f.months[0]?.required as never),
      money(f.months[0]?.donated as never),
      closing(f.months[0]),
    ]).toEqual(["1600.00", "300.00", "1550.00"]);
    const g = view([...load("ds-chr-a.csv"), row("2026-02-20", "expense", "40.00")], 25000n);
    expect(g.months[0]?.month).toBe("2026-02");
    expect(
      ["2026-02", "2026-03", "2026-04", "2026-05"].map((k) => closing(find(g.months, k))),
    ).toEqual(["250.00", "250.00", "250.00", "1550.00"]);
  });

  it("TC-CHR-032 FR-CHR-03#6 extra percentage input: at most two decimals", () => {
    const a = load("ds-chr-a.csv");
    const accepted: [string, string, string][] = [
      ["0", "0", "800.00"],
      ["10", "800.00", "1600.00"],
      ["100", "8000.00", "8800.00"],
      ["12.5", "1000.00", "1800.00"],
      ["12.34", "987.20", "1787.20"],
    ];
    for (const [text, extra, required] of accepted) {
      const parsed = parseExtraPercent(text);
      if (!parsed.ok) throw new Error(`rejected ${text}`);
      const p = charityPortions(charityBase(a), parsed.hundredths);
      expect([text, money(p.extra), money(p.required)]).toEqual([
        text,
        extra.replace(/^0$/, "0.00"),
        required,
      ]);
    }
    for (const text of ["12.345", "-5", "101", "abc", ""]) {
      expect([text, parseExtraPercent(text).ok]).toEqual([text, false]);
    }
    expect(parseExtraPercent("12.345")).toEqual({ ok: false, reason: "percent_precision" });
  });
});
