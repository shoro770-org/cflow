import {
  getView,
  validateView,
  VIEWS,
  type ColumnDef,
  type Filter,
  type GroupsResult,
  type QuerySpec,
  type RowsResult,
  type TotalsResult,
  type ViewDef,
} from "@cflow/contracts";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readOwner } from "../src/db/owner.js";
import { queryRows } from "../src/query/index.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, MAIN_USER_ID, type ThrowawayDb } from "./support/test-db.js";
import { loadCore, minorOf, readCore, type CoreRow } from "./support/ds-core.js";

const OWNER = { sub: "sub-owner-201", email: "owner@example.test" };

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

type Spec = Partial<QuerySpec>;

async function call<T>(view: string, endpoint: string, spec: Spec, extra = ""): Promise<T> {
  const res = await t.app.inject({
    method: "GET",
    url: `/api/views/${view}/${endpoint}?spec=${encodeURIComponent(JSON.stringify(spec))}${extra}`,
    headers: { cookie },
  });
  expect(res.statusCode).toBe(200);
  return res.json() as T;
}
const rowsOf = (spec: Spec) => call<RowsResult>("ledger", "rows", { limit: 1000, ...spec });
const totalsOf = (spec: Spec) => call<TotalsResult>("ledger", "totals", spec);
const keysOf = (result: RowsResult) =>
  result.rows.map((row) => String(row["id"]).split(":")[1] ?? "");

// ---- oracle for TC-XC-001: expected values computed from the fixture, never from the code under test ----
type Raw = string | bigint | boolean | null;
interface Oracle {
  value: (row: CoreRow, all: CoreRow[]) => Raw;
  /** Enum columns: the text the table shows and sorts by. */
  label?: (row: CoreRow) => string;
}
// The fixture calls the reserved transfer parent "Transfers"; the seeded reserved parent is "Internal transfer".
const parentName = (row: CoreRow): string =>
  row.parent === "Transfers" ? "Internal transfer" : row.parent;
const full = (row: CoreRow): string => `${parentName(row)} > ${row.sub}`;
const typeOf = (row: CoreRow): string => (row.refund ? "refund" : row.type);
const balanceOf = (row: CoreRow, all: CoreRow[]): bigint => {
  const key = (r: CoreRow): string => `${r.date}|${r.account}:${r.key}`;
  return all
    .filter((r) => r.account === row.account && key(r) <= key(row))
    .reduce(
      (sum, r) => sum + (r.type === "income" || r.refund ? r.amountMinor : -r.amountMinor),
      0n,
    );
};
const ORACLES: Record<string, Oracle> = {
  approved: { value: (r) => r.approved },
  date: { value: (r) => r.date },
  effective_date: { value: (r) => (r.effective === "" ? null : r.effective) },
  description: { value: (r) => r.description },
  provider: {
    value: (r) => ({ Discount: "discount", Cal: "cal", Poalei: "poalim_agudat" })[r.provider] ?? "",
    label: (r) =>
      ({ discount: "Discount", cal: "Cal", poalim_agudat: "Poalim Agudat" })[
        { Discount: "discount", Cal: "cal", Poalei: "poalim_agudat" }[r.provider] ?? ""
      ] ?? "",
  },
  account: { value: (r) => r.account, label: (r) => r.account },
  category: { value: (r) => full(r), label: full },
  category_rollup: { value: (r) => full(r), label: full },
  parent_category: { value: (r) => parentName(r), label: parentName },
  installment_no: { value: () => null },
  flag: { value: (r) => r.flag },
  amount: { value: (r) => r.amountMinor },
  signed_effect: { value: (r) => (r.refund ? -r.amountMinor : r.amountMinor) },
  type_label: { value: typeOf, label: typeOf },
  classification_source: { value: (r) => r.source, label: (r) => r.source },
  notes: { value: (r) => (r.notes === "" ? null : r.notes) },
  import: { value: () => "ds-core-ledger.csv", label: () => "ds-core-ledger.csv" },
  running_balance: { value: balanceOf },
  id: { value: (r) => `${r.account}:${r.key}` },
};
// Enum values are ids in the database; the oracle compares by label, so the generated test maps through it.
const collator = new Intl.Collator("und");

