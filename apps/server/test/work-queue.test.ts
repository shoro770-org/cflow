import type {
  BulkClassifyResult,
  DashboardSummary,
  RowsResult,
  RuleMatchCount,
  TotalsResult,
} from "@cflow/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";
import { loadCore } from "./support/ds-core.js";

// The unclassified work queue (M3-05, FR-RUL-06/07, D-039) over HTTP on DS-CORE plus extra unclassified rows.
// Expected values come from the case tables (docs/qa/test-cases/rules.md TC-RUL-018, TC-DASH-018) and the
// fixture amounts, never from the code under test.
const OWNER = { sub: "sub-owner-305", email: "owner@example.test" };

let mock: MockOidc;
let db: ThrowawayDb;
let t: TestApp;
let ids: Map<string, string>;
let session = { cookie: "", csrf: "" };
/** The category of the DS-CORE unclassified rows (C28, C29). */
let unclassified = "";

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
  ids = await loadCore(db.sql);
  unclassified =
    (
      await db.sql<{ category_id: string }[]>`
      SELECT category_id FROM transaction WHERE id = ${ids.get("C28") ?? ""}`
    )[0]?.category_id ?? "";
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

const call = (method: "GET" | "PATCH" | "POST", url: string, payload?: object) =>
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
const idOf = (key: string): string => ids.get(key) ?? "";
const keyOf = (id: unknown): string =>
  [...ids.entries()].find(([, value]) => value === id)?.[0] ?? String(id);
const categoryId = async (name: string): Promise<string> =>
  (
    await db.sql<
      { id: string }[]
    >`SELECT id FROM category WHERE name = ${name} AND status = 'active'`
  )[0]?.id ?? "";
const rowOf = async (key: string) =>
  (
    await db.sql<{ category_id: string; maaser_flag: boolean; classification_source: string }[]>`
      SELECT category_id, maaser_flag, classification_source FROM transaction WHERE id = ${idOf(key)}`
  )[0];
const spec = (value: object) => encodeURIComponent(JSON.stringify(value));
const queue = async (): Promise<string[]> => {
  const res = await call(
    "GET",
    `/api/views/ledger/rows?spec=${spec({
      filters: [{ column: "category", op: "in", values: [unclassified] }],
      sort: [{ column: "date", direction: "desc" }],
    })}`,
  );
  return (res.json() as RowsResult).rows.map((r) => keyOf(r["id"]));
};
const indicator = async (from: string, to: string) =>
  (
    (
      await call(
        "GET",
        `/api/dashboard/summary?spec=${spec({ filters: [{ column: "date", op: "range", min: from, max: to }] })}`,
      )
    ).json() as DashboardSummary
  ).unclassified;
const expenseOf = async (category: string): Promise<bigint> =>
  BigInt(
    (
      (
        await call(
          "GET",
          `/api/views/ledger/totals?spec=${spec({ filters: [{ column: "category", op: "in", values: [category] }] })}`,
        )
      ).json() as TotalsResult
    ).expenseMinor ?? "0",
  );
const bulk = (body: object) => call("POST", "/api/transactions/classification", body);
const matches = async (query: string): Promise<RuleMatchCount> =>
  (await call("GET", `/api/rules/match-count?${query}`)).json() as RuleMatchCount;
const auditOf = (key: string) =>
  db.sql<{ reason: string | null; operation_id: string | null }[]>`
    SELECT reason, operation_id::text FROM audit_entry
    WHERE entity_type = 'transaction' AND entity_id = ${idOf(key)} AND action = 'transaction.classify'
    ORDER BY id`;

