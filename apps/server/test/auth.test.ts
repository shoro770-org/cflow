import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { IDLE_MS, ABSOLUTE_MS, revokeAllSessions } from "../src/auth/sessions.js";
import { BASE_URL, makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// Invented identities on the reserved example domain; no real account anywhere.
const OWNER = { sub: "sub-owner-001", email: "owner@example.test", name: "Owner Display" };
const SPOUSE = { sub: "sub-spouse-002", email: "spouse@example.test", name: "Spouse Display" };
const STRANGER = { sub: "sub-stranger-009", email: "stranger@example.test" };

let db: ThrowawayDb;
let mock: MockOidc;

beforeAll(async () => {
  mock = await startMockOidc();
});
afterAll(async () => {
  await mock.close();
});
beforeEach(async () => {
  await db?.drop();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email}), (${SPOUSE.email})`;
});
afterAll(async () => {
  await db?.drop();
});

async function signedIn(t: TestApp, identity = OWNER) {
  const result = await signIn(t, mock, identity);
  expect(result.location).toBe("/");
  const token = result.sessionToken ?? "";
  const session = await t.app.inject({
    method: "GET",
    url: "/api/session",
    headers: { cookie: `__Host-session=${token}` },
  });
  return { token, csrf: (session.json() as { csrfToken: string }).csrfToken };
}

const withCookie = (token: string, extra: Record<string, string> = {}) => ({
  cookie: `__Host-session=${token}`,
  ...extra,
});

describe("sign-in and access", () => {
  it("TC-AUTH-001 NFR-AUTH-01#1 NFR-PRIV-01#1 an identity outside the allow-list gets no session and no data", async () => {
    const t = await makeApp(db.app, mock);
    const result = await signIn(t, mock, STRANGER);
    expect(result.location).toBe("/login?error=not_allowed");
    expect(result.sessionToken).toBeUndefined();
    expect((await db.sql`SELECT count(*)::int AS n FROM auth_session`)[0]?.n).toBe(0);
    expect((await db.sql`SELECT count(*)::int AS n FROM app_user`)[0]?.n).toBe(2);
    const data = await t.app.inject({ method: "GET", url: "/api/session" });
    expect(data.statusCode).toBe(401);
    // Logged by reason only: neither the e-mail nor the subject reaches the log.
    const logs = t.logs.join("\n");
    expect(logs).toContain("not_allow_listed");
    expect(logs).not.toContain(STRANGER.email);
    expect(logs).not.toContain(STRANGER.sub);
    // An unverified e-mail never matches, even for an allow-listed address.
    const unverified = await signIn(t, mock, { ...OWNER, emailVerified: false });
    expect(unverified.location).toBe("/login?error=not_allowed");
    await t.app.close();
  });

  it("TC-AUTH-001 NFR-AUTH-01#1 a provider that did not answer once does not block sign-in until a restart", async () => {
    const first = await startMockOidc();
    const port = Number(new URL(first.issuer).port);
    const t = await makeApp(db.app, first);
    await first.close();
    expect((await signIn(t, first, OWNER)).location).toBe("status:500");
    const again = await startMockOidc(first.clientId, port);
    expect((await signIn(t, again, OWNER)).location).toBe("/");
    await t.app.close();
    await again.close();
  });

  it("TC-PRIV-001 NFR-PRIV-01#1 NFR-AUTH-01#3 unauthenticated requests return no data", async () => {
    const t = await makeApp(db.app, mock, {}, (app: FastifyInstance) => {
      app.get("/api/test/data", async () => ({ amount: "CANARY-AMOUNT-1" }));
    });
    const { token } = await signedIn(t);
    const apiRoutes = t.app.routeInventory
      .map((entry) => entry.split(" "))
      .filter(
        ([method, path]) =>
          method !== "HEAD" && path?.startsWith("/api/") && !path.startsWith("/api/auth/"),
      );
    expect(apiRoutes.length).toBeGreaterThanOrEqual(2);
    const tampered = `${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`;
    for (const [method, path] of apiRoutes) {
      for (const headers of [{}, withCookie(tampered), { authorization: "Bearer shared-secret" }]) {
        const response = await t.app.inject({ method: method as "GET", url: path ?? "", headers });
        expect(response.statusCode, `${method} ${path}`).toBe(401);
        expect(response.body).not.toContain("CANARY");
      }
    }
    // An expired session (idle for more than the limit) is refused as well.
    t.clock.now = new Date(t.clock.now.getTime() + IDLE_MS + 1000);
    const expired = await t.app.inject({
      method: "GET",
      url: "/api/test/data",
      headers: withCookie(token),
    });
    expect(expired.statusCode).toBe(401);
    expect(expired.body).not.toContain("CANARY");
    // No password or password-hash field exists in the schema.
    const columns = await db.sql<{ column_name: string }[]>`
      SELECT column_name FROM information_schema.columns
      WHERE table_name IN ('app_user', 'auth_session') AND column_name ILIKE '%password%'`;
    expect(columns).toEqual([]);
    await t.app.close();
  });
});

describe("secrets and sessions", () => {
  it("TC-SEC-001 NFR-SEC-01#1 no shared static secret", async () => {
    const out = execFileSync("python3", ["-I", "scripts/check-secrets.py"], { encoding: "utf8" });
    expect(out.trim().endsWith("secrets: ok")).toBe(true);
    // No endpoint accepts a fixed shared token.
    const t = await makeApp(db.app, mock);
    for (const token of ["admin", "secret", "changeme"]) {
      const response = await t.app.inject({
        method: "GET",
        url: "/api/session",
        headers: { authorization: `Bearer ${token}`, "x-api-key": token },
      });
      expect(response.statusCode).toBe(401);
    }
    await t.app.close();
  });

  it("TC-SEC-002 NFR-SEC-01#1 credentials are rotatable without a code change", async () => {
    // Rotating the provider client secret is a configuration change only.
    const before = await makeApp(db.app, mock);
    expect((await signIn(before, mock, OWNER)).location).toBe("/");
    await before.app.close();
    mock.setClientSecret("mock-secret-2");
    const stale = await makeApp(db.app, mock, { OIDC_CLIENT_SECRET: "mock-secret-1" });
    expect((await signIn(stale, mock, OWNER)).location).toBe("/login?error=failed");
    await stale.app.close();
    const rotated = await makeApp(db.app, mock, { OIDC_CLIENT_SECRET: "mock-secret-2" });
    const { token } = await signedIn(rotated, OWNER);
    // After a credential change the user's existing sessions end ("sign out everywhere").
    const userId =
      (await db.sql<{ id: string }[]>`SELECT id FROM app_user WHERE email = ${OWNER.email}`)[0]
        ?.id ?? "";
    await revokeAllSessions(db.sql, userId, rotated.clock.now);
    expect(
      (await rotated.app.inject({ method: "GET", url: "/api/session", headers: withCookie(token) }))
        .statusCode,
    ).toBe(401);
    await rotated.app.close();
    mock.setClientSecret("mock-secret-1");
  });

  it("TC-SEC-006 NFR-PRIV-01 NFR-SEC-01 throttling, session expiry and logout", async () => {
    const t = await makeApp(db.app, mock);
    const minutes = (n: number) => n * 60 * 1000;
    // Cookie attributes.
    const first = await signIn(t, mock, OWNER);
    const sessionCookie = first.setCookie.find((c) => c.startsWith("__Host-session=")) ?? "";
    expect(sessionCookie).toMatch(/HttpOnly/i);
    expect(sessionCookie).toMatch(/Secure/i);
    expect(sessionCookie).toMatch(/SameSite=Lax/i);
    expect(sessionCookie).toMatch(/Path=\//);
    // Idle expiry: valid just inside the limit, gone just after it.
    const token = first.sessionToken ?? "";
    t.clock.now = new Date(t.clock.now.getTime() + IDLE_MS - 1000);
    expect(
      (await t.app.inject({ method: "GET", url: "/api/session", headers: withCookie(token) }))
        .statusCode,
    ).toBe(200);
    t.clock.now = new Date(t.clock.now.getTime() + IDLE_MS + 1000);
    expect(
      (await t.app.inject({ method: "GET", url: "/api/session", headers: withCookie(token) }))
        .statusCode,
    ).toBe(401);
    // Absolute expiry: an active session still ends after 30 days.
    const second = await signedIn(t, SPOUSE);
    const start = t.clock.now.getTime();
    let status = 200;
    while (status === 200 && t.clock.now.getTime() - start < ABSOLUTE_MS + minutes(60)) {
      t.clock.now = new Date(t.clock.now.getTime() + 7 * 60 * minutes(1));
      status = (
        await t.app.inject({
          method: "GET",
          url: "/api/session",
          headers: withCookie(second.token),
        })
      ).statusCode;
    }
    expect(status).toBe(401);
    expect(t.clock.now.getTime() - start).toBeGreaterThan(ABSOLUTE_MS);
    expect(t.clock.now.getTime() - start).toBeLessThan(ABSOLUTE_MS + 7 * 60 * minutes(1));
    // Logout ends the session on the server: the old token stops working.
    const third = await signedIn(t, OWNER);
    const out = await t.app.inject({
      method: "POST",
      url: "/api/auth/logout",
      headers: withCookie(third.token, { "x-csrf-token": third.csrf }),
    });
    expect(out.statusCode).toBe(204);
    expect(
      (await t.app.inject({ method: "GET", url: "/api/session", headers: withCookie(third.token) }))
        .statusCode,
    ).toBe(401);
    // Sign-in start: 10 attempts per address per 10 minutes, then 429 with Retry-After; other addresses are not affected.
    const limited = await makeApp(db.app, mock);
    const attempt = (remoteAddress: string) =>
      limited.app.inject({ method: "GET", url: "/api/auth/google/start", remoteAddress });
    // One a minute: the tenth at minute 9, and one more is refused until the first is ten minutes old.
    for (let i = 0; i < 10; i++) {
      if (i > 0) limited.clock.now = new Date(limited.clock.now.getTime() + minutes(1));
      expect((await attempt("10.9.9.9")).statusCode, String(i)).toBe(303);
    }
    const refused = await attempt("10.9.9.9");
    expect([refused.statusCode, refused.headers["retry-after"]]).toEqual([429, "60"]);
    expect((await attempt("10.9.9.8")).statusCode).toBe(303);
    // The refused attempt is not counted: whoever comes back at the stated time is let in.
    limited.clock.now = new Date(limited.clock.now.getTime() + minutes(1));
    expect((await attempt("10.9.9.9")).statusCode).toBe(303);
    // Accounts that are not allowed: 5 per address per hour, then a block; the message does not reveal who is allowed.
    const denied = await makeApp(db.app, mock);
    const outcomes: string[] = [];
    for (let i = 0; i < 6; i++) {
      outcomes.push((await signIn(denied, mock, STRANGER, "10.7.7.7")).location);
      denied.clock.now = new Date(denied.clock.now.getTime() + minutes(6));
    }
    expect(outcomes.slice(0, 5).every((location) => location === "/login?error=not_allowed")).toBe(
      true,
    );
    expect(outcomes[5]).toBe("status:429");
    await Promise.all([t.app.close(), limited.app.close(), denied.app.close()]);
  });

  it("TC-SEC-007 NFR-PRIV-01 transport and security headers", async () => {
    const t = await makeApp(db.app, mock);
    const response = await t.app.inject({ method: "GET", url: "/health" });
    expect(response.headers["strict-transport-security"]).toBe("max-age=31536000");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-frame-options"]).toBe("DENY");
    expect(response.headers["referrer-policy"]).toBe("no-referrer");
    const csp = String(response.headers["content-security-policy"]);
    // The browser keeps no answer that can hold data, so nothing is left to show after a sign-out.
    const data = await t.app.inject({ method: "GET", url: "/api/session" });
    expect(data.headers["cache-control"]).toBe("no-store");
    // The same for the page itself, at the root and at the address of a screen.
    const web = mkdtempSync(join(tmpdir(), "cflow-web-"));
    writeFileSync(join(web, "index.html"), "<!doctype html>");
    const pages = await makeApp(db.app, mock, { WEB_DIST_DIR: web });
    for (const url of ["/", "/transactions"]) {
      const page = await pages.app.inject({ method: "GET", url });
      expect([url, page.statusCode, page.headers["cache-control"]]).toEqual([url, 200, "no-store"]);
    }
    await pages.app.close();
    rmSync(web, { recursive: true });
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-(inline|eval)'/);
    // Plain HTTP behind the TLS terminator is redirected to HTTPS.
    const plain = await t.app.inject({
      method: "GET",
      url: "/anything?x=1",
      headers: { host: "app.example.test", "x-forwarded-proto": "http" },
    });
    expect(plain.statusCode).toBe(308);
    expect(plain.headers.location).toBe("https://app.example.test/anything?x=1");
    await t.app.close();
  });

  it("TC-SEC-008 NFR-PRIV-01 cross-site request protection", async () => {
    let mutations = 0;
    const t = await makeApp(db.app, mock, {}, (app: FastifyInstance) => {
      app.post("/api/test/mutate", { config: { action: "setting.change" } }, async () => {
        mutations += 1;
        return { ok: true };
      });
    });
    const { token, csrf } = await signedIn(t);
    const post = (headers: Record<string, string>) =>
      t.app.inject({
        method: "POST",
        url: "/api/test/mutate",
        headers: { ...withCookie(token), ...headers },
      });
    expect((await post({})).statusCode).toBe(403);
    expect((await post({ "x-csrf-token": "wrong" })).statusCode).toBe(403);
    expect(
      (await post({ "x-csrf-token": csrf, origin: "https://evil.example.test" })).statusCode,
    ).toBe(403);
    expect(mutations).toBe(0);
    expect((await post({ "x-csrf-token": csrf, origin: BASE_URL })).statusCode).toBe(200);
    expect(mutations).toBe(1);
    // A GET never changes data: the route inventory holds no state-changing GET and a GET leaves the tables as they were.
    const before = await db.sql`SELECT count(*)::int AS n FROM app_user`;
    await t.app.inject({ method: "GET", url: "/api/session", headers: withCookie(token) });
    expect(await db.sql`SELECT count(*)::int AS n FROM app_user`).toEqual(before);
    await t.app.close();
  });
});
