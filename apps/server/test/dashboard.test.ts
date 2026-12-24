import { SEED_TAXONOMY, generateSeedRows, type SeedRow } from "@cflow/domain";
import type {
  DashboardCategories,
  DashboardMatrix,
  DashboardSummary,
  Filter,
  QuerySpec,
  RowsResult,
  ValuesResult,
} from "@cflow/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadSyntheticSeed } from "../src/db/seed/index.js";
import type { Sql } from "../src/db/client.js";
import { queryCategories, queryMatrix, querySummary } from "../src/query/index.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";
import { loadCore, readCore, type CoreRow } from "./support/ds-core.js";

// Dashboard aggregates (M1-05, FR-DASH-01..06) against the independent exact oracle: expected values come from
// the case tables, the fixture files and plain bigint sums, never from the code under test.

const OWNER = { sub: "sub-owner-501", email: "owner@example.test" };

let db: ThrowawayDb;
let mock: MockOidc;
let t: TestApp;
let cookie = "";

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
  await loadCore(db.sql);
  t = await makeApp(db.app, mock);
  cookie = `__Host-session=${(await signIn(t, mock, OWNER)).sessionToken ?? ""}`;
});
afterAll(async () => {
  await mock?.close();
  await db?.drop();
});

// "2,085.75" -> "208575"; "-35.00" -> "-3500".
function m(text: string): string {
  const clean = text.replace(/,/g, "");
  const negative = clean.startsWith("-");
  const [whole = "0", fraction = ""] = clean.replace("-", "").split(".");
  const value = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  return (negative ? -value : value).toString();
}

type Spec = Partial<QuerySpec>;
const between = (min: string, max: string): Filter => ({ column: "date", op: "range", min, max });
const period = (min: string, max: string): Spec => ({ filters: [between(min, max)] });
const full = (spec: Spec): QuerySpec => ({
  filters: [],
  sort: [],
  offset: 0,
  limit: 200,
  ...spec,
});

async function get<T>(path: string, spec: Spec = {}, extra = ""): Promise<T> {
  const res = await t.app.inject({
    method: "GET",
    url: `${path}?spec=${encodeURIComponent(JSON.stringify(spec))}${extra}`,
    headers: { cookie },
  });
  expect(res.statusCode).toBe(200);
  return res.json() as T;
}
const summary = (spec: Spec) => get<DashboardSummary>("/api/dashboard/summary", spec);
const categories = (spec: Spec, parent?: string) =>
  get<DashboardCategories>(
    "/api/dashboard/categories",
    spec,
    parent === undefined ? "" : `&parent=${parent}`,
  );
const matrix = (spec: Spec) => get<DashboardMatrix>("/api/dashboard/matrix", spec);
const rows = (spec: Spec) => get<RowsResult>("/api/views/ledger/rows", { limit: 1000, ...spec });
const keys = (result: RowsResult): string[] =>
  result.rows.map((row) => String(row["id"]).split(":")[1] ?? "");

/** label -> income / expense minor of a category table. */
function byLabel(result: DashboardCategories): Record<string, { income: string; expense: string }> {
  return Object.fromEntries(
    result.rows.map((r) => [r.label, { income: r.incomeMinor, expense: r.expenseMinor }]),
  );
}

/** A throwaway database loaded with a ledger fixture, for the cases that need their own data. */
async function withDb<T>(file: string, body: (sql: Sql) => Promise<T>): Promise<T> {
  const own = await createThrowawayDb();
  try {
    await own.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
    await loadCore(own.sql, file);
    return await body(own.sql);
  } finally {
    await own.drop();
  }
}

/** Copies a template row with another id, date, amount and description (test setup only). */
async function addRow(
  sql: Sql,
  template: string,
  id: string,
  date: string,
  amountMinor: string,
  description = "Synthetic row",
): Promise<void> {
  await sql`
    INSERT INTO transaction (id, content_key, import_batch_id, account_id, original_date, direction, amount_minor,
      type, is_refund, description, description_norm, category_id, maaser_flag, classification_source)
    SELECT ${id}, ${id}, import_batch_id, account_id, ${date}::date, direction, ${amountMinor}::bigint, type,
      false, ${description}, lower(${description}), category_id, false, 'rule'
    FROM transaction WHERE id = ${template}`;
}

