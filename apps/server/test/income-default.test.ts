import { afterAll, beforeAll, expect, it } from "vitest";
import { allowEverything, type CommandDeps } from "../src/command/index.js";
import { readOwner } from "../src/db/owner.js";
import { loadLegacyHistory } from "../src/migration/history-load.js";
import { readLegacySheet } from "../src/migration/legacy-reader.js";
import { loadExistingState } from "../src/migration/rules-apply.js";
import { planRulesMigration } from "../src/migration/rules-plan.js";
import {
  DIRECTION_EXPENSE_WORD as EXPENSE,
  DIRECTION_INCOME_WORD as INCOME,
  FLAG_YES_WORD as YES,
  SHEET_INTERNAL_TRANSFER as TRANSFER,
} from "../src/migration/vocabulary.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// TC-SET-011 (docs/qa/test-cases/management-settings.md): the ma'aser flag of a user who never saw it. Each step is
// one way income gets into the ledger; the flag must always be the one the balance needs. Invented data only.
const OWNER = { sub: "sub-owner-s11", email: "owner@example.test" };
const BANK = {
  provider: "bank-style",
  kind: "bank",
  header: { marker: "Date" },
  dateFormat: "DD/MM/YYYY",
  columns: {
    date: "Date",
    description: "Description",
    reference: "Ref",
    debit: "Debit",
    credit: "Credit",
  },
};

let mock: MockOidc;
let db: ThrowawayDb;
let t: TestApp;
let deps: CommandDeps;
let user = { cookie: "", csrf: "", id: "" };
const cat: Record<string, string> = {};

type Method = "GET" | "POST" | "PATCH";
async function call(method: Method, url: string, payload?: object | string) {
  const res = await t.app.inject({
    method,
    url,
    headers: {
      cookie: user.cookie,
      "x-csrf-token": user.csrf,
      "content-type": typeof payload === "string" ? "application/octet-stream" : "application/json",
    },
    ...(payload === undefined
      ? {}
      : { payload: typeof payload === "string" ? payload : JSON.stringify(payload) }),
  });
  expect(res.statusCode, `${method} ${url} ${res.body}`).toBeLessThan(300);
  return res.body === "" ? null : (res.json() as unknown);
}
async function importBank(account: string, ...rows: string[]) {
  const csv = ["Date,Description,Ref,Debit,Credit", ...rows].join("\n");
  const { token } = (await call(
    "POST",
    `/api/import/preview?provider=discount&account=${account}&ext=csv`,
    csv,
  )) as { token: string };
  await call("POST", "/api/import/commit", { token });
}
/** Description to flag, of every stored row. */
const flags = async () =>
  Object.fromEntries(
    (
      await db.sql<{ d: string; f: boolean }[]>`
        SELECT description AS d, maaser_flag AS f FROM transaction ORDER BY description`
    ).map((row) => [row.d, row.f]),
  );
const idOf = async (description: string) =>
  (await db.sql<{ id: string }[]>`SELECT id FROM transaction WHERE description = ${description}`)[0]
    ?.id ?? "";
const move = async (description: string, categoryId: string | undefined) =>
  call("PATCH", `/api/transactions/${encodeURIComponent(await idOf(description))}/classification`, {
    categoryId,
  });
/** The base of every month together, in agorot. */
const base = async () =>
  ((await call("GET", "/api/charity")) as { months: { base: string }[] }).months.reduce(
    (sum, month) => sum + Number(month.base),
    0,
  );