describe("work queue", () => {
  it("TC-RUL-018 FR-RUL-06 D-039 the queue lists unclassified rows; single and bulk assignment empty it without a reason", async () => {
    // The queue: C29 (03-19) then C28 (03-18), most recent first; C33 (manual, Groceries) is not listed.
    expect(await queue()).toEqual(["C29", "C28"]);
    // An unclassified row cannot be approved.
    const approve = await call("POST", "/api/approval/approve", {
      scope: { kind: "single", id: idOf("C28") },
    });
    expect(approve.statusCode).toBe(409);

    // Single assignment: C28 -> Groceries flag 0, no reason; it leaves the queue at once and the count equals
    // the indicator (2026-03: 1 / 150.00).
    const groceries = await categoryId("Groceries");
    const single = await call("PATCH", `/api/transactions/${idOf("C28")}/classification`, {
      categoryId: groceries,
      maaserFlag: false,
    });
    expect(single.statusCode).toBe(200);
    expect(await queue()).toEqual(["C29"]);
    expect(await indicator("2026-03-01", "2026-03-31")).toEqual({ count: 1, totalMinor: "15000" });
    expect(await rowOf("C28")).toMatchObject({
      category_id: groceries,
      maaser_flag: false,
      classification_source: "manual",
    });
    expect((await auditOf("C28")).map((e) => e.reason)).toEqual([null]);

    // Extra unclassified rows: C03 (Beta Fuel 250.00) and C24 (Parking Iota 40.00).
    await db.sql`UPDATE transaction SET category_id = ${unclassified}
                 WHERE id IN ${db.sql([idOf("C03"), idOf("C24")])}`;
    expect(await queue()).toEqual(["C29", "C24", "C03"]);

    // A bulk assignment needs the confirmation; refused, nothing changes.
    const unconfirmed = await bulk({
      ids: [idOf("C29"), idOf("C24"), idOf("C03")],
      categoryId: groceries,
      maaserFlag: false,
    });
    expect(unconfirmed.statusCode).toBe(409);
    expect(await queue()).toEqual(["C29", "C24", "C03"]);

    // Bulk: the three rows -> Groceries flag 0 (a reason is sent and must not be kept: all were unclassified).
    const before = await expenseOf(groceries);
    const done = await bulk({
      ids: [idOf("C29"), idOf("C24"), idOf("C03")],
      categoryId: groceries,
      maaserFlag: false,
      reason: "not kept",
      confirm: true,
    });
    expect(done.statusCode).toBe(200);
    const result = done.json() as BulkClassifyResult;
    expect(result).toMatchObject({ changed: 3, unchanged: 0, skippedApproved: 0 });
    expect(await queue()).toEqual([]);
    expect(await indicator("2026-01-01", "2026-04-30")).toEqual({ count: 0, totalMinor: "0" });
    for (const key of ["C29", "C24", "C03"])
      expect(await rowOf(key), key).toMatchObject({
        category_id: groceries,
        classification_source: "manual",
      });
    // Totals move by exactly the three amounts: 150.00 + 40.00 + 250.00.
    expect((await expenseOf(groceries)) - before).toBe(44000n);
    // One entry per row plus one summary entry, all with one operation id; no reason kept.
    const entries = await db.sql<{ entity_type: string; reason: string | null }[]>`
      SELECT entity_type, reason FROM audit_entry WHERE operation_id = ${result.operationId}`;
    expect(entries.map((e) => e.entity_type).sort()).toEqual([
      "classification",
      "transaction",
      "transaction",
      "transaction",
    ]);
    expect(entries.every((e) => e.reason === null)).toBe(true);
  });

  it("M3-05 bulk assignment skips approved rows, keeps a reason only for automatic rows, and refuses a mismatch whole", async () => {
    const eating = await categoryId("Eating out");
    await db.sql`UPDATE transaction SET approval_state = 'approved', approved_at = now()
                 WHERE id = ${idOf("C02")}`;
    const res = await bulk({
      ids: [idOf("C02"), idOf("C04"), idOf("C13")],
      categoryId: eating,
      reason: "recheck",
      confirm: true,
    });
    expect(res.statusCode).toBe(200);
    const result = res.json() as BulkClassifyResult;
    // C02 approved: skipped and listed; C13 is already Eating out: unchanged; C04 (Pharmacy, rule) changes.
    expect(result).toMatchObject({
      changed: 1,
      unchanged: 1,
      skippedApproved: 1,
      changedIds: [idOf("C04")],
      skippedApprovedIds: [idOf("C02")],
    });
    expect((await rowOf("C02"))?.category_id).toBe(await categoryId("Groceries"));
    expect(await auditOf("C04")).toEqual([{ reason: "recheck", operation_id: result.operationId }]);

    // An income category on a debit refuses the whole assignment: C10 (credit) does not change either.
    const salary = await categoryId("Salary");
    const c10 = await rowOf("C10");
    const refused = await bulk({
      ids: [idOf("C10"), idOf("C09")],
      categoryId: salary,
      confirm: true,
    });
    expect(refused.statusCode).toBe(409);
    expect(await rowOf("C10")).toEqual(c10);
    // Unknown rows and categories are refused.
    expect((await bulk({ ids: ["no-such-row"], categoryId: eating })).statusCode).toBe(404);
    expect((await bulk({ ids: [idOf("C04")], categoryId: "not-a-category" })).statusCode).toBe(404);
    expect((await bulk({ ids: [], categoryId: eating })).statusCode).toBe(400);
  });

  it("M3-05 FR-RUL-07 the match count of a candidate keyword follows the engine's matching", async () => {
    // After the first case the rows are classified; "bit" occurs in C29 and C33 only.
    expect(await matches("list=expense&keyword=bit")).toEqual({ queue: 0, other: 2 });
    expect(
      await matches(`list=expense&keyword=BIT&exceptId=${encodeURIComponent(idOf("C29"))}`),
    ).toEqual({ queue: 0, other: 1 });
    // The income list is searched by credits only (FR-RUL-01): no credit says "bit".
    expect(await matches("list=income&keyword=bit")).toEqual({ queue: 0, other: 0 });
    expect(await matches("list=income&keyword=rent")).toEqual({ queue: 0, other: 3 });
    // Whole word: "kiosk" matches "Mystery Kiosk Kappa"; "kios" only as a substring.
    expect(await matches("list=expense&keyword=kios&wholeWord=true")).toEqual({
      queue: 0,
      other: 0,
    });
    expect(await matches("list=expense&keyword=kios")).toEqual({ queue: 0, other: 1 });
    // A row back in the queue counts as queue.
    await db.sql`UPDATE transaction SET category_id = ${unclassified} WHERE id = ${idOf("C28")}`;
    expect(await matches("list=expense&keyword=kiosk&wholeWord=true")).toEqual({
      queue: 1,
      other: 0,
    });
    expect((await call("GET", "/api/rules/match-count?list=other&keyword=x")).statusCode).toBe(400);
  });
});