describe("dashboard aggregates", () => {
  it("TC-DASH-001 totals per period and category: refunds netted, transfers excluded, empty period", async () => {
    // Rows e to g (effective date basis, cash-flow view) arrive with M5.
    const a = await summary(period("2026-01-01", "2026-01-31"));
    expect([a.incomeMinor, a.expenseMinor, a.netMinor]).toEqual([
      m("11,000.00"),
      m("2,085.75"),
      m("8,914.25"),
    ]);
    expect(a.transfers).toEqual({ count: 1, totalMinor: m("1,185.75") });
    const aCategories = byLabel(await categories(period("2026-01-01", "2026-01-31")));
    expect(aCategories["Work"]?.income).toBe(m("8,000.00"));
    expect(aCategories["Rental"]?.income).toBe(m("3,000.00"));
    for (const [label, amount] of Object.entries({
      Food: "730.75",
      Transport: "250.00",
      Health: "85.00",
      Education: "600.00",
      Charity: "300.00",
      "Work costs": "120.00",
    })) {
      expect(aCategories[label]?.expense, label).toBe(m(amount));
    }
    expect(aCategories["Internal transfer"]).toBeUndefined();

    const bSpec = period("2026-02-01", "2026-02-28");
    const b = await summary(bSpec);
    expect([b.incomeMinor, b.expenseMinor]).toEqual([m("12,500.00"), m("1,580.40")]);
    const bCategories = byLabel(await categories(bSpec));
    expect(bCategories["Health"]?.expense).toBe(m("-35.00"));
    expect(bCategories["Work costs"]?.expense).toBe(m("-20.00"));

    const c = await summary(period("2026-01-15", "2026-02-15"));
    expect([c.incomeMinor, c.expenseMinor, c.netMinor]).toEqual([
      m("11,000.00"),
      m("1,630.65"),
      m("9,369.35"),
    ]);

    const d = await summary(period("2026-01-01", "2026-12-31"));
    expect([d.incomeMinor, d.expenseMinor, d.netMinor]).toEqual([
      m("44,500.00"),
      m("5,643.15"),
      m("38,856.85"),
    ]);

    const h = await summary(period("2026-06-01", "2026-06-30"));
    expect(h).toEqual({
      incomeMinor: "0",
      expenseMinor: "0",
      netMinor: "0",
      count: 0,
      unclassified: { count: 0, totalMinor: "0" },
      transfers: { count: 0, totalMinor: "0" },
    });
    expect((await categories(period("2026-06-01", "2026-06-30"))).rows).toEqual([]);
  });

  it("TC-DASH-005 every total equals an independent exact sum: DS-CORE, DS-LV1 N=5,000 and small amounts", async () => {
    // DS-CORE through the HTTP routes (session gate included), with the pinned drill-down.
    const core = readCore().map((r: CoreRow): OracleRow => ({
      date: r.date,
      parent: r.parent,
      sub: r.sub,
      income: r.type === "income",
      signed: r.refund ? -r.amountMinor : r.amountMinor,
      excluded: r.parent === "Transfers",
    }));
    const all = period("2026-01-01", "2026-12-31");
    await compareWithOracle(
      {
        summary: await summary(all),
        categories: await categories(all),
        matrix: await matrix(all),
        subs: async (id) => categories(all, id),
      },
      core,
    );
    const food = (await categories(all)).rows.find((r) => r.label === "Food");
    const groceries = (await categories(all, food?.categoryId)).rows.find(
      (r) => r.label === "Food > Groceries",
    );
    const listed = await rows({
      filters: [
        between("2026-01-01", "2026-01-31"),
        { column: "category_rollup", op: "in", values: [groceries?.categoryId ?? ""] },
      ],
      sort: [{ column: "date", direction: "asc" }],
    });
    expect(listed.rows.map((r) => [String(r["id"]).split(":")[1], r["date"], r["amount"]])).toEqual(
      [
        ["C02", "2026-01-05", m("420.50")],
        ["C07", "2026-01-20", m("310.25")],
      ],
    );
    expect(
      (await categories(period("2026-01-01", "2026-01-31"), food?.categoryId)).rows,
    ).toMatchObject([{ label: "Food > Groceries", expenseMinor: m("730.75") }]);

    // DS-LV1 (generated, N = 5,000): the same properties over a large ledger.
    const lv1 = await createThrowawayDb();
    try {
      await lv1.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
      await loadSyntheticSeed(lv1.sql, 5000);
      const spec = full(all);
      await compareWithOracle(
        {
          summary: await querySummary(lv1.sql, spec),
          categories: await queryCategories(lv1.sql, spec),
          matrix: await queryMatrix(lv1.sql, spec),
          subs: (id) => queryCategories(lv1.sql, spec, id),
        },
        generateSeedRows(5000).map(seedOracleRow),
      );
    } finally {
      await lv1.drop();
    }

    // Small amounts: binary floating point would change a cent.
    await withDb("ds-core-ledger.csv", async (sql) => {
      const template = "cal-1:C02";
      for (let i = 0; i < 10; i++) await addRow(sql, template, `s10-${i}`, "2030-01-01", "10");
      for (let i = 0; i < 3; i++) await addRow(sql, template, `s3-${i}`, "2030-02-01", "10");
      await addRow(sql, template, "s3-x", "2030-02-01", "20");
      await sql`
        INSERT INTO transaction (id, content_key, import_batch_id, account_id, original_date, direction, amount_minor,
          type, is_refund, description, description_norm, category_id, maaser_flag, classification_source)
        SELECT 'k-' || n, 'k-' || n, import_batch_id, account_id, '2030-03-01', direction, 1, type, false,
          'Synthetic row', 'synthetic row', category_id, false, 'rule'
        FROM transaction, generate_series(1, 1000) AS n WHERE id = ${template}`;
      const total = async (day: string) =>
        (await querySummary(sql, full(period(day, day)))).expenseMinor;
      expect(await total("2030-01-01")).toBe(m("1.00"));
      expect(await total("2030-02-01")).toBe(m("0.50"));
      expect(await total("2030-03-01")).toBe(m("10.00"));
    });
  });

  it("TC-DASH-007 period edges include each row exactly once", async () => {
    const expense = async (sql: Sql, min: string, max: string) => {
      const result = await querySummary(sql, full(period(min, max)));
      return [result.expenseMinor, result.count];
    };
    await withDb("ds-bound-ledger.csv", async (sql) => {
      const table: [string, string, string, number][] = [
        ["2026-03-01", "2026-03-31", "500.00", 2],
        ["2026-02-28", "2026-03-01", "300.00", 2],
        ["2026-03-01", "2026-03-15", "200.00", 1],
        ["2026-03-16", "2026-03-31", "300.00", 1],
        ["2026-01-01", "2026-12-31", "1,000.00", 4],
        ["2026-03-01", "2026-03-01", "200.00", 1],
        ["2026-03-31", "2026-03-31", "300.00", 1],
        // End before start: an empty period, never an error and never the whole ledger.
        ["2026-04-01", "2026-03-31", "0.00", 0],
      ];
      for (const [min, max, total, count] of table) {
        expect(await expense(sql, min, max), `${min}..${max}`).toEqual([m(total), count]);
      }
    });

    // The year-boundary file (4 rows) plus a far-future and a far-past row.
    await withDb("ds-bound-ledger.csv", async (sql) => {
      const template = "cal-1:B02";
      await addRow(sql, template, "y1", "2025-12-30", "10000");
      await addRow(sql, template, "y2", "2025-12-31", "20000");
      await addRow(sql, template, "y3", "2026-01-01", "30000");
      await addRow(sql, template, "y4", "2026-01-02", "40000");
      await addRow(sql, template, "far", "2027-06-01", "5000");
      await addRow(sql, template, "past", "1999-01-01", "6000");
      await sql`DELETE FROM transaction WHERE id LIKE 'cal-1:B%'`;
      expect(await expense(sql, "2025-01-01", "2025-12-31")).toEqual([m("300.00"), 2]);
      expect(await expense(sql, "2026-01-01", "2026-12-31")).toEqual([m("700.00"), 2]);
      expect(await expense(sql, "2025-12-31", "2026-01-01")).toEqual([m("500.00"), 2]);
      expect(await expense(sql, "2027-01-01", "2027-12-31")).toEqual([m("50.00"), 1]);
      expect(await expense(sql, "1999-01-01", "1999-12-31")).toEqual([m("60.00"), 1]);
    });
  });

  it("TC-DASH-010 filters alone and combined", async () => {
    const jan_apr = between("2026-01-01", "2026-04-30");
    const listed = (...filters: Filter[]) => rows({ filters: [jan_apr, ...filters] });
    const totals = async (...filters: Filter[]) => {
      const s = await summary({ filters: [jan_apr, ...filters] });
      return [s.incomeMinor, s.expenseMinor];
    };
    const ids = async (column: string): Promise<Record<string, string>> => {
      const values = await get<ValuesResult>("/api/views/ledger/values", {}, `&column=${column}`);
      return Object.fromEntries(values.values.map((v) => [v.label ?? "", v.value ?? ""]));
    };
    const inList = (column: string, ...values: string[]): Filter => ({ column, op: "in", values });

    expect(await totals(inList("provider", "cal"))).toEqual([m("0"), m("3,943.15")]);
    expect(await totals(inList("provider", "poalim_agudat"))).toEqual([m("9,000.00"), m("0")]);
    expect(await totals(inList("provider", "discount"))).toEqual([m("35,500.00"), m("1,700.00")]);

    const category = await ids("category");
    const groceries = await listed(inList("category", category["Food > Groceries"] ?? ""));
    expect(groceries.count).toBe(6);
    expect(await totals(inList("category", category["Food > Groceries"] ?? ""))).toEqual([
      m("0"),
      m("2,396.15"),
    ]);

    const transfer = inList("category", category["Internal transfer > Internal transfer"] ?? "");
    const january = await rows({ filters: [between("2026-01-01", "2026-01-31"), transfer] });
    const february = await rows({ filters: [between("2026-02-01", "2026-02-28"), transfer] });
    expect([keys(january), keys(february)]).toEqual([["C08"], ["C21"]]);
    expect(await totals(transfer)).toEqual([m("0"), m("0")]);

    const income = await listed(inList("type_label", "income"));
    expect(income.count).toBe(9);
    expect(await totals(inList("type_label", "income"))).toEqual([m("44,500.00"), m("0")]);
    expect((await listed(inList("type_label", "expense", "refund"))).count).toBe(24);

    const flagged = { column: "flag", op: "is", value: true } as const;
    expect(keys(await listed(flagged)).sort()).toEqual(
      ["C01", "C05", "C09", "C11", "C18", "C19", "C20", "C22", "C27", "C31"].sort(),
    );
    expect(await totals(flagged)).toEqual([m("35,500.00"), m("1,100.00")]);

    const unclassified = inList("category", category["Unclassified > Unclassified"] ?? "");
    expect(keys(await listed(unclassified)).sort()).toEqual(["C28", "C29"]);
    expect(await totals(unclassified)).toEqual([m("0"), m("227.00")]);
    expect(keys(await listed(inList("classification_source", "manual")))).toEqual(["C33"]);
    const classified = Object.entries(category)
      .filter(([label]) => label !== "Unclassified > Unclassified")
      .map(([, id]) => id);
    expect((await listed(inList("category", ...classified))).count).toBe(31);

    const market = (text: string): Filter => ({
      column: "description",
      op: "contains",
      value: text,
    });
    for (const text of ["market", "MARKET"]) {
      expect(keys(await listed(market(text))).sort()).toEqual(["C02", "C07", "C12", "C23", "C32"]);
      expect(await totals(market(text))).toEqual([m("0"), m("2,196.15")]);
    }

    const cal = inList("provider", "cal");
    expect(keys(await listed(cal, flagged)).sort()).toEqual(["C09", "C19", "C20"]);
    expect(await totals(cal, flagged)).toEqual([m("0"), m("500.00")]);
    const courses = inList("category", category["Education > Courses"] ?? "");
    expect(keys(await listed(cal, flagged, courses))).toEqual(["C19"]);

    expect((await rows({})).count).toBe(33);
    expect(await summary({})).toMatchObject({
      incomeMinor: m("44,500.00"),
      expenseMinor: m("5,643.15"),
    });

    // Description text is matched as typed: two spaces match a description stored with two spaces only.
    await withDb("ds-core-ledger.csv", async (sql) => {
      await addRow(sql, "cal-1:C02", "dbl", "2030-01-01", "100", "Alpha  Market");
      const count = async (value: string) =>
        (
          await querySummary(
            sql,
            full({ filters: [between("2030-01-01", "2030-01-01"), market(value)] }),
          )
        ).count;
      expect(await count("alpha  market")).toBe(1);
      expect(await count("alpha market")).toBe(0);
    });
  });

  it("TC-DASH-014 sort is locale-aware and deterministic", async () => {
    const jan_apr = between("2026-01-01", "2026-04-30");
    const sorted = async (column: string, direction: "asc" | "desc") =>
      rows({ filters: [jan_apr], sort: [{ column, direction }] });
    // The date-basis part (effective basis) arrives with M5.
    const asc = keys(await sorted("date", "asc"));
    expect([asc[0], asc[asc.length - 1]]).toEqual(["C01", "C33"]);
    // Descending reverses the dates; rows of one date keep the ascending tie-break (ADR 0016).
    const dates = async (direction: "asc" | "desc") =>
      (await sorted("date", direction)).rows.map((r) => r["date"]);
    expect(await dates("desc")).toEqual([...(await dates("asc"))].reverse());

    expect(keys(await sorted("amount", "asc")).slice(0, 5)).toEqual([
      "C20",
      "C15",
      "C24",
      "C30",
      "C28",
    ]);

    const byDescription = await sorted("description", "asc");
    const distinct = [...new Set(byDescription.rows.map((r) => String(r["description"])))];
    expect(distinct.slice(0, 5)).toEqual([
      "Alpha Market",
      "Beta Fuel",
      "bit payment Mu",
      "bit transfer Lambda",
      "Card bill Cal Jan",
    ]);
    expect(keys(await sorted("description", "asc"))).toEqual(keys(byDescription));
  });

  it("TC-DASH-015 grouping and the month-by-category matrix add up", async () => {
    const all = period("2026-01-01", "2026-04-30");
    const result = await matrix(all);
    expect(result.months).toEqual(["2026-01", "2026-02", "2026-03", "2026-04"]);
    // By month: net per month and the sum.
    expect(result.net.cells.map((c) => c.minor)).toEqual([
      m("8,914.25"),
      m("10,919.60"),
      m("11,673.00"),
      m("7,350.00"),
    ]);
    expect(result.net.totalMinor).toBe(m("38,856.85"));

    // By provider (group subtotals of the query layer).
    const groups = await get<{
      groups: { key: string; incomeMinor: string; expenseMinor: string }[];
    }>("/api/views/ledger/groups", { filters: all.filters ?? [], groupBy: "provider" });
    const net = (key: string): bigint => {
      const g = groups.groups.find((x) => x.key === key);
      return BigInt(g?.incomeMinor ?? "0") - BigInt(g?.expenseMinor ?? "0");
    };
    expect([net("discount"), net("cal"), net("poalim_agudat")].map(String)).toEqual([
      m("33,800.00"),
      m("-3,943.15"),
      m("9,000.00"),
    ]);

    // Parent category totals (fixtures README 2.3).
    const parents = byLabel(await categories(all));
    const expected: Record<string, [string, string]> = {
      Rental: ["9,000.00", "0"],
      Work: ["35,500.00", "0"],
      Charity: ["0", "1,100.00"],
      Education: ["0", "1,000.00"],
      Food: ["0", "2,576.15"],
      Health: ["0", "110.00"],
      Transport: ["0", "530.00"],
      Unclassified: ["0", "227.00"],
      "Work costs": ["0", "100.00"],
    };
    for (const [label, [income, expense]] of Object.entries(expected)) {
      expect(parents[label], label).toEqual({ income: m(income), expense: m(expense) });
    }
    expect(Object.keys(parents).sort()).toEqual(Object.keys(expected).sort());

    // The matrix cells, with the row totals and the column totals.
    const cell = (parent: string, sub: string, month: string): string => {
      const row = result.parents
        .find((p) => p.label === parent)
        ?.children.find((c) => c.label === `${parent} > ${sub}`);
      return row?.cells.find((c) => c.month === month)?.minor ?? "0";
    };
    expect(cell("Food", "Groceries", "2026-01")).toBe(m("730.75"));
    expect(cell("Food", "Groceries", "2026-02")).toBe(m("515.40"));
    expect(cell("Food", "Groceries", "2026-03")).toBe(m("500.00"));
    expect(cell("Food", "Groceries", "2026-04")).toBe(m("650.00"));
    expect(
      ["2026-01", "2026-02", "2026-03", "2026-04"].map((mo) => cell("Health", "Pharmacy", mo)),
    ).toEqual([m("85.00"), m("-35.00"), m("60.00"), "0"]);
    expect(
      ["2026-01", "2026-02", "2026-03", "2026-04"].map((mo) => cell("Work", "Salary", mo)),
    ).toEqual([m("8,000.00"), m("8,000.00"), m("10,000.00"), m("8,000.00")]);
    const food = result.parents.find((p) => p.label === "Food");
    expect(food?.children.find((c) => c.label === "Food > Groceries")?.totalMinor).toBe(
      m("2,396.15"),
    );
    expect(
      result.parents
        .find((p) => p.label === "Work")
        ?.children.find((c) => c.label === "Work > Salary")?.totalMinor,
    ).toBe(m("34,000.00"));
    expect(result.parents.some((p) => p.label === "Internal transfer")).toBe(false);
    // Column totals equal the totals of TC-DASH-001 (income and expense kept apart).
    expect(result.income.cells.map((c) => c.minor)).toEqual([
      m("11,000.00"),
      m("12,500.00"),
      m("13,000.00"),
      m("8,000.00"),
    ]);
    expect(result.expense.cells.map((c) => c.minor)).toEqual([
      m("2,085.75"),
      m("1,580.40"),
      m("1,327.00"),
      m("650.00"),
    ]);
    expect([result.income.totalMinor, result.expense.totalMinor]).toEqual([
      m("44,500.00"),
      m("5,643.15"),
    ]);

    // With the flag filter the subtotals add up to 35,500.00 - 1,100.00.
    const flagged = await matrix({
      filters: [...(all.filters ?? []), { column: "flag", op: "is", value: true }],
    });
    expect(flagged.net.totalMinor).toBe(m("34,400.00"));
  });

  it("TC-DASH-018 unclassified indicator follows the period", async () => {
    // Rows d and e (reclassification) arrive with the approval and classification work of M3.
    const march = await summary(period("2026-03-01", "2026-03-31"));
    expect(march.unclassified).toEqual({ count: 2, totalMinor: m("227.00") });
    const january = await summary(period("2026-01-01", "2026-01-31"));
    expect(january.unclassified).toEqual({ count: 0, totalMinor: "0" });
    const all = await summary(period("2026-01-01", "2026-04-30"));
    expect(all.unclassified).toEqual({ count: 2, totalMinor: m("227.00") });
    // Other filters do not change the indicator (it must equal the work queue); C33 (manual) is not counted.
    const filtered = await summary({
      filters: [
        between("2026-01-01", "2026-04-30"),
        { column: "provider", op: "in", values: ["discount"] },
      ],
    });
    expect(filtered.unclassified).toEqual({ count: 2, totalMinor: m("227.00") });
  });
});

