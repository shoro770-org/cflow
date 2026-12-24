import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { loadCore } from "./support/ds-core.js";
import { makeApp, signIn } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// Invented identities on the reserved example domain; no real account anywhere.
const OWNER = { sub: "sub-owner-301", email: "owner@example.test" };
const SPOUSE = { sub: "sub-spouse-302", email: "spouse@example.test" };
const NEWCOMER = { sub: "sub-newcomer-303", email: "newcomer@example.test" };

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

describe("user management", () => {
  it("TC-AUTH-002 NFR-AUTH-01#2 NFR-AUD-01#2 NFR-AUD-01#4 adding or removing an allow-listed account is audited", async () => {
    const t = await makeApp(db.app, mock, { MAX_ACTIVE_USERS: "2" });
    const enter = async (identity: { sub: string; email: string }) => {
      const result = await signIn(t, mock, identity);
      const cookie = `__Host-session=${result.sessionToken ?? ""}`;
      const info = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
      return {
        cookie,
        headers: { cookie, "x-csrf-token": (info.json() as { csrfToken: string }).csrfToken },
      };
    };
    const owner = await enter(OWNER);
    const spouse = await enter(SPOUSE);
    const list = async () =>
      (await t.app.inject({ method: "GET", url: "/api/users", headers: owner.headers })).json() as {
        users: { id: string; email: string; active: boolean; isSelf: boolean }[];
      };
    const spouseId = (await list()).users.find((u) => u.email === SPOUSE.email)?.id ?? "";

    // The change needs a signed-in operator, and the list holds no more active users than the setting allows.
    expect((await t.app.inject({ method: "GET", url: "/api/users" })).statusCode).toBe(401);
    const full = await t.app.inject({
      method: "POST",
      url: "/api/users",
      headers: owner.headers,
      payload: { email: NEWCOMER.email },
    });
    expect(full.statusCode).toBe(409);

    // Nobody removes themselves.
    const self = (await list()).users.find((u) => u.isSelf)?.id ?? "";
    expect(
      (await t.app.inject({ method: "DELETE", url: `/api/users/${self}`, headers: owner.headers }))
        .statusCode,
    ).toBe(409);

    // Removing: audited, and the removed user's existing session is rejected at once.
    expect(
      (
        await t.app.inject({
          method: "DELETE",
          url: `/api/users/${spouseId}`,
          headers: owner.headers,
        })
      ).statusCode,
    ).toBe(204);
    expect(
      (
        await t.app.inject({
          method: "GET",
          url: "/api/session",
          headers: { cookie: spouse.cookie },
        })
      ).statusCode,
    ).toBe(401);
    expect((await signIn(t, mock, SPOUSE, "10.0.0.2")).location).toBe("/login?error=not_allowed");

    // Adding: audited, the new account signs in and an unlisted one still cannot.
    const added = await t.app.inject({
      method: "POST",
      url: "/api/users",
      headers: owner.headers,
      payload: { email: NEWCOMER.email },
    });
    expect(added.statusCode).toBe(201);
    expect((await signIn(t, mock, NEWCOMER, "10.0.0.3")).location).toBe("/");

    // Reset ends the sessions and clears the identity binding; the listed e-mail binds again at the next sign-in.
    const newcomerId = (await list()).users.find((u) => u.email === NEWCOMER.email)?.id ?? "";
    expect(
      (
        await t.app.inject({
          method: "POST",
          url: `/api/users/${newcomerId}/reset`,
          headers: owner.headers,
        })
      ).statusCode,
    ).toBe(204);
    expect(
      (await signIn(t, mock, { ...NEWCOMER, sub: "sub-newcomer-replaced" }, "10.0.0.4")).location,
    ).toBe("/");

    // Re-confirmation: after 16 minutes the sensitive changes are held and nothing is audited as done.
    const before = (await db.sql`SELECT count(*)::int AS n FROM audit_entry`)[0]?.n;
    t.clock.now = new Date(t.clock.now.getTime() + 16 * 60 * 1000);
    const held = await t.app.inject({
      method: "DELETE",
      url: `/api/users/${newcomerId}`,
      headers: owner.headers,
    });
    expect(held.statusCode).toBe(403);
    expect((await db.sql`SELECT count(*)::int AS n FROM audit_entry`)[0]?.n).toBe(before);

    const rows = await db.sql<{ action: string; entity_id: string }[]>`
      SELECT action, entity_id FROM audit_entry WHERE action LIKE 'user.%' ORDER BY id`;
    expect(rows.map((r) => r.action)).toEqual(["user.remove", "user.add", "user.reset"]);
    expect(rows[0]?.entity_id).toBe(spouseId);
    // The identity value is an account reference, never written to the trail.
    const trail = (await db.sql`SELECT to_jsonb(a)::text AS j FROM audit_entry a`)
      .map((r) => r.j)
      .join("\n");
    expect(trail).not.toContain(NEWCOMER.email);
    expect(t.logs.join("\n")).not.toContain(NEWCOMER.email);
    await t.app.close();
  });

  it("TC-AUTH-007 NFR-EXT-01#3 only the operator manages users; everyone else sees and signs out only themselves", async () => {
    const t = await makeApp(db.app, mock);
    const enter = async (identity: { sub: string; email: string }, ip: string) => {
      const cookie = `__Host-session=${(await signIn(t, mock, identity, ip)).sessionToken ?? ""}`;
      const info = (
        await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } })
      ).json<{ user: { id: string }; csrfToken: string }>();
      return { id: info.user.id, headers: { cookie, "x-csrf-token": info.csrfToken } };
    };
    type Who = Awaited<ReturnType<typeof enter>>;
    const send = (who: Who, method: "GET" | "POST" | "DELETE", url: string, payload?: object) =>
      t.app.inject({
        method,
        url,
        headers: who.headers,
        ...(payload === undefined ? {} : { payload }),
      });
    const operator = await enter(OWNER, "10.0.0.1");
    const member = await enter(SPOUSE, "10.0.0.2");
    interface List {
      users: { email: string }[];
      canManage: boolean;
      maxActive: number;
    }
    // What stands for a deleted user in another user's history is no user: it is not in the list.
    await db.sql`INSERT INTO app_user (email, active) VALUES (${`user-${operator.id}@removed.invalid`}, false)`;
    const list = async (who: Who) => (await send(who, "GET", "/api/users")).json<List>();
    expect(await list(operator)).toMatchObject({
      canManage: true,
      maxActive: 10,
      users: [{ email: OWNER.email }, { email: SPOUSE.email }],
    });
    const own = await list(member);
    expect(own.canManage).toBe(false);
    expect(own.users.map((u) => u.email)).toEqual([SPOUSE.email]);

    // The member is refused, also for a user that does not exist, and nothing changes or is audited.
    const users = () => db.sql`SELECT id, active, google_sub, role FROM app_user ORDER BY id`;
    const audited = async () =>
      (await db.sql`SELECT 1 FROM audit_entry WHERE action LIKE 'user.%'`).length;
    const before = await users();
    const nobody = "00000000-0000-4000-8000-0000000000ff";
    const attempts = [
      ["POST", "/api/users", { email: NEWCOMER.email }],
      ["DELETE", `/api/users/${operator.id}`],
      ["DELETE", `/api/users/${member.id}`],
      ["DELETE", `/api/users/${nobody}`],
      ["POST", `/api/users/${operator.id}/reset`],
      ["POST", `/api/users/${member.id}/reset`],
      ["POST", `/api/users/${operator.id}/sessions/revoke`],
      ["POST", `/api/users/${nobody}/sessions/revoke`],
    ] as const;
    // Every route that manages users is among them, so a new one cannot come without the check.
    const tried = attempts.map(
      ([method, url]) => `${method} ${url.replace(/[0-9a-f-]{36}/, ":id")}`,
    );
    const managing = [...t.app.actionRoutes].filter(([, action]) => action.startsWith("user."));
    expect(new Set(tried)).toEqual(new Set(managing.map(([route]) => route)));
    for (const [method, url, payload] of attempts) {
      const refused = await send(member, method, url, payload);
      expect(refused.statusCode, `${method} ${url}`).toBe(403);
      expect(refused.json<{ error: { code: string } }>().error.code).toBe("not_permitted");
    }
    expect(await users()).toEqual(before);
    expect(await audited()).toBe(0);
    expect((await send(operator, "GET", "/api/session")).statusCode).toBe(200);

    // The operator invites: the new user signs in as a member. The member ends their own sessions.
    expect((await send(operator, "POST", "/api/users", { email: NEWCOMER.email })).statusCode).toBe(
      201,
    );
    expect((await list(await enter(NEWCOMER, "10.0.0.3"))).canManage).toBe(false);
    expect((await send(member, "POST", `/api/users/${member.id}/sessions/revoke`)).statusCode).toBe(
      204,
    );
    expect((await send(member, "GET", "/api/session")).statusCode).toBe(401);
    await t.app.close();
  });

  it("TC-PRIV-002 NFR-PRIV-01#1 only invited users get in, and each gets their own data set", async () => {
    await loadCore(db.sql);
    const t = await makeApp(db.app, mock);
    const cookieOf = async (identity: { sub: string; email: string }, ip: string) =>
      `__Host-session=${(await signIn(t, mock, identity, ip)).sessionToken ?? ""}`;
    const rows = async (cookie: string) =>
      t.app.inject({ method: "GET", url: "/api/views/ledger/rows", headers: { cookie } });
    // Not invited: no session and no user row.
    const stranger = await signIn(t, mock, NEWCOMER, "10.0.0.3");
    expect([stranger.location, stranger.sessionToken]).toEqual([
      "/login?error=not_allowed",
      undefined,
    ]);
    expect(await db.sql`SELECT 1 FROM app_user`).toHaveLength(2);
    expect(
      t.app.routeInventory.some((entry) => /sign-?up|register|invite|guest/i.test(entry)),
    ).toBe(false);
    // The owner sees DS-CORE (33 rows), the spouse an empty data set of their own.
    const owner = await cookieOf(OWNER, "10.0.0.1");
    const spouse = await cookieOf(SPOUSE, "10.0.0.2");
    expect((await rows(owner)).json<{ count: number }>().count).toBe(33);
    expect((await rows(spouse)).json<{ count: number }>().count).toBe(0);
    // A deactivated user loses access at once; their data set stays.
    await db.sql`UPDATE app_user SET active = false WHERE email = ${SPOUSE.email}`;
    expect((await rows(spouse)).statusCode).toBe(401);
    expect((await signIn(t, mock, SPOUSE, "10.0.0.2")).sessionToken).toBeUndefined();
    await t.app.close();
  });
});
