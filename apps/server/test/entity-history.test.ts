import type { HistoryEntry } from "@cflow/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// The history of a rule and of a category over HTTP (FR-HIS-01, D-077). Expected values come from the case
// (docs/qa/test-cases/audit-security-nfr.md, TC-AUD-009), never from the code under test. Synthetic data only.
const OWNER = { sub: "sub-owner-hist", email: "owner@example.test" };

let mock: MockOidc;
let db: ThrowawayDb;
let t: TestApp;
let session = { cookie: "", csrf: "" };

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
  t = await makeApp(db.app, mock);
  const cookie = `__Host-session=${(await signIn(t, mock, OWNER)).sessionToken ?? ""}`;
  const info = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
  session = { cookie, csrf: (info.json() as { csrfToken: string }).csrfToken };
});
afterAll(async () => {
  await t?.app.close();
  await db?.drop();
  await mock?.close();
});

const call = (method: "GET" | "PATCH" | "POST" | "DELETE", url: string, payload?: object) =>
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
const create = async (payload: object): Promise<string> => {
  const response = await call("POST", "/api/categories", payload);
  expect(response.statusCode).toBe(201);
  return (response.json() as { id: string }).id;
};
const at = (time: string) => {
  t.clock.now = new Date(`2026-03-01T${time}:00Z`);
};
const historyOf = async (url: string): Promise<HistoryEntry[]> => {
  const response = await call("GET", url);
  expect(response.statusCode).toBe(200);
  return (response.json() as { entries: HistoryEntry[] }).entries;
};
const changeOf = (entry: HistoryEntry | undefined, field: string) =>
  entry?.changes.find((c) => c.field === field);

