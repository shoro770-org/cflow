import {
  charityMonths,
  charityYears,
  generateSeedRows,
  toMinor,
  type CharityRow,
} from "@cflow/domain";
import type { CharityDrill, CharityResponse } from "@cflow/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { allowApprovedChange } from "../src/approval/index.js";
import { loadSyntheticSeed } from "../src/db/seed/index.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// M4-03: the charity API on a large ledger (NFR-PERF-01). The oracle is the exact domain function applied to
// the generated rows; no value is taken from the code under test. The dashboard bound is 3 seconds.
// TC-CHR-021, TC-CHR-030 and TC-CHR-031 are not built here: they need the reclassify, rule and setting
// actions of M3 and M6, which are not on main (TC-CHR-007 is a unit case, already automated in the domain).

const OWNER = { sub: "sub-owner-403", email: "owner@example.test" };
const BOUND_MS = 3000;

let db: ThrowawayDb;
let mock: MockOidc;
let t: TestApp;
let cookie = "";

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
  t = await makeApp(db.sql, mock);
  cookie = `__Host-session=${(await signIn(t, mock, OWNER)).sessionToken ?? ""}`;
});
afterAll(async () => {
  await t?.app.close();
  await mock?.close();
  await db?.drop();
});

const get = (url: string) => t.app.inject({ method: "GET", url, headers: { cookie } });

describe("charity API", () => {
  it("TC-PERF-004 the charity view of a large ledger answers within the dashboard bound and equals the oracle", async () => {
    await loadSyntheticSeed(db.sql, 5000);
    const seed = generateSeedRows(5000);
    const incomeIndexes = seed.filter((r) => r.group === "income").map((r) => r.index);
    const flagged = new Set(incomeIndexes.filter((_, n) => n % 5 < 2));
    // Some seeded rows are approved: the fixture opens the approval guard for this setup step only.
    await db.sql.begin(async (tx) => {
      await allowApprovedChange(tx);
      await tx`UPDATE transaction SET maaser_flag = true WHERE id = ANY(${[...flagged].map((i) => `seed-${i}`)})`;
    });
    // The extra percentage and the opening balance are configuration values (read-only here).
    await db.sql`UPDATE setting SET value = '1234'::jsonb WHERE key = 'extra_percentage_hundredths'`;
    await db.sql`UPDATE setting SET value = '-12345'::jsonb WHERE key = 'opening_charity_balance_minor'`;
    const oracleRows: CharityRow[] = seed.map((r) => ({
      date: r.date,
      type: r.group === "income" ? "income" : "expense",
      isRefund: r.group === "refund",
      amount: r.amountMinor,
      flag: flagged.has(r.index),
      categoryKind: r.group === "transfer" ? "transfer" : "expense",
      isCharityCategory: r.category === "Charity",
    }));
    const months = charityMonths(oracleRows, {
      extraHundredths: 1234n,
      openingBalance: toMinor(-12_345n),
    });
    const years = charityYears(months);

    // Five timed runs of the whole view (months, years, running balance); each is within the bound.
    let body: CharityResponse | undefined;
    for (let run = 0; run < 5; run++) {
      const started = performance.now();
      const response = await get("/api/charity");
      expect(performance.now() - started).toBeLessThan(BOUND_MS);
      expect(response.statusCode).toBe(200);
      body = response.json() as CharityResponse;
    }
    const wire = (m: Record<string, unknown>) =>
      Object.fromEntries(
        Object.entries(m).map(([k, v]) => [k, typeof v === "bigint" ? v.toString() : v]),
      );
    expect(body?.extraHundredths).toBe("1234");
    expect(body?.openingBalanceMinor).toBe("-12345");
    expect(body?.months).toEqual(months.map((m) => wire({ ...m })));
    expect(body?.years).toEqual(years.map((y) => wire({ ...y })));

    // The drill-down lists add up to the figures of the busiest month (FR-CHR-09).
    const month = months.reduce((a, b) => (b.donated > a.donated ? b : a));
    const rows = async (figure: string) =>
      (
        await get(`/api/charity/rows?period=${month.month}&figure=${figure}`)
      ).json() as CharityDrill;
    const [income, expenses, donated] = await Promise.all([
      rows("flagged_income"),
      rows("flagged_expenses"),
      rows("donated"),
    ]);
    expect(BigInt(income.totalMinor) - BigInt(expenses.totalMinor)).toBe(month.base);
    expect(BigInt(donated.totalMinor) * 10_000n).toBe(month.donated);
    expect(donated.rows.length).toBeGreaterThan(0);
    // A month after the last row extends the running balance with zero rows and keeps every earlier month.
    const after = (await get("/api/charity?through=2030-02")).json() as CharityResponse;
    expect(after.months.length).toBeGreaterThan(months.length);
    expect(after.months.at(-1)?.month).toBe("2030-02");
    expect(after.months.at(-1)?.carriedIn).toBe(months.at(-1)?.closing.toString());
    expect(after.months.slice(0, months.length)).toEqual(body?.months);
    expect((await get("/api/charity/rows?period=2026-13&figure=donated")).statusCode).toBe(400);
    expect((await get("/api/charity?through=bad")).statusCode).toBe(400);
  }, 60_000);
});
