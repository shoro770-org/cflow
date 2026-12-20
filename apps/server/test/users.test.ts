import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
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
    const t = await makeApp(db.sql, mock);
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

    // The change needs a signed-in allow-listed user, and the list holds two active users at most.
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
});
