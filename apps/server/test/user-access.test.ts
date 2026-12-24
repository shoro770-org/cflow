import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { REBIND_MS } from "../src/auth/allow-list.js";
import { changeAddress, handOver } from "../src/auth/user-admin.js";
import type { Sql } from "../src/db/client.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// Who gets into a data set that already has rows, and who becomes the operator (TC-AUTH-008, TC-PRIV-002). The
// database has no test trigger for the first user: roles and starter rows come from the application only. Invented
// identities on the reserved example domain.
const ANN = { sub: "sub-ann", email: "ann@example.test", name: "Ann" };
const BEN = { sub: "sub-ben", email: "ben@example.test", name: "Ben" };
const DENIED = "/login?error=not_allowed";

let mock: MockOidc;
let db: ThrowawayDb;
let t: TestApp;
beforeAll(async () => {
  mock = await startMockOidc();
});
afterAll(async () => {
  await mock.close();
});
afterEach(async () => {
  await t.app.close();
  await db.drop();
});

async function start(): Promise<void> {
  db = await createThrowawayDb({ mainUser: false });
  t = await makeApp(db.app, mock, { BOOTSTRAP_EMAIL: ANN.email });
}

let address = 0;
/** Every sign-in from an address of its own: throttling is TC-SEC-006. */
const enter = (identity: { sub: string; email: string }) =>
  signIn(t, mock, identity, `10.1.0.${(address += 1)}`);

async function signedIn(identity: { sub: string; email: string }) {
  const cookie = `__Host-session=${(await enter(identity)).sessionToken ?? ""}`;
  const session = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
  expect(session.statusCode).toBe(200);
  const info = session.json<{ user: { id: string }; csrfToken: string }>();
  return {
    id: info.user.id,
    send: (method: "GET" | "POST" | "DELETE", url: string, payload?: object) =>
      t.app.inject({
        method,
        url,
        headers: { cookie, "x-csrf-token": info.csrfToken },
        ...(payload === undefined ? {} : { payload }),
      }),
  };
}
type Who = Awaited<ReturnType<typeof signedIn>>;

const people = async () =>
  (
    await db.sql<{ email: string; role: string; active: boolean }[]>`
      SELECT email, role, active FROM app_user ORDER BY email`
  ).map((row) => `${row.email} ${row.role}${row.active ? "" : " removed"}`);
const trail = async (action: string) =>
  (
    await db.sql<{ owner_id: string; actor_user_id: string; entity_id: string }[]>`
      SELECT owner_id, actor_user_id, entity_id FROM audit_entry WHERE action = ${action} ORDER BY id`
  ).map((row) => [row.owner_id, row.actor_user_id, row.entity_id]);
const stateOf = async (operator: Who, email: string) =>
  (await operator.send("GET", "/api/users"))
    .json<{ users: { email: string; signIn: string }[] }>()
    .users.find((user) => user.email === email)?.signIn;
const later = (ms: number) => {
  t.clock.now = new Date(t.clock.now.getTime() + ms);
};