function compareRaw(a: Raw, b: Raw, col: ColumnDef): number {
  if (a === null || a === "") return b === null || b === "" ? 0 : 1; // empty last (handled by caller for desc)
  if (b === null || b === "") return -1;
  if (typeof a === "bigint" && typeof b === "bigint") return a < b ? -1 : a > b ? 1 : 0;
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  if (col.type === "text")
    return collator.compare(String(a).toLowerCase(), String(b).toLowerCase());
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
}

/** Expected id order for a sort on one column, with empties last in both directions and the date-then-id tie-break. */
function expectedOrder(col: ColumnDef, direction: "asc" | "desc", all: CoreRow[]): string[] {
  const oracle = ORACLES[col.id];
  if (oracle === undefined) throw new Error(`no oracle for ${col.id}`);
  const sortValue = (row: CoreRow): Raw =>
    col.type === "enum" && oracle.label !== undefined ? oracle.label(row) : oracle.value(row, all);
  const isEmpty = (v: Raw): boolean => v === null || v === "";
  return [...all]
    .sort((a, b) => {
      const va = sortValue(a);
      const vb = sortValue(b);
      if (isEmpty(va) !== isEmpty(vb)) return isEmpty(va) ? 1 : -1;
      const first = isEmpty(va)
        ? 0
        : compareRaw(va, vb, col.type === "enum" ? { ...col, type: "text" } : col);
      const signed = direction === "asc" ? first : -first;
      if (signed !== 0) return signed;
      return a.date !== b.date
        ? a.date < b.date
          ? -1
          : 1
        : `${a.account}:${a.key}` < `${b.account}:${b.key}`
          ? -1
          : 1;
    })
    .map((row) => row.key);
}

/** One filter that selects at least one and not all rows, built from a present value, with the rows it must return. */
function sampleFilter(
  col: ColumnDef,
  all: CoreRow[],
): { filter: Filter; expected: string[] } | undefined {
  const oracle = ORACLES[col.id];
  if (oracle === undefined) throw new Error(`no oracle for ${col.id}`);
  const value = (row: CoreRow): Raw => oracle.value(row, all);
  const present = all.map(value).filter((v): v is Exclude<Raw, null> => v !== null && v !== "");
  const pick = present[present.length >> 1];
  const keys = (test: (row: CoreRow) => boolean): string[] => all.filter(test).map((r) => r.key);
  if (pick === undefined) return undefined; // an all-empty column (installment_no) is covered by is_empty
  switch (col.type) {
    case "text": {
      const needle = String(pick).slice(1, 5).trim().toUpperCase();
      return {
        filter: { column: col.id, op: "contains", value: needle },
        expected: keys((r) =>
          String(value(r) ?? "")
            .toLowerCase()
            .includes(needle.toLowerCase()),
        ),
      };
    }
    case "money":
    case "number": {
      const bound = (pick as bigint).toString();
      return {
        filter: { column: col.id, op: "range", min: bound, max: bound },
        expected: keys((r) => value(r) === pick),
      };
    }
    case "date":
      return {
        filter: { column: col.id, op: "range", min: String(pick), max: String(pick) },
        expected: keys((r) => value(r) === pick),
      };
    case "enum":
      return {
        filter: { column: col.id, op: "in", values: [String(pick)] },
        expected: keys((r) => value(r) === pick),
      };
    case "boolean":
      return {
        filter: { column: col.id, op: "is", value: pick === true },
        expected: keys((r) => value(r) === pick),
      };
  }
}

const CORE = readCore();
const LEDGER = getView("ledger") as ViewDef;

