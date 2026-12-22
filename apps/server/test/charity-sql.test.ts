import {
  charityMonths,
  charityYears,
  generateSeedRows,
  minorToMicro,
  toMinor,
  type CharityRow,
} from "@cflow/domain";
import { afterAll, describe, expect, it } from "vitest";
import { allowApprovedChange } from "../src/approval/index.js";
import { loadSyntheticSeed } from "../src/db/seed/index.js";
import { queryCharityMonths, queryCharityYears } from "../src/query/index.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";
import { loadCore, readCore } from "./support/ds-core.js";

// M4-02: the SQL charity aggregates equal the exact domain functions (FR-CHR-01..05, FR-CHR-10).
// Expected DS-CORE figures come from the case text (agorot, so x 10,000 for Micro); the generated ledger is
// compared with the domain functions applied to the same rows.
// TC-CHR-021, TC-CHR-030 and TC-CHR-031 are not built here: they need the reclassify, rule and setting
// actions of M3 and M6 (level I, other areas); this task only has the aggregates.

const dbs: ThrowawayDb[] = [];
afterAll(async () => {
  for (const db of dbs) await db.drop();
});
const micro = (minor: bigint) => minorToMicro(toMinor(minor));
const EXTRA = 1000n;

describe("charity SQL aggregates", () => {
  it("TC-CHR-039 SQL months and years equal the domain functions on DS-CORE and DS-LV1 with zero drift", async () => {
    // DS-CORE
    const core = await createThrowawayDb();
    dbs.push(core);
    await core.sql`INSERT INTO app_user (email) VALUES ('owner@example.test')`;
    await loadCore(core.sql);
    const coreRows: CharityRow[] = readCore().map((r) => ({
      date: r.date,
      type: r.type as "income" | "expense",
      isRefund: r.refund,
      amount: toMinor(r.amountMinor),
      flag: r.flag,
      categoryKind: r.parent === "Transfers" ? "transfer" : "expense",
      isCharityCategory: r.parent === "Charity",
    }));
    const coreMonths = await queryCharityMonths(core.sql, { extraHundredths: EXTRA });
    expect(coreMonths).toEqual(charityMonths(coreRows, { extraHundredths: EXTRA }));
    // Figures of the case: required, donated and closing balance of January to April 2026.
    const expected = [
      [145600n, 30000n, 115600n],
      [182400n, 30000n, 268000n],
      [200000n, 50000n, 418000n],
      [160000n, 0n, 578000n],
    ] as const;
    expected.forEach(([required, donated, closing], i) => {
      expect(coreMonths[i]?.required).toBe(micro(required));
      expect(coreMonths[i]?.donated).toBe(micro(donated));
      expect(coreMonths[i]?.closing).toBe(micro(closing));
    });
    const [year] = await queryCharityYears(core.sql, { extraHundredths: EXTRA });
    expect(year?.required).toBe(micro(688000n));
    expect(year?.donated).toBe(micro(110000n));
    expect(year?.remaining).toBe(micro(578000n));

    // DS-LV1 N=5,000: 40% of the income rows flagged, a fractional extra percentage, an opening balance.
    const lv1 = await createThrowawayDb();
    dbs.push(lv1);
    await lv1.sql`INSERT INTO app_user (email) VALUES ('owner@example.test')`;
    await loadSyntheticSeed(lv1.sql, 5000);
    const seed = generateSeedRows(5000);
    const incomeIndexes = seed.filter((r) => r.group === "income").map((r) => r.index);
    const flagged = new Set(incomeIndexes.filter((_, n) => n % 5 < 2));
    // Some seeded rows are approved: the fixture opens the approval guard for this setup step only.
    await lv1.sql.begin(async (tx) => {
      await allowApprovedChange(tx);
      await tx`UPDATE transaction SET maaser_flag = true WHERE id = ANY(${[...flagged].map((i) => `seed-${i}`)})`;
    });
    const lvRows: CharityRow[] = seed.map((r) => ({
      date: r.date,
      type: r.group === "income" ? "income" : "expense",
      isRefund: r.group === "refund",
      amount: r.amountMinor,
      flag: flagged.has(r.index),
      categoryKind: r.group === "transfer" ? "transfer" : "expense",
      isCharityCategory: r.category === "Charity",
    }));
    const options = { extraHundredths: 1234n, openingBalance: toMinor(-12_345n) };
    const months = await queryCharityMonths(lv1.sql, options);
    const domainMonths = charityMonths(lvRows, options);
    expect(domainMonths.length).toBeGreaterThan(6);
    expect(months).toEqual(domainMonths);
    const years = await queryCharityYears(lv1.sql, options);
    expect(years).toEqual(charityYears(domainMonths));
    // Zero drift: the year closing is the closing of its last month and carried in is the first month's.
    for (const y of years) {
      const own = months.filter((m) => m.month.startsWith(y.year));
      expect(y.closing).toBe(own[own.length - 1]?.closing);
      expect(y.carriedIn).toBe(own[0]?.carriedIn);
    }
  });
});
