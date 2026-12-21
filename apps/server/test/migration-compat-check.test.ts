import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { allowEverything, type CommandDeps } from "../src/command/index.js";
import { loadLegacyHistory } from "../src/migration/history-load.js";
import { readLegacySheet } from "../src/migration/legacy-reader.js";
import { DIRECTION_EXPENSE_WORD as EXPENSE } from "../src/migration/vocabulary.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// M8-05 owner-run compatibility check (FR-MIG-07, D-057, D-085, ADR 0021 section 6): a dry run of the adoption
// engine on an export, with pass/fail and counts recorded. Synthetic data only; the legacy rows are loaded through
// the real migration loader and the export is an invented Cal-style file.

const OWNER = { sub: "sub-owner-805", email: "owner@example.test" };
const cal = {
  provider: "cal-style",
  kind: "card",
  header: { marker: "TxnDate" },
  dateFormat: "DD/MM/YYYY",
  columns: {
    date: "TxnDate",
    description: "Merchant",
    amount: "ChargeAmount",
    account: "CardLabel",
  },
};
const templates: Record<string, unknown> = { cal };
const HEADER = "id,date,amount,description,source,category,direction,flag,notes";
const FILE_HEAD = "TxnDate,Merchant,ChargeAmount,CardLabel";

let db: ThrowawayDb;
let mock: MockOidc;
let t: TestApp;
let owner: { cookie: string; csrf: string };
let deps: CommandDeps;
let actor = { userId: "" };
let seq = 0;

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
  actor = { userId: (await db.sql<{ id: string }[]>`SELECT id FROM app_user`)[0]?.id ?? "" };
  deps = { sql: db.sql, policy: allowEverything, now: () => new Date("2026-12-21T10:00:00Z") };
  const [food] = await db.sql<{ id: string }[]>`
    INSERT INTO category (name, kind) VALUES ('Food', 'expense') RETURNING id`;
  await db.sql`INSERT INTO category (name, kind, parent_id) VALUES
    ('Groceries', 'expense', ${food?.id ?? ""}), ('Pharmacy', 'expense', ${food?.id ?? ""})`;
  t = await makeApp(db.sql, mock, {}, undefined, { importTemplates: (p) => templates[p] });
  const result = await signIn(t, mock, OWNER, "10.0.0.1");
  const cookie = `__Host-session=${result.sessionToken ?? ""}`;
  const info = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
  owner = { cookie, csrf: (info.json() as { csrfToken: string }).csrfToken };
});
afterAll(async () => {
  await t?.app.close();
  await mock?.close();
  await db?.drop();
});

type Legacy = [date: string, amount: string, description: string, category: string];

/** A fresh Cal-style account holding the given legacy rows, loaded through the migration loader. */
async function accountWithLegacy(rows: readonly Legacy[]): Promise<string> {
  seq += 1;
  const key = `acct-${seq}`;
  const label = `Card ${seq}`;
  await db.sql`INSERT INTO account (key, provider_code, display_name) VALUES (${key}, 'cal', ${key})`;
  const lines = rows.map(
    ([date, amount, description, category]) =>
      `,${date},${amount},${description},${label},${category},${EXPENSE},,`,
  );
  const read = await readLegacySheet(Buffer.from([HEADER, ...lines].join("\n"), "utf8"), "csv");
  await loadLegacyHistory(deps, actor, { read, accounts: { [label]: { accountKey: key } } });
  return key;
}

const file = (...rows: [string, string, string][]): string =>
  [
    FILE_HEAD,
    ...rows.map(([date, description, amount]) => `${date},${description},${amount},CARD-A`),
  ].join("\n");

const check = (
  provider: string,
  account: string,
  body: string,
  headers: Record<string, string> = {},
) =>
  t.app.inject({
    method: "POST",
    url: `/api/migration/compat-check?provider=${provider}&account=${account}&ext=csv`,
    headers: {
      cookie: owner.cookie,
      "x-csrf-token": owner.csrf,
      "content-type": "application/octet-stream",
      ...headers,
    },
    payload: body,
  });