// ---- oracle: plain bigint sums over the fixture rows ----
interface OracleRow {
  date: string;
  parent: string;
  sub: string;
  income: boolean;
  /** Refunds negative. */
  signed: bigint;
  /** Internal transfers. */
  excluded: boolean;
}

const PARENT_OF_SUB = new Map<string, string>([
  ...SEED_TAXONOMY.flatMap((e) => e.subs.map((s): [string, string] => [s, e.parent])),
  ["Charity", "Charity"],
  ["Unclassified", "Unclassified"],
]);

function seedOracleRow(row: SeedRow): OracleRow {
  return {
    date: row.date,
    parent: PARENT_OF_SUB.get(row.category) ?? "Internal transfer",
    sub: row.category,
    income: row.category === "Salary",
    signed: row.group === "refund" ? -row.amountMinor : row.amountMinor,
    excluded: row.category === "Internal transfer",
  };
}

interface Actual {
  summary: DashboardSummary;
  categories: DashboardCategories;
  matrix: DashboardMatrix;
  subs: (parentId: string) => Promise<DashboardCategories>;
}

const add = (map: Map<string, bigint>, key: string, value: bigint): void => {
  map.set(key, (map.get(key) ?? 0n) + value);
};
const nonZero = (map: Map<string, bigint>): [string, string][] =>
  [...map]
    .filter(([, v]) => v !== 0n)
    .map(([k, v]): [string, string] => [k, v.toString()])
    .sort();

