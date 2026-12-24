import type { RuleMatchCount, RuleOrderResponse, RuleView } from "@cflow/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadCore } from "./support/ds-core.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// The rule-order preview (M3-08, UXD-06, R-003) over HTTP on DS-CORE with a few invented rules. Expected values
// come from docs/qa/fixtures/ds-core-ledger.csv (which descriptions occur how often, debit or credit) and the
// matching rules of FR-RUL-01/02, never from the code under test. The routes come from apps/server/src/http/app.ts.
const OWNER = { sub: "sub-owner-308", email: "owner@example.test" };

let mock: MockOidc;
let db: ThrowawayDb;
let t: TestApp;
let session = { cookie: "", csrf: "" };

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
  await loadCore(db.sql);
  t = await makeApp(db.app, mock);
  const cookie = `__Host-session=${(await signIn(t, mock, OWNER)).sessionToken ?? ""}`;
  const res = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
  session = { cookie, csrf: (res.json() as { csrfToken: string }).csrfToken };
});
afterAll(async () => {
  await t?.app.close();
  await db?.drop();
  await mock?.close();
});

const call = (method: "GET" | "POST", url: string, payload?: object) =>
  t.app.inject({
    method,
    url,
    headers: {
      cookie: session.cookie,
      "x-csrf-token": session.csrf,
      origin: "http://app.example.test",
    },
    ...(payload === undefined ? {} : { payload }),
  });
const categoryId = async (name: string): Promise<string> =>
  (
    await db.sql<
      { id: string }[]
    >`SELECT id FROM category WHERE name = ${name} AND parent_id IS NOT NULL AND status = 'active'`
  )[0]?.id ?? "";
const addRule = async (list: string, keyword: string, category: string): Promise<RuleView> => {
  const res = await call("POST", "/api/rules", {
    list,
    keyword,
    targetCategoryId: await categoryId(category),
  });
  expect(res.statusCode, keyword).toBe(200);
  return res.json() as RuleView;
};
const matches = async (query: string): Promise<RuleMatchCount> => {
  const res = await call("GET", `/api/rules/match-count?${query}`);
  expect(res.statusCode, query).toBe(200);
  return res.json() as RuleMatchCount;
};
const earlier = async (query: string) =>
  ((await matches(query)).earlier ?? []).map((e) => [e.list, e.position, e.keyword, e.rows]);

describe("rule-order preview", () => {
  it("M3-08 UXD-06 R-003 the rules list shows shadowed rules and counts; a candidate names the earlier rules that catch its rows", async () => {
    // Expense: bit (1) and paybox (2) are seeded; income: payroll (1), rent received (2).
    await addRule("expense", "market", "Groceries"); // 3
    await addRule("expense", "alpha market", "Groceries"); // 4, shadowed by market (3)
    const kiosk = await addRule("expense", "kiosk", "Eating out"); // 5
    await addRule("expense", "no such shop", "Eating out"); // 6
    await addRule("income", "payroll", "Salary"); // 1
    await addRule("income", "rent received", "Rent income"); // 2

    // Re-apply over the Unclassified rows: C28 "Mystery Kiosk Kappa" is classified by kiosk; C29 stays (bit first).
    const scope = { kind: "unclassified" };
    const preview = await call("POST", "/api/rules/reapply/preview", { scope });
    const expectedCount = (preview.json() as { willChange: number }).willChange;
    expect(expectedCount).toBe(1);
    expect(
      (await call("POST", "/api/rules/reapply", { scope, confirm: true, expectedCount }))
        .statusCode,
    ).toBe(200);

    // The list: shadowed-by, affects (rows the rule classified), matching (rows the keyword matches).
    const res = await call("GET", "/api/rules/order");
    expect(res.statusCode).toBe(200);
    const listed = await call("GET", "/api/rules");
    const keywordOf = new Map(
      (listed.json() as { rules: RuleView[] }).rules.map((r) => [r.id, `${r.list} ${r.keyword}`]),
    );
    expect(
      (res.json() as RuleOrderResponse).rules.map((r) => [
        keywordOf.get(r.ruleId),
        r.shadowedBy?.position ?? null,
        r.affects,
        r.matching,
      ]),
    ).toEqual([
      // Payroll: C01, C11, C22, C27, C31 (credits); rent received: C10, C17, C26.
      ["income payroll", null, 0, 5],
      ["income rent received", null, 0, 3],
      // bit: C29, C33 (whole word); Alpha Market: C02, C07, C12, C23, C32.
      ["expense bit", null, 0, 2],
      ["expense paybox", null, 0, 0],
      ["expense market", null, 0, 5],
      ["expense alpha market", 3, 0, 5],
      ["expense kiosk", null, 1, 1],
      ["expense no such shop", null, 0, 0],
    ]);
    const expenseOnly = (
      (await call("GET", "/api/rules/order?list=expense")).json() as RuleOrderResponse
    ).rules;
    expect(expenseOnly.map((r) => r.ruleId)[4]).toBe(kiosk.id);
    expect(expenseOnly).toHaveLength(6);

    // A candidate: the earlier rules that would win first for some of its rows, in search order.
    // "alpha" matches the five payroll credits and the five Alpha Market debits; a credit meets the income list
    // first, so payroll takes those five even for an expense candidate.
    expect(await earlier("list=expense&keyword=alpha&position=7")).toEqual([
      ["income", 1, "payroll", 5],
      ["expense", 3, "market", 5],
    ]);
    // At position 3 no expense rule but the payment-app rules is ahead; neither matches "Alpha".
    expect(await earlier("list=expense&keyword=alpha&position=3")).toEqual([
      ["income", 1, "payroll", 5],
    ]);
    // Editing market at its own position: it is not ahead of itself; "lambda" (C29) is caught by bit (1).
    expect(await earlier("list=expense&keyword=MARKET&position=3")).toEqual([]);
    expect(await earlier("list=expense&keyword=lambda&position=3")).toEqual([
      ["expense", 1, "bit", 1],
    ]);
    // The income list: only income rules are ahead, by position.
    expect(await earlier("list=income&keyword=payroll&position=1")).toEqual([]);
    expect(await earlier("list=income&keyword=alpha&position=2")).toEqual([
      ["income", 1, "payroll", 5],
    ]);
    // Without a position the answer is the count alone, as before; a bad position is refused.
    expect(await matches("list=expense&keyword=alpha")).toEqual({ queue: 0, other: 10 });
    for (const position of ["0", "-1", "1.5", "x"]) {
      expect(
        (await call("GET", `/api/rules/match-count?list=expense&keyword=a&position=${position}`))
          .statusCode,
      ).toBe(400);
    }
    expect((await call("GET", "/api/rules/order?list=other")).statusCode).toBe(400);
  });
});