describe("TC-XC-001 column registry: every column of every view sorts and filters", () => {
  it("TC-XC-001 row a: every view is in the registry and every column has a type with a filter and a sort", () => {
    expect(VIEWS.map((v) => v.id)).toEqual(expect.arrayContaining(["ledger", "history"]));
    for (const view of VIEWS) {
      expect(() => validateView(view)).not.toThrow();
      for (const col of view.columns) {
        expect(["text", "number", "money", "date", "enum", "boolean"]).toContain(col.type);
      }
    }
    // The ledger oracles (DS-CORE) cover the ledger view only; the history view is checked in import-undo.test.ts.
    expect([...LEDGER.controls].sort()).toEqual(["actions", "select"]);
    for (const col of LEDGER.columns) expect(ORACLES[col.id], `oracle for ${col.id}`).toBeDefined();
  });

  // Generated: one test per (view, column) from the registry. An enum is filtered and sorted by its stored id
  // and label; the oracle works on labels and the fixture, so the id mapping goes through /values.
  for (const view of [LEDGER]) {
    for (const col of view.columns) {
      it(`TC-XC-001 rows b d ${view.id}.${col.id}: sorts both ways and filters like the oracle`, async () => {
        for (const direction of ["asc", "desc"] as const) {
          const result = await rowsOf({ sort: [{ column: col.id, direction }] });
          expect(keysOf(result), `${col.id} ${direction}`).toEqual(
            expectedOrder(col, direction, CORE),
          );
        }
        const sample = sampleFilter(col, CORE);
        if (sample !== undefined) {
          let filter = sample.filter;
          if (filter.op === "in") {
            // Translate the oracle's stored value into the database id through the column-values endpoint.
            const res = await t.app.inject({
              method: "GET",
              url: `/api/views/ledger/values?column=${col.id}`,
              headers: { cookie },
            });
            const values = (
              res.json() as { values: { value: string | null; label: string | null }[] }
            ).values;
            const label = ORACLES[col.id]?.label;
            const wanted = filter.values[0] ?? "";
            const target = CORE.find((r) => String(ORACLES[col.id]?.value(r, CORE)) === wanted);
            const found = values.find(
              (v) =>
                v.label ===
                (target === undefined || label === undefined ? undefined : label(target)),
            );
            expect(found, `value for ${wanted}`).toBeDefined();
            filter = { column: col.id, op: "in", values: [found?.value ?? null] };
          }
          const result = await rowsOf({ filters: [filter] });
          expect(keysOf(result).sort(), `${col.id} filter`).toEqual([...sample.expected].sort());
          expect(result.count).toBe(sample.expected.length);
        }
      });
    }
  }

  it("TC-XC-001 row b: dates sort chronologically, money numerically, Hebrew mixed with Latin by collation", async () => {
    // Money: amounts compare as numbers ("1,234.50" after "99.00"): the largest stored amount is 8000.00.
    const byAmount = await rowsOf({ sort: [{ column: "amount", direction: "desc" }] });
    expect(byAmount.rows[0]?.["amount"]).toBe("800000");
    expect(byAmount.rows.at(-1)?.["amount"]).toBe("2000");
    // Hebrew and Latin descriptions (DS-BIDI lines) sort case-insensitively by the root collation.
    const lines = readFileSync(
      new URL("../../../docs/qa/fixtures/bidi-descriptions.txt", import.meta.url),
      "utf8",
    )
      .split("\n")
      .filter((line) => line.trim() !== "");
    const scratch = await createThrowawayDb();
    await scratch.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
    try {
      const [batch] = await scratch.sql<
        { id: string }[]
      >`INSERT INTO import_batch (kind) VALUES ('migration') RETURNING id`;
      const [account] = await scratch.sql<
        { id: string }[]
      >`INSERT INTO account (key, provider_code, display_name) VALUES ('bidi', 'cal', 'Bidi') RETURNING id`;
      const [cat] = await scratch.sql<
        { id: string }[]
      >`SELECT id FROM category WHERE reserved_key = 'unclassified'`;
      let n = 0;
      for (const line of lines) {
        n += 1;
        await scratch.sql`INSERT INTO transaction (id, content_key, import_batch_id, account_id, original_date, direction,
          amount_minor, type, description, description_norm, category_id, classification_source)
          VALUES (${`bidi:${n}`}, ${String(n)}, ${batch?.id ?? ""}, ${account?.id ?? ""}, '2026-01-01', 'debit', 100,
          'expense', ${line}, ${line.toLowerCase()}, ${cat?.id ?? ""}, 'default')`;
      }
      const view = getView("ledger") as ViewDef;
      const sorted = await queryRows(scratch.sql, view, {
        filters: [],
        sort: [{ column: "description", direction: "asc" }],
        offset: 0,
        limit: 100,
      });
      const expected = [...lines].sort((a, b) =>
        collator.compare(a.toLowerCase(), b.toLowerCase()),
      );
      expect(sorted.rows.map((r) => r["description"])).toEqual(expected);
    } finally {
      await scratch.drop();
    }
  });

  it("TC-XC-001 row c: equal values keep the date-then-id order; pages neither repeat nor skip rows", async () => {
    const byAmount = await rowsOf({ sort: [{ column: "amount", direction: "desc" }] });
    // The four 8,000.00 rows of DS-CORE come first, in date order.
    expect(keysOf(byAmount).slice(0, 4)).toEqual(["C01", "C11", "C22", "C31"]);
    const seen: string[] = [];
    for (let offset = 0; offset < 33; offset += 7) {
      const page = await rowsOf({
        sort: [{ column: "amount", direction: "desc" }],
        offset,
        limit: 7,
      });
      expect(page.count).toBe(33);
      seen.push(...keysOf(page));
    }
    expect(seen).toEqual(keysOf(byAmount));
    expect(new Set(seen).size).toBe(33);
  });

  it("TC-XC-001 row d: text is case-insensitive and trimmed, ranges are inclusive, lists show every present value", async () => {
    expect(
      keysOf(await rowsOf({ filters: [{ column: "description", op: "contains", value: "ALPHA" }] }))
        .length,
    ).toBe(CORE.filter((r) => r.description.toLowerCase().includes("alpha")).length);
    expect(
      (await rowsOf({ filters: [{ column: "description", op: "contains", value: "  alpha " }] }))
        .count,
    ).toBe(CORE.filter((r) => r.description.toLowerCase().includes("alpha")).length);
    expect(
      (
        await rowsOf({
          filters: [{ column: "description", op: "contains", value: "no such text" }],
        })
      ).rows,
    ).toEqual([]);
    // Amount range 120.00..120.00 returns C09 (the only 120.00 amount).
    const exact = await rowsOf({
      filters: [{ column: "amount", op: "range", min: "12000", max: "12000" }],
    });
    expect(keysOf(exact)).toEqual(["C09"]);
    // Date range 2026-04-01..2026-04-30 inclusive.
    const april = await rowsOf({
      filters: [{ column: "date", op: "range", min: "2026-04-01", max: "2026-04-30" }],
    });
    expect(keysOf(april)).toEqual(["C31", "C32", "C33"]);
    // Empty values: effective date empty = 32 of 33 rows; notes empty = 29 rows.
    expect(
      (await rowsOf({ filters: [{ column: "effective_date", op: "is_empty", value: true }] }))
        .count,
    ).toBe(32);
    expect(
      (await rowsOf({ filters: [{ column: "notes", op: "is_empty", value: true }] })).count,
    ).toBe(29);
    // Boolean yes / no / any.
    expect((await rowsOf({ filters: [{ column: "flag", op: "is", value: true }] })).count).toBe(
      CORE.filter((r) => r.flag).length,
    );
    // The list of provider values has every present provider with its row count.
    const res = await t.app.inject({
      method: "GET",
      url: "/api/views/ledger/values?column=provider",
      headers: { cookie },
    });
    const counts = Object.fromEntries(
      (res.json() as { values: { value: string; count: number }[] }).values.map((v) => [
        v.value,
        v.count,
      ]),
    );
    expect(counts).toEqual({
      cal: CORE.filter((r) => r.provider === "Cal").length,
      discount: CORE.filter((r) => r.provider === "Discount").length,
      poalim_agudat: CORE.filter((r) => r.provider === "Poalei").length,
    });
  });

  it("TC-XC-001 row e: the signed-effect column is computed, filterable and differs from the stored amount", async () => {
    const negative = await rowsOf({
      filters: [{ column: "signed_effect", op: "range", max: "-1" }],
      sort: [{ column: "signed_effect", direction: "asc" }],
    });
    expect(keysOf(negative)).toEqual(["C15", "C20"]);
    expect(negative.rows.map((r) => r["signed_effect"])).toEqual(["-3500", "-2000"]);
    expect(negative.rows.map((r) => r["amount"])).toEqual(["3500", "2000"]);
  });

  it("TC-XC-001 row g: a column added through the standard registration sorts and filters with no per-view code", async () => {
    const ledger = getView("ledger") as ViewDef;
    const extended: ViewDef = {
      ...ledger,
      columns: [
        ...ledger.columns,
        {
          id: "double_amount",
          labelKey: "col.test.double",
          type: "money",
          expr: "t.amount_minor * 2",
          computed: true,
          defaultVisible: false,
        },
      ],
    };
    expect(() => validateView(extended)).not.toThrow();
    const rows = await readOwner(db.app, MAIN_USER_ID, (sql) =>
      queryRows(sql, extended, {
        filters: [{ column: "double_amount", op: "range", min: "24000", max: "24000" }],
        sort: [{ column: "double_amount", direction: "desc" }],
        offset: 0,
        limit: 10,
      }),
    );
    expect(rows.rows.map((r) => r["double_amount"])).toEqual(["24000"]);
    // A column registered without a filter type fails the build (registry validation).
    const broken = {
      ...ledger,
      columns: [
        ...ledger.columns,
        { id: "no_type", labelKey: "x", expr: "1", defaultVisible: false },
      ],
    };
    expect(() => validateView(broken as unknown as ViewDef)).toThrow(/no filter type/);
  });
});