describe("history of rules and categories", () => {
  it("TC-AUD-009 rule part: a rule's changes show in order with who, when, previous and new value, also after it is deleted", async () => {
    at("08:00");
    const home = await create({ name: "Home", kind: "expense" });
    const gas = await create({ name: "Gas", parentId: home });
    const power = await create({ name: "Power", parentId: home });

    at("08:05");
    const added = await call("POST", "/api/rules", {
      list: "expense",
      keyword: "gas company",
      targetCategoryId: gas,
    });
    expect(added.statusCode).toBe(200);
    const ruleId = (added.json() as { id: string }).id;
    at("08:10");
    const edit = { keyword: "gas co", targetCategoryId: power };
    expect((await call("PATCH", `/api/rules/${ruleId}`, edit)).statusCode).toBe(200);
    // A repeated value changes nothing and leaves no entry.
    expect((await call("PATCH", `/api/rules/${ruleId}`, edit)).statusCode).toBe(200);
    at("08:15");
    // Cancelling the rule's target moves the rule to the replacement; the move is in the rule's history.
    const cancelled = await call("POST", `/api/categories/${power}/cancel`, {
      replacementId: gas,
      confirm: true,
    });
    expect(cancelled.statusCode).toBe(200);
    at("08:20");
    expect((await call("DELETE", `/api/rules/${ruleId}`, { confirm: true })).statusCode).toBe(200);

    const entries = await historyOf(`/api/rules/${ruleId}/history`);
    expect(entries.map((e) => [e.occurredAt, e.actorName, e.action])).toEqual([
      ["2026-03-01T08:05:00.000Z", OWNER.email, "rule.change"],
      ["2026-03-01T08:10:00.000Z", OWNER.email, "rule.change"],
      ["2026-03-01T08:15:00.000Z", OWNER.email, "category.change"],
      ["2026-03-01T08:20:00.000Z", OWNER.email, "rule.change"],
    ]);
    // A deleted user has no name and their stand-in address is not shown; the screen writes "deleted user".
    await db.sql`WITH gone AS (
        INSERT INTO app_user (email, active) VALUES ('user-x@removed.invalid', false) RETURNING id)
      INSERT INTO audit_entry (occurred_at, actor_user_id, action, entity_type, entity_id)
      SELECT '2026-03-01T08:25:00Z', id, 'rule.change', 'rule', ${ruleId} FROM gone`;
    expect((await historyOf(`/api/rules/${ruleId}/history`)).at(-1)?.actorName).toBe("");
    // Added: every value is new; the target is also shown by its name.
    expect(changeOf(entries[0], "keyword")).toEqual({
      field: "keyword",
      old: null,
      new: "gas company",
    });
    expect(changeOf(entries[0], "target_category_id")).toEqual({
      field: "target_category_id",
      old: null,
      new: gas,
      newLabel: "Home > Gas",
    });
    // Edited: only the changed fields, previous and new.
    expect(entries[1]?.changes).toEqual([
      { field: "keyword", old: "gas company", new: "gas co" },
      {
        field: "target_category_id",
        old: gas,
        new: power,
        oldLabel: "Home > Gas",
        newLabel: "Home > Power",
      },
    ]);
    // Moved by the cancel: a cancelled category is still shown by its name.
    expect(entries[2]?.changes).toEqual([
      {
        field: "target_category_id",
        old: power,
        new: gas,
        oldLabel: "Home > Power",
        newLabel: "Home > Gas",
      },
    ]);
    // Deleted: the last values are previous, nothing is new.
    expect(changeOf(entries[3], "keyword")).toEqual({ field: "keyword", old: "gas co", new: null });
    expect(entries.every((e) => e.reason === null)).toBe(true);

    // An unknown rule has an empty history.
    expect(await historyOf("/api/rules/00000000-0000-0000-0000-000000000000/history")).toEqual([]);
  });

  it("TC-AUD-009 category part: a category's changes show in order with who, previous, new value and reason", async () => {
    at("09:00");
    const leisure = await create({ name: "Leisure", kind: "expense" });
    const cinema = await create({ name: "Cinema", parentId: leisure, reason: "new outings" });
    at("09:05");
    expect(
      (
        await call("PATCH", `/api/categories/${cinema}`, {
          name: "Movies",
          reason: "clearer name",
        })
      ).statusCode,
    ).toBe(200);
    at("09:10");
    const culture = await create({ name: "Culture", kind: "expense" });
    const theatre = await create({ name: "Theatre", parentId: culture });
    expect(
      (
        await call("POST", `/api/categories/${cinema}/reparent`, {
          newParentId: culture,
          confirm: true,
        })
      ).statusCode,
    ).toBe(200);
    at("09:15");
    expect(
      (
        await call("POST", `/api/categories/${cinema}/cancel`, {
          replacementId: theatre,
          confirm: true,
          reason: "merged",
        })
      ).statusCode,
    ).toBe(200);

    const entries = await historyOf(`/api/categories/${cinema}/history`);
    expect(entries.map((e) => [e.occurredAt, e.actorName, e.action, e.reason])).toEqual([
      ["2026-03-01T09:00:00.000Z", OWNER.email, "category.change", "new outings"],
      ["2026-03-01T09:05:00.000Z", OWNER.email, "category.change", "clearer name"],
      ["2026-03-01T09:10:00.000Z", OWNER.email, "category.change", null],
      ["2026-03-01T09:15:00.000Z", OWNER.email, "category.change", "merged"],
    ]);
    expect(entries[1]?.changes).toEqual([{ field: "name", old: "Cinema", new: "Movies" }]);
    // A parent and a replacement are ids, also shown by their current names.
    expect(entries[2]?.changes).toEqual([
      { field: "parent_id", old: leisure, new: culture, oldLabel: "Leisure", newLabel: "Culture" },
    ]);
    expect(entries[3]?.changes).toEqual([
      { field: "status", old: "active", new: "cancelled" },
      { field: "replacement_id", old: null, new: theatre, newLabel: "Culture > Theatre" },
    ]);
    // Each item has only its own changes: the parent's history holds its creation alone.
    const parent = await historyOf(`/api/categories/${leisure}/history`);
    expect(parent.map((e) => e.changes.map((c) => c.field))).toEqual([["created"]]);
  });
});
