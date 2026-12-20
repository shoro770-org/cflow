import type { CharityResponse } from "@cflow/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";
import { loadCore } from "./support/ds-core.js";

// Transaction edit (M3-04, FR-RUL-08/11, NFR-AUD-01) over HTTP on DS-CORE. Expected values come from the case
// tables (docs/qa/test-cases/rules.md, audit-security-nfr.md), never from the code under test.
const OWNER = { sub: "sub-owner-304", email: "owner@example.test" };
const SPOUSE = { sub: "sub-spouse-304", email: "spouse@example.test" };

let mock: MockOidc;
let db: ThrowawayDb;
let t: TestApp;
let ids: Map<string, string>;
const who: Record<string, { cookie: string; csrf: string }> = {};

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email}), (${SPOUSE.email})`;
  ids = await loadCore(db.sql);
  t = await makeApp(db.sql, mock);
  for (const [name, identity] of [
    ["owner", OWNER],
    ["spouse", SPOUSE],
  ] as const) {
    const cookie = `__Host-session=${(await signIn(t, mock, identity)).sessionToken ?? ""}`;
    const session = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
    who[name] = { cookie, csrf: (session.json() as { csrfToken: string }).csrfToken };
  }
});
afterAll(async () => {
  await t?.app.close();
  await db?.drop();
  await mock?.close();
});

const call = (as: "owner" | "spouse", method: "GET" | "PATCH", url: string, payload?: object) =>
  t.app.inject({
    method,
    url,
    headers: {
      cookie: who[as]?.cookie ?? "",
      "x-csrf-token": who[as]?.csrf ?? "",
      origin: "http://app.example.test",
    },
    ...(payload === undefined ? {} : { payload }),
  });
const idOf = (key: string): string => encodeURIComponent(ids.get(key) ?? "");
const categoryId = async (sub: string): Promise<string> =>
  (
    await db.sql<
      { id: string }[]
    >`SELECT id FROM category WHERE name = ${sub} AND status = 'active'`
  )[0]?.id ?? "";
const rowOf = async (key: string) =>
  (
    await db.sql<
      {
        category_id: string;
        maaser_flag: boolean;
        classification_source: string;
        approval_state: string;
        notes: string | null;
      }[]
    >`SELECT category_id, maaser_flag, classification_source, approval_state, notes
      FROM transaction WHERE id = ${ids.get(key) ?? ""}`
  )[0];
const classify = (as: "owner" | "spouse", key: string, body: object) =>
  call(as, "PATCH", `/api/transactions/${idOf(key)}/classification`, body);

describe("transaction edit", () => {
  it("TC-RUL-015 rows d, e: an override of any row, or of only the flag, makes it manual and moves the figures", async () => {
    // Row d: a rule-classified row, a migrated row and an approved row each accept the override.
    const eating = await categoryId("Eating out");
    const pharmacy = await categoryId("Pharmacy");
    await db.sql`UPDATE transaction SET classification_source = 'migrated' WHERE id = ${ids.get("C05") ?? ""}`;
    await db.sql`UPDATE transaction SET approval_state = 'approved', approved_at = now()
                 WHERE id = ${ids.get("C06") ?? ""}`;
    const before = [await rowOf("C02"), await rowOf("C05"), await rowOf("C06")];
    expect(before.map((r) => r?.classification_source)).toEqual(["rule", "migrated", "rule"]);
    for (const key of ["C02", "C05", "C06"]) {
      const response = await classify("owner", key, { categoryId: eating });
      expect(response.statusCode, key).toBe(200);
      const after = await rowOf(key);
      expect(after).toMatchObject({ category_id: eating, classification_source: "manual" });
    }
    // The approved row stays approved (FR-APR-06).
    expect((await rowOf("C06"))?.approval_state).toBe("approved");
    // An approved row cannot be edited into "unclassified": refused, nothing changes.
    const unclassified = await categoryId("Unclassified");
    const refused = await classify("owner", "C06", { categoryId: unclassified });
    expect(refused.statusCode).toBe(409);
    expect((await rowOf("C06"))?.category_id).toBe(eating);

    // Row e: only the flag of C04 (Pharmacy 85.00) changes from 0 to 1.
    const jan = async () =>
      ((await call("owner", "GET", "/api/charity")).json() as CharityResponse).months.find(
        (m) => m.month === "2026-01",
      )?.base;
    const c04 = await rowOf("C04");
    expect(c04).toMatchObject({ category_id: pharmacy, maaser_flag: false });
    const baseBefore = BigInt((await jan()) ?? "0");
    expect((await classify("owner", "C04", { maaserFlag: true })).statusCode).toBe(200);
    expect(await rowOf("C04")).toMatchObject({
      category_id: pharmacy,
      maaser_flag: true,
      classification_source: "manual",
    });
    // A flagged expense is deducted from the base: 7,195.00 in January after the edit.
    expect(baseBefore - BigInt((await jan()) ?? "0")).toBe(8500n);
    expect(await jan()).toBe("719500");
  });

  it("TC-AUD-009 classification, flag and note changes of one row show in order with who, previous, new and reason", async () => {
    const eating = await categoryId("Eating out");
    const key = "C07";
    const original = (await rowOf(key))?.category_id ?? "";
    t.clock.now = new Date("2026-03-01T08:05:00Z");
    expect(
      (await classify("owner", key, { categoryId: eating, reason: "kiosk, not groceries" }))
        .statusCode,
    ).toBe(200);
    t.clock.now = new Date("2026-03-01T08:10:00Z");
    expect((await classify("owner", key, { maaserFlag: true })).statusCode).toBe(200);
    t.clock.now = new Date("2026-03-01T08:15:00Z");
    const note = await call("spouse", "PATCH", `/api/transactions/${idOf(key)}/notes`, {
      notes: "check",
    });
    expect(note.statusCode).toBe(200);
    // A repeated value changes nothing and leaves no entry.
    await classify("owner", key, { maaserFlag: true });
    await call("spouse", "PATCH", `/api/transactions/${idOf(key)}/notes`, { notes: "check" });

    const body = (await call("owner", "GET", `/api/transactions/${idOf(key)}/history`)).json() as {
      entries: {
        action: string;
        actorName: string;
        reason: string | null;
        changes: { field: string; old: unknown; new: unknown; newLabel?: string }[];
      }[];
    };
    expect(body.entries.map((e) => [e.actorName, e.action, e.reason])).toEqual([
      [OWNER.email, "transaction.classify", "kiosk, not groceries"],
      [OWNER.email, "transaction.flag", null],
      [SPOUSE.email, "transaction.note", null],
    ]);
    const first = body.entries[0]?.changes ?? [];
    expect(first.find((c) => c.field === "category")).toMatchObject({
      old: original,
      new: eating,
    });
    expect(first.find((c) => c.field === "classification_source")).toMatchObject({
      old: "rule",
      new: "manual",
    });
    expect(body.entries[1]?.changes).toEqual([{ field: "maaser_flag", old: false, new: true }]);
    expect(body.entries[2]?.changes).toEqual([{ field: "notes", old: null, new: "check" }]);
  });
});
