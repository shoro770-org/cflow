import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";
import { loadCore } from "./support/ds-core.js";

// M6-03: language, direction and account opening balances over HTTP. Synthetic data only.
const OWNER = { sub: "sub-owner-631", email: "owner@example.test" };
const SPOUSE = { sub: "sub-spouse-632", email: "spouse@example.test" };

let mock: MockOidc;
let db: ThrowawayDb;
let t: TestApp;
const sessions: Record<string, { cookie: string; csrf: string }> = {};

async function enter(app: TestApp, identity: { sub: string; email: string }) {
  const cookie = `__Host-session=${(await signIn(app, mock, identity)).sessionToken ?? ""}`;
  const info = await app.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
  return { cookie, csrf: (info.json() as { csrfToken: string }).csrfToken };
}
const call = (
  who: string,
  method: "GET" | "PATCH" | "PUT",
  url: string,
  payload?: object,
  app: TestApp = t,
) =>
  app.app.inject({
    method,
    url,
    headers: {
      cookie: sessions[who]?.cookie ?? "",
      "x-csrf-token": sessions[who]?.csrf ?? "",
      origin: "http://app.example.test",
    },
    ...(payload === undefined ? {} : { payload }),
  });

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email}), (${SPOUSE.email})`;
  await loadCore(db.sql);
  t = await makeApp(db.app, mock);
  sessions.owner = await enter(t, OWNER);
  sessions.spouse = await enter(t, SPOUSE);
});
afterAll(async () => {
  await t?.app.close();
  await db?.drop();
  await mock?.close();
});

const auditOf = async (action: string) =>
  db.sql<{ entity_id: string; changes: { old: unknown; new: unknown }[] }[]>`
    SELECT entity_id, changes FROM audit_entry WHERE action = ${action} ORDER BY id`;

describe("settings", () => {
  it("TC-MGT-004 FR-MGT-04#1 FR-SET-05 FR-SET-06 settings and opening balances persist, audited, for the user who set them", async () => {
    // A fresh store is seeded: Hebrew, direction auto, every opening balance 0.00.
    expect((await call("owner", "GET", "/api/settings")).json()).toEqual({
      language: "he",
      direction: "auto",
    });
    const list = async (who: string) =>
      (
        (await call(who, "GET", "/api/accounts")).json() as {
          accounts: { id: string; name: string; openingBalance: string }[];
        }
      ).accounts;
    const before = await list("owner");
    expect(before.length).toBeGreaterThan(1);
    expect(before.every((a) => a.openingBalance === "0.00")).toBe(true);

    // Direct requests that break a rule are refused: no change, no audit entry.
    const first = before[0]?.id ?? "";
    for (const payload of [
      { language: "fr" },
      { direction: "up" },
      {},
      { language: "qps" },
    ] as object[])
      expect((await call("owner", "PATCH", "/api/settings", payload)).statusCode).toBe(400);
    for (const value of ["100000000.00", "-100000000.00", "1.234", "abc", ""])
      expect(
        (
          await call("owner", "PUT", `/api/accounts/${first}/opening-balance`, {
            openingBalance: value,
          })
        ).statusCode,
      ).toBe(400);
    expect(
      (await call("owner", "PUT", `/api/accounts/${first}/opening-balance`, { openingBalance: 5 }))
        .statusCode,
    ).toBe(400);
    expect(
      (
        await call(
          "owner",
          "PUT",
          "/api/accounts/00000000-0000-4000-8000-000000000000/opening-balance",
          {
            openingBalance: "1.00",
          },
        )
      ).statusCode,
    ).toBe(404);
    expect((await auditOf("setting.change")).length).toBe(0);
    expect((await auditOf("account.set_opening_balance")).length).toBe(0);

    // Edge values are accepted: the limit and an overdraft.
    for (const [index, value] of ["5000.00", "99999999.99", "-500.00"].entries()) {
      const id = before[index]?.id ?? "";
      expect(
        (
          await call("owner", "PUT", `/api/accounts/${id}/opening-balance`, {
            openingBalance: value,
          })
        ).statusCode,
      ).toBe(200);
    }
    // Change language and direction, then a no-op that leaves no entry.
    expect(
      (await call("owner", "PATCH", "/api/settings", { language: "en", direction: "rtl" })).json(),
    ).toEqual({ language: "en", direction: "rtl" });
    await call("owner", "PATCH", "/api/settings", { language: "en" });
    const settingAudit = await auditOf("setting.change");
    expect(settingAudit.map((e) => [e.entity_id, e.changes[0]])).toEqual([
      ["ui_language", { field: "value", old: "he", new: "en" }],
      ["ui_direction", { field: "value", old: "auto", new: "rtl" }],
    ]);
    const accountAudit = await auditOf("account.set_opening_balance");
    expect(accountAudit.length).toBe(3);
    expect(accountAudit[0]?.changes[0]).toEqual({
      field: "opening_balance_minor",
      old: "0",
      new: "500000",
    });

    // A restart (a new app on the same store) reads the same values. The settings are the user's own (D-136): the
    // other user still has the defaults and no account.
    await t.app.close();
    t = await makeApp(db.app, mock);
    sessions.spouse = await enter(t, SPOUSE);
    sessions.owner = await enter(t, OWNER);
    expect((await call("spouse", "GET", "/api/settings")).json()).toEqual({
      language: "he",
      direction: "auto",
    });
    expect(await list("spouse")).toEqual([]);
    expect((await call("owner", "GET", "/api/settings")).json()).toEqual({
      language: "en",
      direction: "rtl",
    });
    const after = await list("owner");
    expect(after.map((a) => a.openingBalance).slice(0, 3)).toEqual([
      "5000.00",
      "99999999.99",
      "-500.00",
    ]);
    // Editable again; the last change time is shown.
    await call("owner", "PUT", `/api/accounts/${first}/opening-balance`, {
      openingBalance: "300.00",
    });
    const edited = (await list("owner")).find((a) => a.id === first);
    expect(edited?.openingBalance).toBe("300.00");
    expect(
      (
        (await call("owner", "GET", "/api/accounts")).json() as {
          accounts: { changedAt: string | null }[];
        }
      ).accounts.find((_, i) => i === 0)?.changedAt,
    ).not.toBeNull();
  });

  it("TC-SET-007 FR-SET-06#4 opening balances never alter totals, categories or the charity base", async () => {
    const figures = async () => {
      const [totals] = await db.sql<{ rows: string; amount: string; categories: string }[]>`
        SELECT count(*)::text AS rows, coalesce(sum(amount_minor), 0)::text AS amount,
               coalesce(string_agg(DISTINCT category_id::text, ','), '') AS categories
        FROM transaction`;
      const response = await call("owner", "GET", "/api/dashboard/summary?spec=%7B%7D");
      expect(response.statusCode).toBe(200);
      const summary = response.body;
      const settings = await db.sql`SELECT key, value FROM setting
        WHERE key IN ('extra_percentage_hundredths', 'opening_charity_balance_minor') ORDER BY key`;
      return { totals, summary, settings };
    };
    const before = await figures();
    const accounts = (
      (await call("owner", "GET", "/api/accounts")).json() as { accounts: { id: string }[] }
    ).accounts;
    for (const [i, account] of accounts.entries())
      await call("owner", "PUT", `/api/accounts/${account.id}/opening-balance`, {
        openingBalance: `${(i + 1) * 1000}.50`,
      });
    expect(await figures()).toEqual(before);
  });
});
