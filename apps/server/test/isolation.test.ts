import { readFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Sql } from "../src/db/client.js";
import { readOwner } from "../src/db/owner.js";
import { DIRECTION_EXPENSE_WORD } from "../src/migration/vocabulary.js";
import { assertLimitedRole } from "../src/release/roles.js";
import { BASE_URL, makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// The wall between two users (ADR 0023): TC-PRIV-006, TC-PRIV-007 and TC-PRIV-008 of
// docs/qa/test-cases/audit-security-nfr.md. The application runs as `cflow_app`; invented data only.
const OWNER = { sub: "sub-owner-iso", email: "owner@example.test", name: "Owner" };
const SPOUSE = { sub: "sub-spouse-iso", email: "spouse@example.test", name: "Spouse" };
const FILE = readFileSync(
  new URL("../../../docs/qa/fixtures/imp-cal-a.csv", import.meta.url),
  "utf8",
);
const TEMPLATE = {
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
const LEDGER = [
  "account",
  "category",
  "rule",
  "setting",
  "import_batch",
  "transaction",
  "audit_entry",
  "migration_check",
  "migration_acceptance",
] as const;

interface Session {
  userId: string;
  cookie: string;
  csrf: string;
}
let mock: MockOidc;
let db: ThrowawayDb;
let t: TestApp;
let owner: Session;
let spouse: Session;

async function enter(identity: { sub: string; email: string; name: string }, ip: string) {
  const cookie = `__Host-session=${(await signIn(t, mock, identity, ip)).sessionToken ?? ""}`;
  const info = (
    await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } })
  ).json<{ user: { id: string }; csrfToken: string }>();
  return { userId: info.user.id, cookie, csrf: info.csrfToken };
}
type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
const call = (session: Session, method: Method, url: string, payload?: object | string) =>
  t.app.inject({
    method,
    url,
    headers: {
      cookie: session.cookie,
      "x-csrf-token": session.csrf,
      origin: BASE_URL,
      ...(typeof payload === "string" ? { "content-type": "application/octet-stream" } : {}),
    },
    ...(payload === undefined ? {} : { payload }),
  });
const json = async <T>(
  session: Session,
  method: Method,
  url: string,
  payload?: object | string,
) => {
  const res = await call(session, method, url, payload);
  expect(res.statusCode, `${method} ${url} ${res.body}`).toBeLessThan(300);
  return res.json<T>();
};

/** Imports the shared file as this user, through the routes of the import screen. */
async function importFile(session: Session, account: string) {
  const staged = await json<{ token: string }>(
    session,
    "POST",
    `/api/import/preview?provider=cal&account=${account}&ext=csv`,
    FILE,
  );
  return json<{ batchId: string; added: number; duplicate: number }>(
    session,
    "POST",
    "/api/import/commit",
    { token: staged.token, fileName: "shared-name.csv" },
  );
}

