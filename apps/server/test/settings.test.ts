import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, MAIN_USER_ID, type ThrowawayDb } from "./support/test-db.js";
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
  method: "GET" | "PATCH" | "POST" | "PUT",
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
  t = await makeApp(db.app, mock, {}, undefined, { importTemplates: () => undefined });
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
      charityTracking: "on",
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
    ).toEqual({ language: "en", direction: "rtl", charityTracking: "on" });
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
    t = await makeApp(db.app, mock, {}, undefined, { importTemplates: () => undefined });
    sessions.spouse = await enter(t, SPOUSE);
    sessions.owner = await enter(t, OWNER);
    expect((await call("spouse", "GET", "/api/settings")).json()).toEqual({
      language: "he",
      direction: "auto",
      charityTracking: "ask",
    });
    expect(await list("spouse")).toEqual([]);
    expect((await call("owner", "GET", "/api/settings")).json()).toEqual({
      language: "en",
      direction: "rtl",
      charityTracking: "on",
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

  it("TC-SET-010 FR-SET-07#1 FR-SET-07#2 charity tracking is asked for a new user and changes no figure of an existing one", async () => {
    const tracking = async (who: string) =>
      ((await call(who, "GET", "/api/settings")).json() as { charityTracking: string })
        .charityTracking;
    const inSession = async (who: string) =>
      ((await call(who, "GET", "/api/session")).json() as { charityTracking: string })
        .charityTracking;
    const extra = async (who: string) =>
      ((await call(who, "GET", "/api/settings/extra-percentage")).json() as { percent: string })
        .percent;
    const choose = async (who: string, charityTracking: unknown) =>
      (await call(who, "PATCH", "/api/settings", { charityTracking })).statusCode;
    const figures = async () => {
      const month = await call("owner", "GET", "/api/charity");
      expect(month.statusCode).toBe(200);
      const rows = await db.sql`SELECT id, maaser_flag, category_id FROM transaction ORDER BY id`;
      const settings = await db.sql`SELECT owner_id, key, value FROM setting
        WHERE key NOT IN ('charity_tracking') ORDER BY owner_id, key`;
      return { month: month.body, rows, settings };
    };
    const before = await figures();
    const audits = (await auditOf("setting.change")).length;
    expect(await tracking("owner")).toBe("on");
    expect(await tracking("spouse")).toBe("ask");
    expect([await inSession("owner"), await inSession("spouse")]).toEqual(["on", "ask"]);
    // The extra percentage on top of ma'aser is an option: a new user starts without it.
    expect([await extra("owner"), await extra("spouse")]).toEqual(["10", "0"]);

    // "ask" is the state before an answer, not an answer.
    for (const value of ["ask", "yes", true, null])
      expect(await choose("spouse", value), String(value)).toBe(400);
    expect(await choose("spouse", "off")).toBe(200);
    expect(await choose("spouse", "off")).toBe(200);
    expect(await tracking("spouse")).toBe("off");
    expect(await tracking("owner")).toBe("on");
    expect([await inSession("owner"), await inSession("spouse")]).toEqual(["on", "off"]);

    // Off and on again: the same transactions, flags, settings and charity figures all along.
    expect(await choose("owner", "off")).toBe(200);
    expect(await figures()).toEqual(before);
    expect(await choose("owner", "on")).toBe(200);
    expect(await figures()).toEqual(before);
    const entries = (await auditOf("setting.change")).slice(audits);
    expect(entries.map((e) => [e.entity_id, e.changes[0]?.old, e.changes[0]?.new])).toEqual([
      ["charity_tracking", "ask", "off"],
      ["charity_tracking", "on", "off"],
      ["charity_tracking", "off", "on"],
    ]);
  });

  it("TC-MGT-012 FR-MGT-07#2 FR-MGT-07#4 a user adds, renames and switches off an account or card, audited, in their own data set", async () => {
    const add = async (who: string, payload: object) => {
      const response = await call(who, "POST", "/api/accounts", payload);
      const body = response.json() as {
        account?: { id: string; key: string; name: string; provider: string };
        error?: { code: string };
      };
      return { status: response.statusCode, account: body.account, code: body.error?.code };
    };
    const rows = () =>
      db.sql`SELECT id, owner_id, key, provider_code, display_name, opening_balance_minor, active, source_identifiers
             FROM account ORDER BY owner_id, key`;
    const before = await rows();

    // What breaks a rule is refused, with its own code: no account and no audit entry.
    for (const [code, payload] of [
      ["invalid_request", { name: "My card" }],
      ["invalid_request", { provider: "cal" }],
      ["name_invalid", { provider: "cal", name: " \u200F " }],
      ["name_invalid", { provider: "cal", name: "x".repeat(61) }],
      ["name_invalid", { provider: "cal", name: "My\u0007card" }],
      ["name_invalid", { provider: "cal", name: "My\u0000card" }],
      ["provider_unknown", { provider: "nobody", name: "My card" }],
      ["provider_unknown", { provider: "cal\u0000", name: "My card" }],
      ["provider_unknown", { provider: "amex", name: "Only old rows have this provider" }],
      ["balance_invalid", { provider: "cal", name: "My card", openingBalance: "1.234" }],
      ["balance_invalid", { provider: "cal", name: "My card", openingBalance: "100000000.00" }],
      ["balance_invalid", { provider: "cal", name: "My card", openingBalance: 5 }],
    ] as const)
      expect(await add("spouse", payload), JSON.stringify(payload)).toMatchObject({
        status: 400,
        code,
      });
    // A card or account number, whatever stands between its digits and in whatever script they are.
    const NUMBERS = [
      "Card 0000000",
      "0000-0000-0000",
      "0 0 0 0 0 0",
      "0000 - 0000 - 0000 - 0000",
      "0000.0000.0000.0000",
      "0000_0000",
      "0000\u20130000",
      "0000\u05BE0000",
      "000/00000",
      "000\u200F000",
      "\u0660\u0661\u0662\u0663\u0664\u0665",
      "\uFF10\uFF11\uFF12\uFF13\uFF14\uFF15",
      "\u2460\u2461\u2462\u2463\u2464\u2465",
    ];
    for (const name of NUMBERS)
      expect(await add("spouse", { provider: "cal", name }), name).toMatchObject({
        status: 400,
        code: "name_has_number",
      });
    expect(await rows()).toEqual(before);
    expect(await auditOf("account.create")).toEqual([]);

    // The key is made by the server, counts per provider and skips the ones in use; each user has their own.
    const first = await add("spouse", { provider: "cal", name: "  \u200EMy   card\u200F " });
    expect(first).toMatchObject({
      status: 201,
      account: { key: "cal-1", name: "My card", provider: "cal" },
    });
    expect(
      (await add("spouse", { provider: "discount", name: "Bank 24", openingBalance: "-500.00" }))
        .account?.key,
    ).toBe("discount-1");
    expect((await add("spouse", { provider: "cal", name: "MY CARD" })).code).toBe("name_taken");
    const together = await Promise.all(
      ["Second", "Third"].map((name) => add("spouse", { provider: "cal", name })),
    );
    expect(together.map((a) => a.account?.key).sort()).toEqual(["cal-2", "cal-3"]);
    // The same nickname twice at the same moment, at the edge of what is allowed: one is opened.
    const edge = {
      provider: "max",
      name: `12345 ${"x".repeat(54)}`,
      openingBalance: "99999999.99",
    };
    const twins = await Promise.all([add("spouse", edge), add("spouse", edge)]);
    expect(twins.map((a) => a.code ?? a.account?.key).sort()).toEqual(["max-1", "name_taken"]);
    const taken = new Set(before.map((r) => String(r.key)));
    const mine = await add("owner", { provider: "cal", name: "My card" });
    expect(mine.status).toBe(201);
    expect(taken.has(mine.account?.key ?? "")).toBe(false);

    // The list shows them to their owner only, and the history holds what was entered.
    const names = async (who: string) =>
      (
        (await call(who, "GET", "/api/accounts")).json() as {
          accounts: { name: string; openingBalance: string }[];
        }
      ).accounts.map((a) => `${a.name} ${a.openingBalance}`);
    expect(await names("spouse")).toEqual([
      `${edge.name} 99999999.99`,
      "Bank 24 -500.00",
      "My card 0.00",
      "Second 0.00",
      "Third 0.00",
    ]);
    expect(await names("owner")).not.toContain("Bank 24 -500.00");
    const audit = await auditOf("account.create");
    expect(audit).toHaveLength(6);
    expect(audit[0]).toEqual({
      entity_id: first.account?.id,
      changes: [
        { field: "provider_code", old: null, new: "cal" },
        { field: "display_name", old: null, new: "My card" },
        { field: "opening_balance_minor", old: null, new: "0" },
      ],
    });

    // A mistake can be corrected: the nickname, by the same rules, and an account that should not be there.
    const id = first.account?.id ?? "";
    const change = async (who: string, payload: object, of = id) => {
      const response = await call(who, "PATCH", `/api/accounts/${of}`, payload);
      return response.statusCode === 200
        ? 200
        : (response.json() as { error: { code: string } }).error.code;
    };
    const unchanged = await rows();
    for (const [code, payload, of] of [
      ["invalid_request", {}],
      ["invalid_request", { active: "no" }],
      ["name_invalid", { name: "" }],
      ["name_has_number", { name: NUMBERS[4] }],
      ["name_taken", { name: "SECOND" }],
      ["not_found", { name: "Mine" }, "%00"],
      ["not_found", { name: "Mine" }, MAIN_USER_ID],
    ] as [string, object, string?][])
      expect(await change("spouse", payload, of), code).toBe(code);
    expect(await change("owner", { name: "Mine", active: false })).toBe("not_found");
    expect(await rows()).toEqual(unchanged);
    expect(await auditOf("account.change")).toEqual([]);

    const offered = async () =>
      (
        (await call("spouse", "GET", "/api/import/options")).json() as {
          accounts: { key: string }[];
        }
      ).accounts.map((a) => a.key);
    expect(await change("spouse", { name: "MY card" })).toBe(200);
    expect(await change("spouse", { name: "MY card" })).toBe(200);
    expect(await offered()).toContain("cal-1");
    expect(await change("spouse", { active: false })).toBe(200);
    // Switched off, it takes no new file but stays on the list with its key and company.
    expect(await offered()).not.toContain("cal-1");
    expect(await names("spouse")).toContain("MY card 0.00");
    expect(await rows()).toEqual(
      unchanged.map((r) => (r.id === id ? { ...r, display_name: "MY card", active: false } : r)),
    );
    expect(await change("spouse", { active: true })).toBe(200);
    expect(await offered()).toContain("cal-1");
    expect((await auditOf("account.change")).map((e) => [e.entity_id, e.changes])).toEqual([
      [id, [{ field: "display_name", old: "My card", new: "MY card" }]],
      [id, [{ field: "active", old: true, new: false }]],
      [id, [{ field: "active", old: false, new: true }]],
    ]);

    // One user cannot open accounts without end.
    await db.sql`INSERT INTO account (owner_id, key, provider_code, display_name)
      SELECT (SELECT owner_id FROM account WHERE id = ${id}), 'many-' || n, 'cal', 'Many ' || n
      FROM generate_series(1, 95) n`;
    expect((await add("spouse", { provider: "cal", name: "One more" })).code).toBe(
      "too_many_accounts",
    );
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