const mode = (all: boolean, tracking: string) =>
  db.sql`UPDATE setting SET value = CASE key WHEN 'charity_tracking' THEN to_jsonb(${tracking}::text)
                                             ELSE to_jsonb(${all}::boolean) END
         WHERE key IN ('charity_tracking', 'income_counts_for_maaser')`;

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  const [row] = await db.sql<{ id: string }[]>`
    INSERT INTO app_user (email) VALUES (${OWNER.email}) RETURNING id`;
  const category = async (name: string, kind: string, parent: string | null) => {
    const [made] = await db.sql<{ id: string }[]>`
      INSERT INTO category (name, kind, parent_id) VALUES (${name}, ${kind}, ${parent}) RETURNING id`;
    return made?.id ?? "";
  };
  cat.gift = await category("Gift", "income", await category("Work", "income", null));
  cat.salary = await category(
    "Salary",
    "income",
    (await db.sql<{ id: string }[]>`SELECT id FROM category WHERE name = 'Work'`)[0]?.id ?? "",
  );
  cat.food = await category("Groceries", "expense", await category("Food", "expense", null));
  cat.transfer =
    (
      await db.sql<
        { id: string }[]
      >`SELECT id FROM category WHERE reserved_key = 'internal_transfer'`
    )[0]?.id ?? "";
  await db.sql`INSERT INTO account (key, provider_code, display_name) VALUES ('bank', 'discount', 'Bank')`;
  t = await makeApp(db.app, mock, {}, undefined, { importTemplates: () => BANK });
  const cookie = `__Host-session=${(await signIn(t, mock, OWNER)).sessionToken ?? ""}`;
  const info = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
  user = { cookie, csrf: (info.json() as { csrfToken: string }).csrfToken, id: row?.id ?? "" };
  deps = { sql: db.app, policy: allowEverything, now: () => new Date("2026-12-24T10:00:00Z") };
});
afterAll(async () => {
  await t?.app.close();
  await db?.drop();
  await mock?.close();
});

const ROWS = [
  "01/03/2026,Payroll One,R1,,1000.00",
  "02/03/2026,Unknown In,R2,,200.00",
  "03/03/2026,bit from a friend,R3,,30.00",
  "04/03/2026,From savings,R4,,4000.00",
  "05/03/2026,Grocer,R5,50.00,",
];
/** The rules as a screen without the flag sends them. */
async function addRules() {
  for (const [list, keyword, target] of [
    ["income", "payroll", cat.salary],
    ["income", "savings", cat.transfer],
    ["expense", "grocer", cat.food],
  ])
    await call("POST", "/api/rules", { list, keyword, targetCategoryId: target });
}