describe("getting into a data set", () => {
  it("TC-PRIV-002 NFR-PRIV-01#1 the bootstrap setting makes an operator only while there is none", async () => {
    await start();
    // A new installation: only the address of the setting gets in, as the operator with starter data, audited.
    expect((await enter(BEN)).location).toBe(DENIED);
    const ann = await signedIn(ANN);
    expect(await people()).toEqual(["ann@example.test operator"]);
    expect(await trail("user.bootstrap")).toEqual([[ann.id, ann.id, ann.id]]);
    expect(t.logs.join("\n")).toContain("break_glass");
    expect(await db.sql`SELECT 1 FROM category WHERE owner_id = ${ann.id}`).not.toHaveLength(0);
    // The same address with another Google account is not the same person.
    expect((await enter({ ...ANN, sub: "sub-ann-other" })).location).toBe(DENIED);

    // While there is an operator the setting does nothing, also for a new address in it.
    const forgotten = await makeApp(db.app, mock, { BOOTSTRAP_EMAIL: BEN.email });
    expect((await signIn(forgotten, mock, BEN, "10.2.0.1")).location).toBe(DENIED);
    expect(await people()).toEqual(["ann@example.test operator"]);

    // Without an operator it repairs the list: a member, or a removed user, becomes the operator of their own data.
    for (const [role, active] of [
      ["member", true],
      ["operator", false],
    ] as const) {
      await db.sql`UPDATE app_user SET role = ${role}, active = ${active} WHERE id = ${ann.id}`;
      expect((await signedIn(ANN)).id).toBe(ann.id);
      expect(await people()).toEqual(["ann@example.test operator"]);
    }
    expect(await trail("user.bootstrap")).toHaveLength(3);
    // The server itself can neither add an operator nor make one.
    await expect(
      db.app`INSERT INTO app_user (email, role) VALUES ('x@example.test', 'operator')`,
    ).rejects.toThrow(/permission denied/);
    await db.app`SELECT cflow_make_member(${ann.id})`;
    expect(await people()).toEqual(["ann@example.test operator"]);
    await forgotten.app.close();
  });

  it("TC-AUTH-008 D-136 a user with a new Google account gets back to their own data, and nobody else does", async () => {
    await start();
    const ann = await signedIn(ANN);
    const invite = (email: string) => ann.send("POST", "/api/users", { email });
    expect((await invite(BEN.email)).json()).toEqual({ ok: true, reactivated: false });
    expect(await stateOf(ann, BEN.email)).toBe("invited");
    const ben = await signedIn(BEN);
    expect(await stateOf(ann, BEN.email)).toBe("bound");

    // Row a, reset: it is open for 24 hours and closed afterwards; the operator sees which.
    const reset = (id: string) => ann.send("POST", `/api/users/${id}/reset`);
    expect((await reset(ben.id)).statusCode).toBe(204);
    expect(await stateOf(ann, BEN.email)).toBe("open");
    await db.sql`UPDATE app_user SET binding_open_until = ${new Date(t.clock.now.getTime())} WHERE id = ${ben.id}`;
    expect(await stateOf(ann, BEN.email)).toBe("expired");
    const newBen = { ...BEN, sub: "sub-ben-2" };
    expect((await enter(newBen)).location).toBe(DENIED);
    expect(t.logs.join("\n")).toContain("reset_expired");
    expect((await reset(ben.id)).statusCode).toBe(204);
    const [open] = await db.sql<{ until: Date }[]>`
      SELECT binding_open_until AS until FROM app_user WHERE id = ${ben.id}`;
    expect(open?.until.getTime()).toBe(t.clock.now.getTime() + REBIND_MS);
    expect((await signedIn(newBen)).id).toBe(ben.id);

    // Row b, the operator cannot lock themselves out, however their id is written.
    for (const id of [ann.id, ann.id.toUpperCase()]) {
      expect((await reset(id)).statusCode).toBe(409);
      expect((await ann.send("DELETE", `/api/users/${id}`)).statusCode).toBe(409);
    }

    // Row c, the address changed: the command keeps the data set and ends what the old account could do.
    const change = (from: string, to: string) => changeAddress(db.sql, from, to, t.clock.now);
    await expect(change(BEN.email, ANN.email)).rejects.toThrow(/another user already has/);
    await expect(change("nobody@example.test", "x@example.test")).rejects.toThrow(/no user has/);
    const movedAnn = { sub: "sub-ann-2", email: "ann.new@example.test" };
    await change(ANN.email.toUpperCase(), movedAnn.email);
    expect((await ann.send("GET", "/api/session")).statusCode).toBe(401);
    expect((await enter(ANN)).location).toBe(DENIED);
    const back = await signedIn(movedAnn);
    expect(back.id).toBe(ann.id);
    expect(await trail("user.change_address")).toEqual([[ann.id, ann.id, ann.id]]);
    const audit = JSON.stringify(
      (await db.sql`SELECT to_jsonb(a)::text AS j FROM audit_entry a`).map((row) => row["j"]),
    );
    for (const personal of [ANN.email, movedAnn.email]) expect(audit).not.toContain(personal);

    // Row d, removed and added again at the same address: the same data, a member, and the page is told so.
    await db.sql`UPDATE app_user SET role = 'operator' WHERE id = ${ben.id}`;
    expect((await back.send("DELETE", `/api/users/${ben.id}`)).statusCode).toBe(204);
    expect((await back.send("POST", "/api/users", { email: BEN.email })).json()).toEqual({
      ok: true,
      reactivated: true,
    });
    expect((await signedIn(newBen)).id).toBe(ben.id);
    expect(await people()).toEqual(["ann.new@example.test operator", "ben@example.test member"]);

    // Row e, removed and invited at another address: an empty data set of their own; the old one is closed.
    expect((await back.send("DELETE", `/api/users/${ben.id}`)).statusCode).toBe(204);
    const elsewhere = { sub: newBen.sub, email: "ben.new@example.test" };
    expect((await enter(elsewhere)).location).toBe(DENIED);
    await back.send("POST", "/api/users", { email: elsewhere.email });
    const fresh = await signedIn(elsewhere);
    expect(fresh.id).not.toBe(ben.id);
    expect(await trail("user.reset")).toContainEqual([fresh.id, fresh.id, ben.id]);
    const [old] = await db.sql<{ active: boolean; google_sub: string | null; until: Date }[]>`
      SELECT active, google_sub, binding_open_until AS until FROM app_user WHERE id = ${ben.id}`;
    expect(old).toEqual({ active: false, google_sub: null, until: t.clock.now });
  });

  it("TC-AUTH-008 D-136 row f: the role is handed over whole, and two operators cannot remove each other", async () => {
    await start();
    const ann = await signedIn(ANN);
    await ann.send("POST", "/api/users", { email: BEN.email });
    await expect(handOver(db.sql, BEN.email, t.clock.now)).rejects.toThrow(/has signed in/);
    const ben = await signedIn(BEN);
    await handOver(db.sql, BEN.email, t.clock.now);
    expect(await people()).toEqual(["ann@example.test member", "ben@example.test operator"]);
    expect(await trail("user.hand_over")).toEqual([[ann.id, ann.id, ben.id]]);

    await db.sql`UPDATE app_user SET role = 'operator'`;
    // Both are past the first check of the role before either removal is saved.
    const waiting = () =>
      db.sql`SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND NOT granted
        AND database = (SELECT oid FROM pg_database WHERE datname = current_database())`;
    const both = await db.sql.begin(async (tx) => {
      await tx`SELECT pg_advisory_xact_lock(hashtext('allow-list'))`;
      const sent = [
        ann.send("DELETE", `/api/users/${ben.id}`),
        ben.send("DELETE", `/api/users/${ann.id}`),
      ].map((request) => request.then((response) => response));
      await expect.poll(async () => (await waiting()).length, { timeout: 3000 }).toBe(2);
      return { sent };
    });
    const removed = await Promise.all(both.sent);
    expect(removed.filter((response) => response.statusCode === 204)).toHaveLength(1);
    const active = (sql: Sql) => sql`SELECT 1 FROM app_user WHERE active AND role = 'operator'`;
    expect(await active(db.sql)).toHaveLength(1);

    // Signing out someone else needs a fresh Google sign-in, like every other change to another user.
    const [left, other] = removed[0]?.statusCode === 204 ? [ann, ben] : [ben, ann];
    later(16 * 60 * 1000);
    const revoke = (id: string) => left.send("POST", `/api/users/${id}/sessions/revoke`);
    expect((await revoke(other.id)).json<{ error: { code: string } }>().error.code).toBe(
      "reconfirm_required",
    );
    expect((await revoke(left.id)).statusCode).toBe(204);
  });
});