async function compareWithOracle(actual: Actual, data: OracleRow[]): Promise<void> {
  const kept = data.filter((r) => !r.excluded);
  const sum = (pick: (r: OracleRow) => boolean): bigint =>
    kept.filter(pick).reduce((total, r) => total + r.signed, 0n);
  const income = sum((r) => r.income);
  const expense = sum((r) => !r.income);
  expect([
    actual.summary.incomeMinor,
    actual.summary.expenseMinor,
    actual.summary.netMinor,
  ]).toEqual([income.toString(), expense.toString(), (income - expense).toString()]);
  expect(actual.summary.count).toBe(kept.length);
  expect(actual.categories.totals).toMatchObject({
    incomeMinor: income.toString(),
    expenseMinor: expense.toString(),
  });

  const parentCells = new Map<string, bigint>();
  const parents = new Set(kept.map((r) => r.parent));
  expect(actual.categories.rows.map((r) => r.label).sort()).toEqual([...parents].sort());
  for (const row of actual.categories.rows) {
    const mine = kept.filter((r) => r.parent === row.label);
    expect([row.incomeMinor, row.expenseMinor, row.count]).toEqual([
      mine
        .filter((r) => r.income)
        .reduce((s, r) => s + r.signed, 0n)
        .toString(),
      mine
        .filter((r) => !r.income)
        .reduce((s, r) => s + r.signed, 0n)
        .toString(),
      mine.length,
    ]);
    const subs = await actual.subs(row.categoryId);
    const subLabels = [...new Set(mine.map((r) => `${r.parent} > ${r.sub}`))].sort();
    expect(subs.rows.map((r) => r.label).sort()).toEqual(subLabels);
    for (const sub of subs.rows) {
      const own = mine.filter((r) => `${r.parent} > ${r.sub}` === sub.label);
      expect(sub.netMinor).toBe(
        (
          own.filter((r) => r.income).reduce((s, r) => s + r.signed, 0n) -
          own.filter((r) => !r.income).reduce((s, r) => s + r.signed, 0n)
        ).toString(),
      );
    }
    parentCells.set(row.label, 0n);
  }

  // Matrix: sub-category cells, parent cells, side totals and net per month, all against plain sums.
  const month = (r: OracleRow): string => r.date.slice(0, 7);
  const wantCells = new Map<string, bigint>();
  const wantParent = new Map<string, bigint>();
  const wantSide = new Map<string, bigint>();
  const wantNet = new Map<string, bigint>();
  for (const r of kept) {
    add(wantCells, `${r.parent} > ${r.sub}|${month(r)}`, r.signed);
    add(wantParent, `${r.parent}|${month(r)}`, r.signed);
    add(wantSide, `${r.income ? "income" : "expense"}|${month(r)}`, r.signed);
    add(wantNet, month(r), r.income ? r.signed : -r.signed);
  }
  const gotCells = new Map<string, bigint>();
  const gotParent = new Map<string, bigint>();
  const gotSide = new Map<string, bigint>();
  const gotNet = new Map<string, bigint>();
  for (const parent of actual.matrix.parents) {
    for (const c of parent.cells) add(gotParent, `${parent.label}|${c.month}`, BigInt(c.minor));
    const childTotals = parent.children.reduce((s, c) => s + BigInt(c.totalMinor), 0n);
    expect(parent.totalMinor).toBe(childTotals.toString());
    for (const child of parent.children) {
      for (const c of child.cells) add(gotCells, `${child.label}|${c.month}`, BigInt(c.minor));
      expect(child.totalMinor).toBe(
        child.cells.reduce((s, c) => s + BigInt(c.minor), 0n).toString(),
      );
    }
  }
  for (const c of actual.matrix.income.cells) add(gotSide, `income|${c.month}`, BigInt(c.minor));
  for (const c of actual.matrix.expense.cells) add(gotSide, `expense|${c.month}`, BigInt(c.minor));
  for (const c of actual.matrix.net.cells) add(gotNet, c.month, BigInt(c.minor));
  expect(nonZero(gotCells)).toEqual(nonZero(wantCells));
  expect(nonZero(gotParent)).toEqual(nonZero(wantParent));
  expect(nonZero(gotSide)).toEqual(nonZero(wantSide));
  expect(nonZero(gotNet)).toEqual(nonZero(wantNet));
  expect([
    actual.matrix.income.totalMinor,
    actual.matrix.expense.totalMinor,
    actual.matrix.net.totalMinor,
  ]).toEqual([income.toString(), expense.toString(), (income - expense).toString()]);
}
