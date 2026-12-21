import { ACTION_NAMES, ACTIONS, type ActionName } from "@cflow/contracts";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { allowEverything, NotPermittedError, run, type Policy } from "../src/command/index.js";
import { registerRuleRoutes } from "../src/rules/routes.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";
import { loadCore } from "./support/ds-core.js";

const OWNER = { sub: "sub-owner-101", email: "owner@example.test" };
const SPOUSE = { sub: "sub-spouse-102", email: "spouse@example.test" };

let db: ThrowawayDb;
let mock: MockOidc;
beforeAll(async () => {
  mock = await startMockOidc();
});
afterAll(async () => {
  await mock.close();
  await db?.drop();
});
beforeEach(async () => {
  await db?.drop();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email}), (${SPOUSE.email})`;
});

const sessionHeaders = (token: string, csrf?: string) => ({
  cookie: `__Host-session=${token}`,
  ...(csrf === undefined ? {} : { "x-csrf-token": csrf }),
});

async function enter(t: TestApp, identity: { sub: string; email: string }) {
  const result = await signIn(t, mock, identity);
  const token = result.sessionToken ?? "";
  const info = await t.app.inject({
    method: "GET",
    url: "/api/session",
    headers: sessionHeaders(token),
  });
  return { token, csrf: (info.json() as { csrfToken: string }).csrfToken };
}

const auditRows = () =>
  db.sql<
    { id: string; actor_user_id: string; action: string; entity_type: string; occurred_at: Date }[]
  >`
    SELECT id, actor_user_id, action, entity_type, occurred_at FROM audit_entry ORDER BY id`;

describe("action catalog, command layer and audit", () => {
  it("TC-EXT-001 NFR-EXT-01#1 every user action is a distinct, registered action enforced by the server", async () => {
    // The registry lists each mutating action of the case with a stable name; names are unique.
    const expected = [
      "import.commit",
      "import.undo",
      "transaction.classify",
      "transaction.approve",
      "transaction.unapprove",
      "rule.change",
      "category.change",
      "template.change",
      "setting.change",
      "transaction.set_effective_date",
      "account.set_opening_balance",
      "user.add",
      "user.remove",
      "transaction.clear_manual_mark",
      "rule.reapply",
      "bulk.operation",
    ];
    for (const name of expected) expect(ACTION_NAMES).toContain(name);
    expect(new Set(ACTION_NAMES).size).toBe(ACTION_NAMES.length);

    // Every mutating route is registered with an action; a route without one fails registration.
    const t = await makeApp(db.sql, mock, {}, (app: FastifyInstance) => {
      expect(() => app.post("/api/test/unregistered", async () => ({ ok: true }))).toThrow(
        /no registered action/,
      );
      expect(() =>
        app.delete(
          "/api/test/also-unregistered",
          { config: { action: "nope" as ActionName } },
          async () => ({}),
        ),
      ).toThrow();
    });
    const mutating = t.app.routeInventory.filter((entry) =>
      /^(POST|PUT|PATCH|DELETE) \/api\//.test(entry),
    );
    expect(mutating.length).toBeGreaterThan(0);
    for (const entry of mutating) expect(t.app.actionRoutes.has(entry), entry).toBe(true);

    // The rule lives in the server: a direct sign-out request without the anti-forgery proof is refused,
    // changes nothing and leaves no audit entry.
    const { token } = await enter(t, OWNER);
    const before = (await auditRows()).length;
    const refused = await t.app.inject({
      method: "POST",
      url: "/api/auth/logout",
      headers: sessionHeaders(token),
    });
    expect(refused.statusCode).toBe(403);
    expect(
      (await t.app.inject({ method: "GET", url: "/api/session", headers: sessionHeaders(token) }))
        .statusCode,
    ).toBe(200);
    expect((await auditRows()).length).toBe(before);
    await t.app.close();
  });

  it("TC-EXT-002 NFR-EXT-01#1 a permission check attaches to each action without changing the feature", async () => {
    const t = await makeApp(db.sql, mock);
    const userId =
      (await db.sql<{ id: string }[]>`SELECT id FROM app_user WHERE email = ${OWNER.email}`)[0]
        ?.id ?? "";
    const deps = (policy: Policy) => ({ sql: db.sql, policy, now: () => t.clock.now });
    // Every registry action: a deny hook refuses it with no change and no audit entry; the others keep working.
    for (const action of ACTION_NAMES) {
      const deny: Policy = { authorize: (_actor, name) => name !== action };
      let changed = 0;
      const attempt = (name: ActionName, policy: Policy) =>
        run(deps(policy), { userId }, name, async () => {
          changed += 1;
          return { result: name, audit: [] };
        });
      const other = ACTION_NAMES.find((name) => name !== action) as ActionName;
      await expect(attempt(action, deny)).rejects.toBeInstanceOf(NotPermittedError);
      expect(changed).toBe(0);
      await expect(attempt(other, deny)).resolves.toBe(other);
      await expect(attempt(action, { authorize: () => true })).resolves.toBe(action);
    }
    // Through the real routes: a denied sign-out leaves the session working; removing the hook restores it.
    let deniedAction: ActionName | undefined = "auth.sign_out";
    const t2 = await buildWithPolicy({ authorize: (_actor, name) => name !== deniedAction });
    const entered = await enter(t2, SPOUSE);
    const auditBefore = (await auditRows()).length;
    const denied = await t2.app.inject({
      method: "POST",
      url: "/api/auth/logout",
      headers: sessionHeaders(entered.token, entered.csrf),
    });
    expect(denied.statusCode).toBe(403);
    expect((denied.json() as { error: { code: string } }).error.code).toBe("not_permitted");
    expect(
      (
        await t2.app.inject({
          method: "GET",
          url: "/api/session",
          headers: sessionHeaders(entered.token),
        })
      ).statusCode,
    ).toBe(200);
    expect((await auditRows()).length).toBe(auditBefore);
    deniedAction = undefined;
    const restored = await t2.app.inject({
      method: "POST",
      url: "/api/auth/logout",
      headers: sessionHeaders(entered.token, entered.csrf),
    });
    expect(restored.statusCode).toBe(204);
    await Promise.all([t.app.close(), t2.app.close()]);
  });

  async function buildWithPolicy(policy: Policy) {
    const { buildApp } = await import("../src/http/app.js");
    const { loadConfig } = await import("../src/config/index.js");
    const { envFor } = await import("./support/harness.js");
    const logs: string[] = [];
    const clock = { now: new Date("2026-03-01T08:00:00Z") };
    const config = loadConfig(envFor(mock));
    const app = await buildApp({
      config,
      logSink: { write: (l) => logs.push(l) },
      db: db.sql,
      now: () => clock.now,
      policy,
    });
    return { app, logs, clock, config } satisfies TestApp;
  }

  it("TC-AUD-004 NFR-AUD-01#2 NFR-AUD-01#5 the trail cannot be edited or deleted and holds no sensitive data", async () => {
    const t = await makeApp(db.sql, mock);
    const owner = await enter(t, OWNER);
    await t.app.inject({
      method: "POST",
      url: "/api/auth/logout",
      headers: sessionHeaders(owner.token, owner.csrf),
    });
    const rows = await auditRows();
    expect(rows.length).toBe(2);
    // No route edits or deletes entries.
    expect(
      t.app.routeInventory.filter((entry) => /^(PUT|PATCH|DELETE) .*audit/i.test(entry)),
    ).toEqual([]);
    // The data layer refuses a direct update, delete or truncate, as the application's own connection.
    await expect(db.sql`UPDATE audit_entry SET reason = 'edited'`).rejects.toThrow(/append-only/);
    await expect(db.sql`DELETE FROM audit_entry`).rejects.toThrow(/append-only/);
    await expect(db.sql`TRUNCATE audit_entry`).rejects.toThrow(/append-only/);
    expect((await auditRows()).length).toBe(2);
    // Entries hold ids and changed values only: no e-mail, subject or token.
    const text = JSON.stringify(await db.sql`SELECT * FROM audit_entry`, (_key, value: unknown) =>
      typeof value === "bigint" ? value.toString() : value,
    );
    for (const secret of [OWNER.email, OWNER.sub, owner.token, owner.csrf])
      expect(text).not.toContain(secret);
    await t.app.close();
  });

  it("TC-AUD-014 NFR-AUD-01 every action of the registry leaves one correct audit entry", async () => {
    // A registry action without an audit expectation fails.
    for (const name of ACTION_NAMES) expect(ACTIONS[name].audit.length, name).toBeGreaterThan(10);
    // The rule routes join the app in apps/server/src/http/app.ts after PR 116; until then they are added here.
    const t: TestApp = await makeApp(db.sql, mock, {}, (app: FastifyInstance) =>
      registerRuleRoutes(app, { sql: db.sql, policy: allowEverything, now: () => t.clock.now }),
    );
    const users = await db.sql<{ id: string; email: string }[]>`SELECT id, email FROM app_user`;
    const idOf = (email: string) => users.find((u) => u.email === email)?.id ?? "";
    // The actions that exist in F0 (sign-in and sign-out), as the owner and then as the spouse.
    for (const identity of [OWNER, SPOUSE]) {
      const countBefore = (await auditRows()).length;
      t.clock.now = new Date(t.clock.now.getTime() + 60_000);
      const entered = await enter(t, identity);
      const afterIn = await auditRows();
      expect(afterIn.length).toBe(countBefore + 1);
      const signIn = afterIn.at(-1);
      expect(signIn).toMatchObject({
        action: "auth.sign_in",
        entity_type: "user",
        actor_user_id: idOf(identity.email),
      });
      expect(signIn?.occurred_at.toISOString()).toBe(t.clock.now.toISOString());
      // Nothing is audited that does not change: reads and refused requests leave no entry.
      await t.app.inject({
        method: "GET",
        url: "/api/session",
        headers: sessionHeaders(entered.token),
      });
      await t.app.inject({
        method: "POST",
        url: "/api/auth/logout",
        headers: sessionHeaders(entered.token),
      });
      expect((await auditRows()).length).toBe(countBefore + 1);
      await t.app.inject({
        method: "POST",
        url: "/api/auth/logout",
        headers: sessionHeaders(entered.token, entered.csrf),
      });
      const afterOut = await auditRows();
      expect(afterOut.length).toBe(countBefore + 2);
      expect(afterOut.at(-1)).toMatchObject({
        action: "auth.sign_out",
        entity_type: "session",
        actor_user_id: idOf(identity.email),
      });
    }
    // The history keeps the order and the real actor of each change.
    const history = await auditRows();
    expect(
      history.map((row) => [
        row.actor_user_id === idOf(OWNER.email) ? "owner" : "spouse",
        row.action,
      ]),
    ).toEqual([
      ["owner", "auth.sign_in"],
      ["owner", "auth.sign_out"],
      ["spouse", "auth.sign_in"],
      ["spouse", "auth.sign_out"],
    ]);
    // M3-04: the transaction edits (classification, flag, note) on C02, owner then spouse, each one entry with
    // the real actor and the previous and new values; a repeated value and a refused edit leave nothing.
    const ids = await loadCore(db.sql);
    const c02 = encodeURIComponent(ids.get("C02") ?? "");
    const category = async (name: string) =>
      (await db.sql<{ id: string }[]>`SELECT id FROM category WHERE name = ${name}`)[0]?.id ?? "";
    const groceries = await category("Groceries");
    const eatingOut = await category("Eating out");
    const pharmacy = await category("Pharmacy");
    const edit = async (who: { token: string; csrf: string }, url: string, payload: object) =>
      (
        await t.app.inject({
          method: "PATCH",
          url: `/api/transactions/${c02}/${url}`,
          headers: { ...sessionHeaders(who.token, who.csrf), origin: "http://app.example.test" },
          payload,
        })
      ).statusCode;
    const owner = await enter(t, OWNER);
    const spouse = await enter(t, SPOUSE);
    const before = (await auditRows()).length;
    expect(await edit(owner, "classification", { categoryId: eatingOut })).toBe(200);
    expect(await edit(spouse, "classification", { categoryId: pharmacy })).toBe(200);
    expect(await edit(spouse, "classification", { maaserFlag: true })).toBe(200);
    expect(await edit(spouse, "notes", { notes: "check" })).toBe(200);
    const afterEdits = (await auditRows()).length;
    // Repeated values and an unknown category change nothing and leave no entry.
    expect(await edit(spouse, "classification", { categoryId: pharmacy })).toBe(200);
    expect(
      await edit(spouse, "classification", { categoryId: "00000000-0000-4000-8000-000000000000" }),
    ).toBe(404);
    expect((await auditRows()).length).toBe(afterEdits);
    const entries = await db.sql<
      {
        actor_user_id: string;
        action: string;
        entity_type: string;
        changes: { field: string; old: unknown; new: unknown }[];
      }[]
    >`SELECT actor_user_id, action, entity_type, changes FROM audit_entry
      WHERE entity_id = ${ids.get("C02") ?? ""} ORDER BY id`;
    expect(entries.length).toBe(afterEdits - before);
    expect(
      entries.map((e) => [
        e.actor_user_id === idOf(OWNER.email) ? "owner" : "spouse",
        e.action,
        e.entity_type,
      ]),
    ).toEqual([
      ["owner", "transaction.classify", "transaction"],
      ["spouse", "transaction.classify", "transaction"],
      ["spouse", "transaction.flag", "transaction"],
      ["spouse", "transaction.note", "transaction"],
    ]);
    expect(entries[0]?.changes[0]).toEqual({ field: "category", old: groceries, new: eatingOut });
    expect(entries[1]?.changes[0]).toEqual({ field: "category", old: eatingOut, new: pharmacy });
    // M3-09: a restore of the earlier category is one `transaction.restore` entry with the real actor; a
    // repeated restore to the current value leaves nothing.
    const [restoreFrom] = (
      await db.sql<{ id: string }[]>`SELECT id::text FROM audit_entry
        WHERE entity_id = ${ids.get("C02") ?? ""} AND action = 'transaction.classify' ORDER BY id DESC LIMIT 1`
    ).map((r) => r.id);
    const restoreOnce = async () =>
      (
        await t.app.inject({
          method: "POST",
          url: `/api/transactions/${c02}/restore`,
          headers: {
            ...sessionHeaders(owner.token, owner.csrf),
            origin: "http://app.example.test",
          },
          payload: { entryId: restoreFrom ?? "", field: "category" },
        })
      ).statusCode;
    const beforeRestore = (await auditRows()).length;
    expect(await restoreOnce()).toBe(200);
    expect(await restoreOnce()).toBe(200);
    const restoreRows = (await auditRows()).slice(beforeRestore);
    expect(restoreRows.map((r) => [r.action, r.entity_type, r.actor_user_id])).toEqual([
      ["transaction.restore", "transaction", idOf(OWNER.email)],
    ]);

    // M3-02: rule changes (add, edit, move, delete), owner then spouse, each one `rule.change` entry with the
    // real actor and the previous and new values; a repeated value and a refused change leave nothing.
    const rule = async (
      who: { token: string; csrf: string },
      method: "POST" | "PATCH" | "DELETE",
      url: string,
      payload: object,
    ) =>
      t.app.inject({
        method,
        url,
        headers: { ...sessionHeaders(who.token, who.csrf), origin: "http://app.example.test" },
        payload,
      });
    const charity =
      (await db.sql<{ id: string }[]>`SELECT id FROM category WHERE reserved_key = 'charity'`)[0]
        ?.id ?? "";
    const ruleStart = (await auditRows()).length;
    const added = await rule(owner, "POST", "/api/rules", {
      list: "expense",
      keyword: "kiosk",
      targetCategoryId: eatingOut,
    });
    const ruleId = (added.json() as { id: string }).id;
    expect(
      (await rule(spouse, "PATCH", `/api/rules/${ruleId}`, { maaserFlag: true })).statusCode,
    ).toBe(200);
    expect(
      (
        await rule(spouse, "POST", `/api/rules/${ruleId}/move`, {
          position: 1,
          confirm: true,
        })
      ).statusCode,
    ).toBe(200);
    const afterRules = (await auditRows()).length;
    expect(
      (await rule(spouse, "PATCH", `/api/rules/${ruleId}`, { maaserFlag: true })).statusCode,
    ).toBe(200);
    expect(
      (await rule(spouse, "PATCH", `/api/rules/${ruleId}`, { targetCategoryId: charity }))
        .statusCode,
    ).toBe(400);
    expect((await auditRows()).length).toBe(afterRules);
    expect(
      (await rule(owner, "DELETE", `/api/rules/${ruleId}`, { confirm: true })).statusCode,
    ).toBe(200);
    const ruleTrail = await db.sql<
      {
        actor_user_id: string;
        action: string;
        entity_type: string;
        changes: { field: string; old: unknown; new: unknown }[];
      }[]
    >`SELECT actor_user_id, action, entity_type, changes FROM audit_entry ORDER BY id OFFSET ${ruleStart}`;
    expect(ruleTrail.length).toBe(4);
    expect(
      ruleTrail.map((e) => [
        e.actor_user_id === idOf(OWNER.email) ? "owner" : "spouse",
        e.action,
        e.entity_type,
      ]),
    ).toEqual([
      ["owner", "rule.change", "rule"],
      ["spouse", "rule.change", "rule"],
      ["spouse", "rule.change", "rule"],
      ["owner", "rule.change", "rule"],
    ]);
    expect(ruleTrail[0]?.changes).toContainEqual({ field: "keyword", old: null, new: "kiosk" });
    expect(ruleTrail[1]?.changes).toEqual([{ field: "maaser_flag", old: false, new: true }]);
    expect(ruleTrail[2]?.changes).toEqual([{ field: "position", old: 3, new: 1 }]);
    expect(ruleTrail[3]?.changes).toContainEqual({ field: "maaser_flag", old: true, new: null });
    await t.app.close();
  });
});