/** Every row of every ledger table of one owner, as text. */
async function rowsOf(ownerId: string): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {};
  for (const table of LEDGER) {
    const rows = await db.sql.unsafe<{ j: string }[]>(
      `SELECT to_jsonb(x)::text AS j FROM ${table} x WHERE owner_id = '${ownerId}' ORDER BY 1`,
    );
    out[table] = rows.map((row) => row.j);
  }
  return out;
}
const idsOf = async (ownerId: string) =>
  (
    await db.sql<{ id: string }[]>`
      SELECT id FROM transaction WHERE owner_id = ${ownerId} ORDER BY id`
  ).map((row) => row.id);

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email}), (${SPOUSE.email})`;
  t = await makeApp(db.app, mock, {}, undefined, {
    importTemplates: (provider) => (provider === "cal" ? TEMPLATE : undefined),
  });
  owner = await enter(OWNER, "10.0.0.1");
  spouse = await enter(SPOUSE, "10.0.0.2");
  // Both users have an account with the same key.
  for (const user of [owner, spouse])
    await db.sql`INSERT INTO account (owner_id, key, provider_code, display_name)
      VALUES (${user.userId}, 'card-a', 'cal', 'Card')`;
});
afterAll(async () => {
  await t?.app.close();
  await db?.drop();
  await mock?.close();
});

describe("the wall between two users", { timeout: 60_000 }, () => {
  it("TC-PRIV-006 NFR-PRIV-01#2 two users with the same account key import the same file and each has all of it", async () => {
    const [first, second] = await Promise.all([
      importFile(owner, "card-a"),
      importFile(spouse, "card-a"),
    ]);
    expect([first.added, first.duplicate, second.added, second.duplicate]).toEqual([8, 0, 8, 0]);
    const ids = await idsOf(owner.userId);
    expect(ids).toHaveLength(8);
    expect(await idsOf(spouse.userId)).toEqual(ids);

    // The owner works on two of their rows; the same ids of the spouse stay as imported.
    const one = encodeURIComponent(ids[0] ?? "");
    await json(owner, "PATCH", `/api/transactions/${one}/notes`, { notes: "mine" });
    await json(owner, "PATCH", `/api/transactions/${one}/classification`, { maaserFlag: true });
    const before = await rowsOf(owner.userId);
    const spouseRows = (await rowsOf(spouse.userId))["transaction"] ?? [];
    expect(spouseRows.join("\n")).not.toContain("mine");

    // The spouse imports the file again (all duplicates of their own rows), then undoes their import.
    const again = await importFile(spouse, "card-a");
    expect([again.added, again.duplicate]).toEqual([0, 8]);
    const { preview } = await json<{
      preview: { rowCount: number; modified: []; approved: []; effectiveDated: [] };
    }>(spouse, "GET", `/api/import/history/${second.batchId}/undo-preview`);
    await json(spouse, "POST", `/api/import/history/${second.batchId}/undo`, {
      confirm: {
        rows: preview.rowCount,
        modified: preview.modified.length,
        approved: preview.approved.length,
        effectiveDated: preview.effectiveDated.length,
      },
    });
    expect(await idsOf(spouse.userId)).toEqual([]);
    expect(await rowsOf(owner.userId)).toEqual(before);
  });

  it("TC-PRIV-007 NFR-PRIV-01#2 no route gives or changes another user's data", async () => {
    // The owner's data set: every text, name and id in it is recognisable, and one amount appears only here.
    const parent = await json<{ id: string }>(owner, "POST", "/api/categories", {
      name: "CANARY-PARENT",
      kind: "expense",
    });
    const sub = await json<{ id: string }>(owner, "POST", "/api/categories", {
      name: "CANARY-SUB",
      parentId: parent.id,
    });
    const other = await json<{ id: string }>(owner, "POST", "/api/categories", {
      name: "CANARY-OTHER",
      parentId: parent.id,
    });
    const rule = await json<{ id: string }>(owner, "POST", "/api/rules", {
      list: "expense",
      keyword: "canary-keyword",
      targetCategoryId: sub.id,
    });
    const [account] = await db.sql<{ id: string }[]>`
      INSERT INTO account (key, provider_code, display_name, source_identifiers)
      VALUES ('canary-key', 'cal', 'CANARY-ACCOUNT', ARRAY['CANARY-IDENT']) RETURNING id`;
    const [batch] = await db.sql<{ id: string }[]>`
      INSERT INTO import_batch (kind, provider_code, file_name, rows_added, committed_by)
      VALUES ('file', 'cal', 'CANARY-FILE-2.csv', 1, ${owner.userId}) RETURNING id`;
    const id = "canary-tx";
    await db.sql`INSERT INTO transaction (id, content_key, import_batch_id, account_id, original_date, direction,
        amount_minor, type, description, description_norm, category_id, classification_source, notes)
      VALUES (${id}, ${id}, ${batch?.id ?? ""}, ${account?.id ?? ""}, '2026-02-03', 'debit', 765432109, 'expense',
        'CANARY-SHOP', 'canary-shop', ${sub.id}, 'manual', 'CANARY-NOTE')`;
    await json(owner, "PATCH", `/api/transactions/${id}/classification`, {
      categoryId: other.id,
      reason: "CANARY-REASON",
    });
    const [entry] = await db.sql<{ id: string }[]>`
      SELECT id::text FROM audit_entry WHERE entity_id = ${id} ORDER BY id DESC LIMIT 1`;
    const staged = await json<{ token: string }>(
      owner,
      "POST",
      "/api/import/preview?provider=cal&account=card-a&ext=csv",
      FILE,
    );
    // The spouse has a small data set of their own, so an answer is not empty for the wrong reason.
    await importFile(spouse, "card-a");
    const [mine] = await db.sql<{ id: string }[]>`
      SELECT id FROM category WHERE owner_id = ${spouse.userId} AND reserved_key = 'internal_transfer'`;

    // Every route of the inventory, with the owner's ids wherever it takes one, and the answer the spouse gets.
    const spec = encodeURIComponent(
      JSON.stringify({ filters: [{ column: "account", op: "in", values: [account?.id ?? ""] }] }),
    );
    const batchSpec = encodeURIComponent(
      JSON.stringify({ filters: [{ column: "import", op: "in", values: [batch?.id ?? ""] }] }),
    );
    const scope = { kind: "selection", ids: [id] };
    const file = (text: string) => ({ ext: "csv", data: Buffer.from(text).toString("base64") });
    const rules = {
      expenseRules: file("keyword,category,flag\nmine,Mine,"),
      incomeRules: file("keyword,category,flag"),
      mapping: file("sub,parent\nMine,Own"),
    };
    const dataSheet = file(
      `id,date,amount,description,source,category,direction,flag,notes\n,05/01/2026,1.00,x,S,Mine,${DIRECTION_EXPENSE_WORD},,`,
    );
    const attempts: Record<string, [number, string, (object | string)?][]> = {
      "GET /api/session": [[200, "/api/session"]],
      "GET /api/backup/status": [[200, "/api/backup/status"]],
      "GET /api/backup/download": [[200, "/api/backup/download"]],
      "GET /api/views/:view/rows": [
        [200, "/api/views/ledger/rows"],
        [200, `/api/views/ledger/rows?spec=${spec}`],
        [200, `/api/views/ledger/rows?spec=${batchSpec}`],
        [200, "/api/views/history/rows"],
      ],
      "GET /api/views/:view/totals": [[200, "/api/views/ledger/totals"]],
      "GET /api/views/:view/groups": [
        [200, `/api/views/ledger/groups?spec=${encodeURIComponent('{"groupBy":"category"}')}`],
      ],
      "GET /api/views/:view/values": [[200, "/api/views/ledger/values?column=category"]],
      "GET /api/dashboard/summary": [[200, "/api/dashboard/summary"]],
      "GET /api/dashboard/categories": [[200, "/api/dashboard/categories"]],
      "GET /api/dashboard/matrix": [[200, "/api/dashboard/matrix"]],
      "GET /api/charity": [[200, "/api/charity"]],
      "GET /api/charity/rows": [[200, "/api/charity/rows?period=2026-02&figure=flagged_income"]],
      "GET /api/categories": [[200, "/api/categories"]],
      "GET /api/categories/preview": [
        [404, `/api/categories/preview?op=cancel&id=${sub.id}&target=${other.id}`],
      ],
      "GET /api/categories/:id/history": [[200, `/api/categories/${sub.id}/history`]],
      "POST /api/categories": [[404, "/api/categories", { name: "Mine", parentId: parent.id }]],
      "PATCH /api/categories/:id": [[404, `/api/categories/${sub.id}`, { name: "Taken" }]],
      "POST /api/categories/:id/reparent": [
        [404, `/api/categories/${sub.id}/reparent`, { newParentId: parent.id, confirm: true }],
      ],
      "POST /api/categories/:id/cancel": [
        [404, `/api/categories/${sub.id}/cancel`, { replacementId: other.id, confirm: true }],
      ],
      "POST /api/categories/:id/reactivate": [
        [404, `/api/categories/${sub.id}/reactivate`, { confirm: true }],
      ],
      "DELETE /api/categories/:id": [[404, `/api/categories/${other.id}`, { confirm: true }]],
      "GET /api/rules": [[200, "/api/rules?list=expense"]],
      "GET /api/rules/order": [[200, "/api/rules/order?list=expense"]],
      "GET /api/rules/match-count": [
        [200, "/api/rules/match-count?list=expense&keyword=canary-shop"],
      ],
      "GET /api/rules/:id/history": [[200, `/api/rules/${rule.id}/history`]],
      "POST /api/rules": [
        [404, "/api/rules", { list: "expense", keyword: "mine", targetCategoryId: sub.id }],
      ],
      "PATCH /api/rules/:id": [[404, `/api/rules/${rule.id}`, { keyword: "taken" }]],
      "POST /api/rules/:id/move": [
        [404, `/api/rules/${rule.id}/move`, { position: 1, confirm: true }],
      ],
      "DELETE /api/rules/:id": [[404, `/api/rules/${rule.id}`, { confirm: true }]],
      "POST /api/rules/reapply/preview": [[404, "/api/rules/reapply/preview", { scope }]],
      "POST /api/rules/reapply": [
        [404, "/api/rules/reapply", { scope, confirm: true, expectedCount: 1 }],
      ],
      "POST /api/migration/rules/preview": [[200, "/api/migration/rules/preview", rules]],
      "POST /api/migration/rules/apply": [[200, "/api/migration/rules/apply", rules]],
      "GET /api/migration/options": [[200, "/api/migration/options"]],
      "GET /api/migration/status": [[200, "/api/migration/status"]],
      "POST /api/migration/history/preview": [
        [200, "/api/migration/history/preview", { dataSheet }],
      ],
      "POST /api/migration/history/load": [
        [
          409,
          "/api/migration/history/load",
          { dataSheet, accounts: { S: { accountKey: "canary-key" } }, categoryAliases: {} },
        ],
      ],
      "POST /api/approval/approve/preview": [[404, "/api/approval/approve/preview", { scope }]],
      "POST /api/approval/approve": [[404, "/api/approval/approve", { scope, confirm: true }]],
      "POST /api/approval/unapprove/preview": [[404, "/api/approval/unapprove/preview", { scope }]],
      "POST /api/approval/unapprove": [[404, "/api/approval/unapprove", { scope, confirm: true }]],
      "PATCH /api/transactions/:id/classification": [
        [404, `/api/transactions/${id}/classification`, { categoryId: mine?.id ?? "" }],
      ],
      "POST /api/transactions/classification": [
        [
          404,
          "/api/transactions/classification",
          { ids: [id], categoryId: mine?.id ?? "", confirm: true },
        ],
      ],
      "PATCH /api/transactions/:id/notes": [
        [404, `/api/transactions/${id}/notes`, { notes: "taken" }],
      ],
      "POST /api/transactions/:id/clear-manual-mark": [
        [404, `/api/transactions/${id}/clear-manual-mark`, {}],
      ],
      "GET /api/transactions/:id/history": [[200, `/api/transactions/${id}/history`]],
      "POST /api/transactions/:id/restore": [
        [404, `/api/transactions/${id}/restore`, { entryId: entry?.id ?? "", field: "category" }],
      ],
      "GET /api/templates": [[200, "/api/templates"]],
      "GET /api/templates/:provider": [[200, "/api/templates/cal"]],
      "POST /api/templates/validate": [[200, "/api/templates/validate", { template: TEMPLATE }]],
      "POST /api/templates/test": [
        [
          200,
          "/api/templates/test",
          { template: TEMPLATE, ext: "csv", sample: Buffer.from(FILE).toString("base64") },
        ],
      ],
      "GET /api/migration/acceptance": [[200, "/api/migration/acceptance"]],
      "POST /api/migration/accept": [[409, "/api/migration/accept", {}]],
      "GET /api/settings": [[200, "/api/settings"]],
      "PATCH /api/settings": [[200, "/api/settings", { language: "en" }]],
      "GET /api/accounts": [[200, "/api/accounts"]],
      // The new account opens in the sender's own data set (the owner's rows are compared below).
      "POST /api/accounts": [[201, "/api/accounts", { provider: "cal", name: "My card" }]],
      "PATCH /api/accounts/:id": [[404, `/api/accounts/${account?.id ?? ""}`, { name: "Taken" }]],
      "PUT /api/accounts/:id/opening-balance": [
        [404, `/api/accounts/${account?.id ?? ""}/opening-balance`, { openingBalance: "1.00" }],
      ],
      "GET /api/import/history/:id": [[404, `/api/import/history/${batch?.id ?? ""}`]],
      "GET /api/import/history/:id/undo-preview": [
        [404, `/api/import/history/${batch?.id ?? ""}/undo-preview`],
      ],
      "POST /api/import/history/:id/undo": [
        [
          404,
          `/api/import/history/${batch?.id ?? ""}/undo`,
          { confirm: { rows: 1, modified: 1, approved: 0, effectiveDated: 0 } },
        ],
      ],
      "GET /api/settings/extra-percentage": [[200, "/api/settings/extra-percentage"]],
      "GET /api/settings/extra-percentage/preview": [
        [200, "/api/settings/extra-percentage/preview?percent=5"],
      ],
      "PUT /api/settings/extra-percentage": [
        [200, "/api/settings/extra-percentage", { percent: "5", from: "10", acknowledged: true }],
      ],
      "GET /api/migration/compat-checks": [[200, "/api/migration/compat-checks"]],
      "POST /api/migration/compat-check": [
        [400, "/api/migration/compat-check?provider=cal&account=canary-key&ext=csv", FILE],
      ],
      "GET /api/import/options": [[200, "/api/import/options"]],
      "POST /api/import/preview": [
        [400, "/api/import/preview?provider=cal&account=canary-key&ext=csv", FILE],
      ],
      "POST /api/import/commit": [[404, "/api/import/commit", { token: staged.token }]],
      "GET /api/import/preview/:token": [[404, `/api/import/preview/${staged.token}`]],
      "DELETE /api/import/preview/:token": [[404, `/api/import/preview/${staged.token}`]],
    };
    // Routes that hold no ledger data: signing in and out, the health check, the backup trigger (its own token)
    // and the user list (who may manage whom is TC-AUTH-007).
    const noLedger = [
      "GET /health",
      "GET /api/auth/google/start",
      "GET /api/auth/google/callback",
      "POST /api/auth/logout",
      "POST /jobs/backup",
      "GET /api/users",
      "POST /api/users",
      "DELETE /api/users/:id",
      "POST /api/users/:id/reset",
      "POST /api/users/:id/sessions/revoke",
    ];
    const inventory = t.app.routeInventory.filter((entry) => !entry.startsWith("HEAD "));
    expect([...Object.keys(attempts), ...noLedger].sort()).toEqual([...inventory].sort());

    const before = await rowsOf(owner.userId);
    // What must never reach the spouse: the invented texts, the amount in both spellings, and every id.
    const secret = [
      "canary",
      "765432109",
      "7654321.09",
      "7,654,321.09",
      ...[parent.id, sub.id, other.id, rule.id, account?.id ?? "", batch?.id ?? ""],
    ];
    const text = (body: Buffer, isZip: boolean): string =>
      isZip
        ? Object.values(unzipSync(new Uint8Array(body)))
            .map((part) => strFromU8(part))
            .join("\n")
        : body.toString("utf8");
    const wrong: string[] = [];
    for (const [route, requests] of Object.entries(attempts)) {
      for (const [status, url, payload] of requests) {
        const method = route.split(" ")[0] as Method;
        const res = await call(spouse, method, url, payload);
        const zip = String(res.headers["content-type"]).includes("zip");
        const body = text(res.rawPayload, zip).toLowerCase();
        if (res.statusCode !== status)
          wrong.push(`${route}: ${res.statusCode} instead of ${status} ${zip ? "" : res.body}`);
        for (const word of secret) if (body.includes(word)) wrong.push(`${route}: shows ${word}`);
      }
    }
    expect(wrong).toEqual([]);
    expect(await rowsOf(owner.userId)).toEqual(before);
    // The same requests by the owner do find the data: the attempts were real.
    expect((await call(owner, "GET", `/api/import/history/${batch?.id ?? ""}`)).statusCode).toBe(
      200,
    );
    expect((await call(owner, "GET", "/api/views/ledger/rows")).body).toContain("CANARY-SHOP");
    expect((await call(owner, "GET", `/api/import/preview/${staged.token}`)).statusCode).toBe(200);
  });

  it("TC-PRIV-008 NFR-PRIV-01#3 the database refuses other owners' rows to the application", async () => {
    // Every ledger table and the view, as the server's role: the open data set only, and nothing without one.
    const relations = [...LEDGER, "category_resolved"];
    const count = (sql: Sql, relation: string) =>
      sql
        .unsafe<{ n: number }[]>(`SELECT count(*)::int AS n FROM ${relation}`)
        .then((r) => r[0]?.n);
    for (const table of ["migration_check", "migration_acceptance"])
      expect(await count(db.sql, table), table).toBe(0);
    const [batch] = await db.sql<{ id: string }[]>`SELECT id FROM import_batch
      WHERE owner_id = ${owner.userId} LIMIT 1`;
    await db.sql`INSERT INTO migration_check (account_id, passed, counts, checked_by, checked_at)
      SELECT id, true, '{}'::jsonb, ${owner.userId}, now() FROM account WHERE owner_id = ${owner.userId} LIMIT 1`;
    await db.sql`INSERT INTO migration_acceptance (batch_id, accepted_by, accepted_at)
      VALUES (${batch?.id ?? ""}, ${owner.userId}, now())`;
    for (const relation of relations) {
      expect(await count(db.app, relation), `${relation} without an owner`).toBe(0);
      const seen = await readOwner(db.app, owner.userId, (sql) => count(sql, relation));
      expect(seen, relation).toBeGreaterThan(0);
      if (relation === "category_resolved") continue;
      const [real] = await db.sql.unsafe<{ n: number }[]>(
        `SELECT count(*)::int AS n FROM ${relation} WHERE owner_id = '${owner.userId}'`,
      );
      expect(seen, relation).toBe(real?.n);
      const foreign = await readOwner(db.app, spouse.userId, (sql) =>
        sql.unsafe(`SELECT 1 FROM ${relation} WHERE owner_id <> '${spouse.userId}'`),
      );
      expect(foreign, relation).toHaveLength(0);
    }

    // A write for another owner is refused; a write without an open data set too.
    const asSpouse = (statement: string) =>
      db.app.begin(async (tx) => {
        await tx`SELECT set_config('cflow.owner_id', ${spouse.userId}, true)`;
        return tx.unsafe(statement);
      });
    await expect(
      asSpouse(`INSERT INTO account (owner_id, key, provider_code, display_name)
        VALUES ('${owner.userId}', 'planted', 'cal', 'Planted')`),
    ).rejects.toThrow(/row-level security/);
    await expect(asSpouse(`UPDATE account SET owner_id = '${owner.userId}'`)).rejects.toThrow(
      /owner of a row never changes|row-level security/,
    );
    expect(
      (await asSpouse(`UPDATE account SET display_name = 'x' WHERE owner_id = '${owner.userId}'`))
        .count,
    ).toBe(0);
    await expect(
      db.app`INSERT INTO account (key, provider_code, display_name) VALUES ('nobody', 'cal', 'Nobody')`,
    ).rejects.toThrow(/null value|row-level security/);

    // A row that points at another owner's row is refused even for the role that owns the tables.
    const foreignKeys = [
      `INSERT INTO rule (owner_id, list, position, keyword, keyword_norm, target_category_id)
        SELECT '${spouse.userId}', 'expense', 99, 'x', 'x', id FROM category
        WHERE owner_id = '${owner.userId}' AND reserved_key = 'charity'`,
      `INSERT INTO category (owner_id, name, kind, parent_id)
        SELECT '${spouse.userId}', 'x', 'expense', id FROM category
        WHERE owner_id = '${owner.userId}' AND parent_id IS NULL AND kind = 'expense' LIMIT 1`,
      ...["import_batch_id", "account_id", "category_id"].map(
        (
          column,
        ) => `INSERT INTO transaction (owner_id, id, content_key, import_batch_id, account_id,
            original_date, direction, amount_minor, type, description, description_norm, category_id,
            classification_source)
          SELECT '${spouse.userId}', 'planted', 'planted',
            (SELECT id FROM import_batch WHERE status = 'committed' AND owner_id = '${column === "import_batch_id" ? owner.userId : spouse.userId}' LIMIT 1),
            (SELECT id FROM account WHERE owner_id = '${column === "account_id" ? owner.userId : spouse.userId}' LIMIT 1),
            '2026-01-01', 'debit', 1, 'expense', 'x', 'x',
            (SELECT id FROM category WHERE reserved_key = 'charity' AND owner_id = '${column === "category_id" ? owner.userId : spouse.userId}'),
            'manual'`,
      ),
    ];
    for (const statement of foreignKeys)
      await expect(db.sql.unsafe(statement), statement).rejects.toThrow(
        /foreign key|the target of a rule is a sub category/,
      );

    // Every table with an owner is protected; a new one without a policy fails here.
    const tables = await db.sql<{ name: string; secured: boolean; policies: string[] }[]>`
      SELECT c.relname AS name, c.relrowsecurity AS secured,
        ARRAY(SELECT polname::text FROM pg_policy WHERE polrelid = c.oid ORDER BY 1) AS policies
      FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'owner_id'
      WHERE c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace ORDER BY 1`;
    expect(tables.map((row) => ({ ...row }))).toEqual(
      [...LEDGER].sort().map((name) => ({
        name,
        secured: true,
        policies: ["open_data_set", "whole_backup"],
      })),
    );
    // A table without an owner is on this list on purpose.
    const common = await db.sql<{ name: string }[]>`
      SELECT c.relname AS name FROM pg_class c
      WHERE c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace AND NOT EXISTS (
        SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'owner_id') ORDER BY 1`;
    expect(common.map((row) => row.name)).toEqual([
      "app_user",
      "auth_session",
      "backup_run",
      "gate_record",
      "provider",
      "schema_migrations",
    ]);

    // The server starts in production only as a role that the policies limit.
    await expect(assertLimitedRole(db.app)).resolves.toBeUndefined();
    await expect(assertLimitedRole(db.sql)).rejects.toThrow(/must sign in as cflow_app/);
  });
});