it(
  "TC-SET-011 FR-SET-07#4 all income of a user who does not track counts, however it came in, once tracking is on",
  { timeout: 60_000 },
  async () => {
    await mode(true, "off");
    await addRules();
    const rules = await db.sql<{ k: string; f: boolean }[]>`
      SELECT keyword AS k, maaser_flag AS f FROM rule WHERE NOT is_system ORDER BY keyword`;
    expect(rules.map((r) => [r.k, r.f])).toEqual([
      ["grocer", false],
      ["payroll", true],
      ["savings", false],
    ]);

    // The rules of a legacy sheet without marks do the same; one mark anywhere, and the marks decide.
    const plan = async (marked: boolean) =>
      planRulesMigration({
        expenseRules: [
          { position: 1, line: 1, keyword: "shop", category: "Groceries", maaserFlag: marked },
        ],
        incomeRules: [
          { position: 1, line: 1, keyword: "wage", category: "Salary", maaserFlag: false },
          { position: 2, line: 2, keyword: "own account", category: TRANSFER, maaserFlag: false },
        ],
        mapping: [],
        existing: await readOwner(db.app, user.id, loadExistingState),
      }).rules.map((r) => [r.keyword, r.maaserFlag]);
    expect(await plan(false)).toEqual([
      ["shop", false],
      ["wage", true],
      ["own account", false],
    ]);
    expect((await plan(true)).map(([, flag]) => flag)).toEqual([true, false, false]);

    // Import: by a rule, by no rule and by the payment-app rule, but not a transfer or an expense.
    await importBank("bank", ...ROWS);
    const imported = {
      "Payroll One": true,
      "Unknown In": true,
      "bit from a friend": true,
      "From savings": false,
      Grocer: false,
    };
    expect(await flags()).toEqual(imported);

    // A rule that moves from the transfer to an income category counts from then on.
    const [savings] = await db.sql<{ id: string }[]>`SELECT id FROM rule WHERE keyword = 'savings'`;
    const retarget = async (targetCategoryId: string | undefined) =>
      (
        (await call("PATCH", `/api/rules/${savings?.id ?? ""}`, { targetCategoryId })) as {
          maaserFlag: boolean;
        }
      ).maaserFlag;
    expect(await retarget(cat.gift)).toBe(true);
    await call("PATCH", `/api/rules/${savings?.id ?? ""}`, { maaserFlag: false });
    expect(await retarget(cat.transfer)).toBe(false);

    // By hand, one row, several rows and a value restored from the history: the flag follows income.
    await move("Unknown In", cat.gift);
    expect((await flags())["Unknown In"]).toBe(true);
    await move("Unknown In", cat.food);
    expect((await flags())["Unknown In"]).toBe(false);
    const [entry] = await db.sql<{ id: string; changes: { field: string }[] }[]>`
      SELECT id::text, changes FROM audit_entry WHERE action = 'transaction.classify' ORDER BY id DESC LIMIT 1`;
    expect(entry?.changes.map((c) => c.field)).toContain("maaser_flag");
    const id = await idOf("Unknown In");
    await call("POST", `/api/transactions/${encodeURIComponent(id)}/restore`, {
      entryId: entry?.id,
      field: "category",
    });
    expect((await flags())["Unknown In"]).toBe(true);
    const several = [id, await idOf("From savings")];
    await call("POST", "/api/transactions/classification", {
      ids: several,
      categoryId: cat.transfer,
      confirm: true,
    });
    expect(await flags()).toMatchObject({ "Unknown In": false, "From savings": false });
    await call("POST", "/api/transactions/classification", {
      ids: several,
      categoryId: cat.gift,
      confirm: true,
    });
    expect(await flags()).toMatchObject({ "Unknown In": true, "From savings": true });

    // The legacy sheet: without any mark all its income counts; with a mark, its marks decide.
    const load = async (name: string, ...rows: string[]) => {
      const header = "id,date,amount,description,source,category,direction,flag,notes";
      const read = await readLegacySheet(Buffer.from([header, ...rows].join("\n")), "csv");
      const accounts = { [name]: { create: { provider: "discount", displayName: name } } };
      const loaded = await loadLegacyHistory(deps, { userId: user.id }, { read, accounts });
      expect(loaded.added).toBe(rows.length);
      // The comparison with the sheet agrees with what was stored.
      expect(loaded.report.reconciliation).toMatchObject({ differingFromStored: 0 });
    };
    await load(
      "Old bank",
      `,20/01/2026,500.00,Old salary,Old bank,Salary,${INCOME},,`,
      `,21/01/2026,60.00,Old transfer,Old bank,${TRANSFER},${INCOME},,`,
      `,22/01/2026,70.00,Old food,Old bank,Groceries,${EXPENSE},,`,
    );
    await load(
      "Marked bank",
      `,20/02/2026,7.00,Marked salary,Marked bank,Salary,${INCOME},${YES},`,
      `,21/02/2026,9.00,Unmarked salary,Marked bank,Salary,${INCOME},,`,
    );
    expect(await flags()).toMatchObject({
      "Old salary": true,
      "Old transfer": false,
      "Old food": false,
      "Marked salary": true,
      "Unmarked salary": false,
    });

    // Switched on: 1000 + 200 + 30 + 4000 (now a gift) + 500 + 7, from January on.
    await call("PATCH", "/api/settings", { charityTracking: "on" });
    expect(await base()).toBe(573_700);
    // From now on the user's own mark decides, also over off and on again; new income still counts.
    await call("PATCH", `/api/transactions/${encodeURIComponent(id)}/classification`, {
      maaserFlag: false,
    });
    await call("PATCH", "/api/settings", { charityTracking: "off" });
    await importBank("bank", "01/04/2026,Payroll Two,R6,,10.00");
    await call("PATCH", "/api/settings", { charityTracking: "on" });
    expect(await flags()).toMatchObject({ "Unknown In": false, "Payroll Two": true });
    expect(await base()).toBe(573_700 - 20_000 + 1_000);
  },
);

it("TC-SET-011 FR-SET-07#4 for the user of before only their own marks count, with tracking on or off", async () => {
  await db.sql`INSERT INTO account (key, provider_code, display_name) VALUES ('second', 'discount', 'Second')`;
  await mode(false, "on");
  await call("POST", "/api/rules", {
    list: "income",
    keyword: "wages",
    targetCategoryId: cat.salary,
  });
  for (const tracking of ["on", "off"]) {
    await mode(false, tracking);
    const day = tracking === "on" ? "07" : "08";
    await importBank(
      "second",
      `${day}/05/2026,Wages ${tracking},S${day},,1.00`,
      `${day}/05/2026,New ${tracking},T${day},,2.00`,
    );
    await move(`New ${tracking}`, cat.gift);
    expect(await flags()).toMatchObject({
      [`Wages ${tracking}`]: false,
      [`New ${tracking}`]: false,
    });
  }
});