describe("TC-XC-005 totals follow the visible rows, internal transfers excluded", () => {
  const yes = (column: string): Filter => ({ column, op: "is", value: true });
  const minor = (text: string): string => minorOf(text).toString();

  const vectors: {
    row: string;
    filters: Filter[];
    income: string;
    expense: string;
    keys?: string[];
  }[] = [
    {
      row: "a provider Cal",
      filters: [{ column: "provider", op: "in", values: ["cal"] }],
      income: "0.00",
      expense: "3943.15",
    },
    {
      row: "b Cal and flag yes",
      filters: [{ column: "provider", op: "in", values: ["cal"] }, yes("flag")],
      income: "0.00",
      expense: "500.00",
    },
    {
      row: "c text market",
      filters: [{ column: "description", op: "contains", value: "market" }],
      income: "0.00",
      expense: "2196.15",
    },
    {
      row: "d amount >= 100.00 and Cal and flag yes",
      filters: [
        { column: "amount", op: "range", min: "10000" },
        { column: "provider", op: "in", values: ["cal"] },
        yes("flag"),
      ],
      income: "0.00",
      expense: "520.00",
      keys: ["C09", "C19"],
    },
    { row: "e clear all", filters: [], income: "44500.00", expense: "5643.15" },
    {
      row: "f January, C08 listed but not counted",
      filters: [{ column: "date", op: "range", min: "2026-01-01", max: "2026-01-31" }],
      income: "11000.00",
      expense: "2085.75",
    },
  ];

  for (const v of vectors) {
    it(`TC-XC-005 row ${v.row}: the totals equal the oracle`, async () => {
      const providerFilters = v.filters;
      const totals = await totalsOf({ filters: providerFilters });
      expect(totals.incomeMinor).toBe(minor(v.income));
      expect(totals.expenseMinor).toBe(minor(v.expense));
      if (v.keys !== undefined) {
        expect(
          keysOf(
            await rowsOf({
              filters: providerFilters,
              sort: [{ column: "date", direction: "asc" }],
            }),
          ).sort(),
        ).toEqual(v.keys);
        expect(totals.count).toBe(v.keys.length);
      }
      if (v.row === "e clear all") expect(totals.count).toBe(33);
    });
  }

  it("TC-XC-005 row g: category = internal transfer only totals 0.00, and group subtotals add up to the totals", async () => {
    const values = (
      await t.app.inject({
        method: "GET",
        url: "/api/views/ledger/values?column=category",
        headers: { cookie },
      })
    ).json() as { values: { value: string; label: string }[] };
    const transfer = values.values.find((v) => v.label === "Internal transfer > Internal transfer");
    const only = await totalsOf({
      filters: [{ column: "category", op: "in", values: [transfer?.value ?? null] }],
    });
    expect(only).toEqual({ count: 2, incomeMinor: "0", expenseMinor: "0" });
    // Group by provider: net contribution (income minus expenses) of DS-CORE section 2.4; subtotals sum to the footer.
    const groups = await call<GroupsResult>("ledger", "groups", { groupBy: "provider" });
    const net = Object.fromEntries(
      groups.groups.map((g) => [
        g.key,
        BigInt(g.incomeMinor ?? "0") - BigInt(g.expenseMinor ?? "0"),
      ]),
    );
    expect(net).toEqual({
      discount: minorOf("33800.00"),
      cal: -minorOf("3943.15"),
      poalim_agudat: minorOf("9000.00"),
    });
    const all = await totalsOf({});
    expect(groups.groups.reduce((n, g) => n + g.count, 0)).toBe(all.count);
    expect(groups.groups.reduce((n, g) => n + BigInt(g.expenseMinor ?? "0"), 0n)).toBe(
      BigInt(all.expenseMinor ?? "0"),
    );
  });
});