const ledgerState = async (account: string) =>
  db.sql<{ id: string; description: string; identity_status: string }[]>`
    SELECT t.id, t.description, t.identity_status FROM transaction t
    JOIN account a ON a.id = t.account_id WHERE a.key = ${account} ORDER BY t.id`;

const LEGACY: Legacy[] = [
  ["05/03/2026", "500.00", "Alpha Market", "Groceries"],
  ["29/03/2026", "60.00", "Gamma Pharmacy", "Pharmacy"],
];

describe("TC-MIG-027 owner-run compatibility check", { timeout: 120_000 }, () => {
  it("TC-MIG-027 a: rows equal by ID pass, the extra export row is reported as new, nothing is written", async () => {
    const account = await accountWithLegacy(LEGACY);
    const before = await ledgerState(account);
    const res = await check(
      "cal",
      account,
      file(
        ["05/03/2026", "Alpha Market", "500.00"],
        ["29/03/2026", "Gamma Pharmacy", "60.00"],
        ["12/03/2026", "Parking Iota", "41.00"],
      ),
    );
    expect(res.statusCode).toBe(200);
    const body = res.json<{
      passed: boolean;
      adoptionNeeded: boolean;
      counts: Record<string, number>;
      newRows: { description: string }[];
    }>();
    expect(body.passed).toBe(true);
    expect(body.adoptionNeeded).toBe(false);
    expect(body.counts).toEqual({
      matchedById: 2,
      looseA: 0,
      looseB: 0,
      ambiguousGroups: 0,
      newInExport: 1,
      missingFromExport: 0,
    });
    expect(body.newRows.map((r) => r.description)).toEqual(["Parking Iota"]);
    expect(await ledgerState(account)).toEqual(before);
  });

  it("b: reworded rows pass with adoption needed and create no duplicates", async () => {
    const account = await accountWithLegacy(LEGACY);
    const before = await ledgerState(account);
    const res = await check(
      "cal",
      account,
      file(
        ["05/03/2026", "Alpha Market Branch 3", "500.00"],
        ["29/03/2026", "GAMMA PHARMACY LTD", "60.00"],
      ),
    );
    const body = res.json<{
      passed: boolean;
      adoptionNeeded: boolean;
      counts: Record<string, number>;
      groups: { pairs: { legacy: { description: string } }[] }[];
    }>();
    expect(body).toMatchObject({ passed: true, adoptionNeeded: true });
    expect(body.counts).toMatchObject({ matchedById: 0, looseB: 2, missingFromExport: 0 });
    // The differing fields are for the screen only.
    expect(body.groups.flatMap((g) => g.pairs.map((p) => p.legacy.description))).toEqual([
      "Alpha Market",
      "Gamma Pharmacy",
    ]);
    expect(await ledgerState(account)).toEqual(before);
  });

  it("c: a migrated row in the export's range that nothing matches fails the check, as a count", async () => {
    const account = await accountWithLegacy([
      ...LEGACY,
      ["12/03/2026", "40.00", "Parking Iota", "Groceries"],
    ]);
    const res = await check(
      "cal",
      account,
      file(
        ["05/03/2026", "Alpha Market", "500.00"],
        ["29/03/2026", "Gamma Pharmacy", "60.00"],
        ["12/03/2026", "Parking Iota", "41.00"],
      ),
    );
    const body = res.json<{ passed: boolean; counts: Record<string, number> }>();
    expect(body.passed).toBe(false);
    expect(body.counts).toMatchObject({ matchedById: 2, newInExport: 1, missingFromExport: 1 });
  });

  it("d: the record holds pass/fail and counts only, and the status lists the latest per account", async () => {
    const account = await accountWithLegacy(LEGACY);
    await check("cal", account, file(["05/03/2026", "Alpha Market", "500.00"]));
    const records = await db.sql<{ passed: boolean; counts: Record<string, number> }[]>`
      SELECT c.passed, c.counts FROM migration_check c JOIN account a ON a.id = c.account_id
      WHERE a.key = ${account}`;
    expect(records).toHaveLength(1);
    expect(Object.keys(records[0]?.counts ?? {}).sort()).toEqual([
      "ambiguousGroups",
      "looseA",
      "looseB",
      "matchedById",
      "missingFromExport",
      "newInExport",
    ]);
    const audit = await db.sql<{ details: unknown }[]>`
      SELECT details FROM audit_entry WHERE action = 'migration.check' ORDER BY id DESC LIMIT 1`;
    expect(JSON.stringify(audit[0]?.details)).not.toMatch(/Alpha|500/);

    const status = await t.app.inject({
      method: "GET",
      url: "/api/migration/compat-checks",
      headers: { cookie: owner.cookie },
    });
    const list = status.json<{
      providers: {
        code: string;
        accounts: { key: string; latest: { passed: boolean } | null }[];
      }[];
    }>();
    // Only providers with a template are offered (Max and the M7 providers come when their template lands).
    expect(list.providers.map((p) => p.code)).toEqual(["cal"]);
    expect(list.providers[0]?.accounts.find((a) => a.key === account)?.latest).toMatchObject({
      passed: true,
    });
  });

  it("e: a provider without a template, the wrong account and a signed-out call are refused", async () => {
    const account = await accountWithLegacy(LEGACY);
    expect((await check("isracard", account, file())).statusCode).toBe(400);
    expect((await check("cal", "no-such-account", file())).statusCode).toBe(400);
    const signedOut = await t.app.inject({
      method: "POST",
      url: `/api/migration/compat-check?provider=cal&account=${account}&ext=csv`,
      headers: { "content-type": "application/octet-stream" },
      payload: file(),
    });
    expect(signedOut.statusCode).toBe(401);
  });

  it("TC-MIG-027 f: acceptance is refused while a latest check fails, then recorded once with the skipped accounts named", async () => {
    const gate = () =>
      t.app.inject({
        method: "GET",
        url: "/api/migration/acceptance",
        headers: { cookie: owner.cookie },
      });
    const accept = (
      headers: Record<string, string> = { cookie: owner.cookie, "x-csrf-token": owner.csrf },
    ) => t.app.inject({ method: "POST", url: "/api/migration/accept", headers });
    type Gate = {
      canAccept: boolean;
      accepted: { acceptedAt: string } | null;
      blocking: { key: string }[];
      unchecked: { key: string }[];
    };

    // Case c left its account with a failed latest check; the account of case e was never checked.
    const before = (await gate()).json<Gate>();
    expect(before.canAccept).toBe(false);
    expect(before.blocking.map((a) => a.key)).toEqual(["acct-3"]);
    expect(before.unchecked.map((a) => a.key)).toEqual(["acct-5"]);
    const refused = await accept();
    expect(refused.statusCode).toBe(409);
    expect(refused.json<{ error: { code: string } }>().error.code).toBe("compat_check_failed");
    expect(await db.sql`SELECT 1 FROM migration_acceptance`).toHaveLength(0);

    // A later passing check replaces the failed one: only the latest counts.
    t.clock.now = new Date(t.clock.now.getTime() + 60_000);
    const fixed = await check(
      "cal",
      "acct-3",
      file(
        ["05/03/2026", "Alpha Market", "500.00"],
        ["29/03/2026", "Gamma Pharmacy", "60.00"],
        ["12/03/2026", "Parking Iota", "40.00"],
      ),
    );
    expect(fixed.json<{ passed: boolean }>().passed).toBe(true);
    expect((await gate()).json<Gate>()).toMatchObject({ canAccept: true, blocking: [] });

    const ok = await accept();
    expect(ok.statusCode).toBe(200);
    expect(ok.json<Gate>().accepted).not.toBeNull();
    const again = await accept();
    expect(again.statusCode).toBe(200);
    const records = await db.sql<{ skipped: string[] }[]>`
      SELECT skipped_accounts AS skipped FROM migration_acceptance`;
    expect(records).toEqual([{ skipped: ["acct-5"] }]);
    const audit = await db.sql<{ details: unknown }[]>`
      SELECT details FROM audit_entry WHERE action = 'migration.accept'`;
    expect(audit).toHaveLength(1);
    expect(JSON.stringify(audit[0]?.details)).not.toMatch(/Alpha|500/);

    const signedOut = await accept({});
    expect(signedOut.statusCode).toBe(401);
  });
});
