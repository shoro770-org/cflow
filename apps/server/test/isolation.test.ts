import { readFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
import { afterEach, beforeAll, afterAll, describe, expect, it } from "vitest";
import { CHARITY_DRILL_FIGURES } from "@cflow/contracts";
import type { Sql } from "../src/db/client.js";
import { readOwner, setOwner } from "../src/db/owner.js";
import { DIRECTION_EXPENSE_WORD } from "../src/migration/vocabulary.js";
import { assertLimitedRole } from "../src/release/roles.js";
import { BASE_URL, makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// The wall between two users (ADR 0023): TC-PRIV-006, TC-PRIV-007 and TC-PRIV-008 of
// docs/qa/test-cases/audit-security-nfr.md. The application runs as `cflow_app`; invented data only. Every test has
// a database of its own, so none needs what another one left behind.
const OWNER = { sub: "sub-owner-iso", email: "canary@example.test", name: "Canary Person" };
const OTHER = { sub: "sub-other-iso", email: "other@example.test", name: "Other Person" };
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
/** The user whose data must not be reached, and the signed-in user who tries. */
let owner: Session;
let other: Session;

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

/** Stages the shared file as this user, for the account that both users call `card-a`. */
const stageFile = (session: Session) =>
  json<{ token: string }>(
    session,
    "POST",
    "/api/import/preview?provider=cal&account=card-a&ext=csv",
    FILE,
  );

/** Imports the shared file as this user, through the routes of the import screen. */
async function importFile(session: Session) {
  const { token } = await stageFile(session);
  return json<{ batchId: string; added: number; duplicate: number }>(
    session,
    "POST",
    "/api/import/commit",
    { token, fileName: "shared-name.csv" },
  );
}

/** Every row of every ledger table of one owner, as text. */
async function rowsOf(ownerId: string): Promise<Record<string, string[]>> {
  const tables = await Promise.all(
    LEDGER.map((table) =>
      db.sql.unsafe<{ j: string }[]>(
        `SELECT to_jsonb(x)::text AS j FROM ${table} x WHERE owner_id = '${ownerId}' ORDER BY 1`,
      ),
    ),
  );
  return Object.fromEntries(LEDGER.map((table, i) => [table, (tables[i] ?? []).map((r) => r.j)]));
}
const idsOf = async (ownerId: string) =>
  (
    await db.sql<{ id: string }[]>`
      SELECT id FROM transaction WHERE owner_id = ${ownerId} ORDER BY id`
  ).map((row) => row.id);

/** The ids of a user's items, known before the items exist. */
const itemsOf = (n: number, word: string) => {
  const id = (k: number) => `${n}0000000-0000-4000-8000-0000000000${k}`;
  return {
    parent: id(10),
    sub: id(11),
    second: id(12),
    income: id(13),
    salary: id(14),
    commonParent: id(15),
    common: id(16),
    cancelled: id(17),
    rule: id(20),
    account: id(30),
    cardA: id(31),
    batch: id(40),
    migration: id(41),
    tx: `${word}-tx`,
    legacy: `t1_${String(n).repeat(32)}`,
  };
};
const OWNERS = itemsOf(1, "canary");
const OTHERS = itemsOf(2, "own");
/** Two users can hold the same transaction id: it is made from the file (ADR 0013). */
const SHARED_TX = "shared-tx";

/**
 * A data set with something in every ledger table (the three of the history migration only with `migration`). Every
 * name and text of it holds `word`, and every amount is a multiple of `unit`, so the sums of two users differ too.
 */
async function seed(
  session: Session,
  items: ReturnType<typeof itemsOf>,
  word: string,
  unit: number,
  options: { migration: boolean },
) {
  await db.sql.begin(async (tx) => {
    await setOwner(tx, session.userId);
    const category = (
      id: string,
      name: string,
      kind: string,
      parent: string | null,
      replacement: string | null = null,
    ) => tx`INSERT INTO category (id, name, kind, parent_id, status, replacement_id, cancelled_at)
        VALUES (${id}, ${name}, ${kind}, ${parent}, ${replacement === null ? "active" : "cancelled"}, ${replacement},
          ${replacement === null ? null : tx`now()`})`;
    await category(items.parent, `${word}-parent`, "expense", null);
    await category(items.sub, `${word}-sub`, "expense", items.parent);
    await category(items.second, `${word}-second`, "expense", items.parent);
    await category(items.cancelled, `${word}-cancelled`, "expense", items.parent, items.sub);
    await category(items.income, `${word}-income`, "income", null);
    await category(items.salary, `${word}-salary`, "income", items.income);
    await tx`INSERT INTO rule (id, list, position, keyword, keyword_norm, target_category_id)
      VALUES (${items.rule}, 'expense', 3, ${`${word}-rule`}, ${`${word}-rule`}, ${items.sub})`;
    await tx`INSERT INTO account (id, key, provider_code, display_name, source_identifiers, opening_balance_minor)
      VALUES (${items.account}, ${`${word}-key`}, 'cal', ${`${word}-account`}, ARRAY[${`${word}-ident`}], ${unit})`;
    await tx`INSERT INTO import_batch (id, kind, provider_code, file_name, rows_added, committed_by)
      VALUES (${items.batch}, 'file', 'cal', ${`${word}-file.csv`}, 6, ${session.userId})`;
    const row = (
      id: string,
      units: number,
      direction: string,
      type: string,
      category: string,
      more: { flag?: boolean; rule?: string } = {},
    ) => tx`INSERT INTO transaction (id, content_key, import_batch_id, account_id, original_date, direction,
        amount_minor, type, description, description_norm, category_id, classification_source, notes, maaser_flag,
        classified_rule_id)
      VALUES (${id}, ${id}, ${items.batch}, ${items.account}, '2026-02-03', ${direction}, ${units * unit}, ${type},
        ${`${word}-shop ${id}`}, ${`${word}-shop ${id}`}, ${category},
        ${more.rule === undefined ? "manual" : "rule"}, ${`${word}-note`},
        ${more.flag ?? false}, ${more.rule ?? null})`;
    const reserved = async (key: string) =>
      (
        await tx<{ id: string }[]>`SELECT id FROM category
          WHERE reserved_key = ${key} AND owner_id = ${session.userId}`
      )[0]?.id ?? "";
    await row(items.tx, 1, "debit", "expense", items.sub);
    await row(SHARED_TX, 2, "debit", "expense", items.sub);
    await row(`${word}-income`, 30, "credit", "income", items.salary, { flag: true });
    await row(`${word}-gift`, 4, "debit", "expense", await reserved("charity"));
    await row(`${word}-open`, 5, "debit", "expense", await reserved("unclassified"), {
      rule: items.rule,
    });
    await row(`${word}-cost`, 7, "debit", "expense", items.sub, { flag: true });
    await row(`${word}-moved`, 6, "debit", "expense", await reserved("internal_transfer"));
    if (!options.migration) return;
    // Names that the other user's rule table and history file use too: whether they exist is an answer as well.
    await category(items.commonParent, "Own", "expense", null);
    await category(items.common, "Mine", "expense", items.commonParent);
    await tx`INSERT INTO import_batch (id, kind, rows_added, committed_by, report)
      VALUES (${items.migration}, 'migration', 7, ${session.userId}, ${tx.json({ note: `${word}-report` })})`;
    // A migrated row that the shared file also holds: the import offers its owner to join the two (ADR 0021).
    await tx`INSERT INTO transaction (id, content_key, identity_status, import_batch_id, account_id, original_date,
        direction, amount_minor, type, description, description_norm, category_id, classification_source)
      VALUES (${items.legacy}, ${items.legacy}, 'legacy', ${items.migration}, ${items.cardA}, '2026-03-05', 'debit',
        42050, 'expense', ${`${word}-legacy`}, ${`${word}-legacy`}, ${items.sub}, 'migrated')`;
    await tx`INSERT INTO migration_check (account_id, passed, counts, checked_by, checked_at)
      VALUES (${items.account}, true, '{}'::jsonb, ${session.userId}, now())`;
    await tx`INSERT INTO migration_acceptance (batch_id, accepted_by, accepted_at)
      VALUES (${items.migration}, ${session.userId}, now())`;
  });
  // Changes through the application, for the history: of a category, a rule and two transactions.
  const reason = `${word}-reason`;
  await json(session, "PATCH", `/api/categories/${items.second}`, { name: `${word}-2nd`, reason });
  await json(session, "PATCH", `/api/rules/${items.rule}`, { keyword: `${word}-shop`, reason });
  for (const id of [items.tx, SHARED_TX])
    await json(session, "PATCH", `/api/transactions/${id}/classification`, {
      categoryId: items.second,
      reason,
    });
}

beforeAll(async () => {
  mock = await startMockOidc();
});
afterAll(async () => {
  await mock?.close();
});

/** A new database with the two users signed in. The first user of a database is its operator. */
async function start(operator: "owner" | "other" = "owner") {
  db = await createThrowawayDb();
  for (const user of operator === "owner" ? [OWNER, OTHER] : [OTHER, OWNER])
    await db.sql`INSERT INTO app_user (email) VALUES (${user.email})`;
  t = await makeApp(db.app, mock, {}, undefined, {
    importTemplates: (provider) => (provider === "cal" ? TEMPLATE : undefined),
  });
  owner = await enter(OWNER, "10.0.0.1");
  other = await enter(OTHER, "10.0.0.2");
  // Both users have an account with the same key.
  for (const [user, id] of [
    [owner, OWNERS.cardA],
    [other, OTHERS.cardA],
  ] as const)
    await db.sql`INSERT INTO account (owner_id, id, key, provider_code, display_name)
      VALUES (${user.userId}, ${id}, 'card-a', 'cal', 'Card')`;
}
afterEach(async () => {
  await t?.app.close();
  await db?.drop();
});

describe("the wall between two users", { timeout: 60_000 }, () => {
  it("TC-PRIV-006 NFR-PRIV-01#2 two users with the same account key import the same file and each has all of it", async () => {
    await start();
    const [first, second] = await Promise.all([importFile(owner), importFile(other)]);
    expect([first.added, first.duplicate, second.added, second.duplicate]).toEqual([8, 0, 8, 0]);
    const ids = await idsOf(owner.userId);
    expect(ids).toHaveLength(8);
    expect(await idsOf(other.userId)).toEqual(ids);

    // The owner works on two of their rows; the same ids of the other user stay as imported.
    const one = encodeURIComponent(ids[0] ?? "");
    await json(owner, "PATCH", `/api/transactions/${one}/notes`, { notes: "mine" });
    await json(owner, "PATCH", `/api/transactions/${one}/classification`, { maaserFlag: true });
    const before = await rowsOf(owner.userId);
    const otherRows = (await rowsOf(other.userId))["transaction"] ?? [];
    expect(otherRows.join("\n")).not.toContain("mine");

    // The other user imports the file again (all duplicates of their own rows), then undoes their import.
    const again = await importFile(other);
    expect([again.added, again.duplicate]).toEqual([0, 8]);
    const { preview } = await json<{
      preview: { rowCount: number; modified: []; approved: []; effectiveDated: [] };
    }>(other, "GET", `/api/import/history/${second.batchId}/undo-preview`);
    await json(other, "POST", `/api/import/history/${second.batchId}/undo`, {
      confirm: {
        rows: preview.rowCount,
        modified: preview.modified.length,
        approved: preview.approved.length,
        effectiveDated: preview.effectiveDated.length,
      },
    });
    expect(await idsOf(other.userId)).toEqual([]);
    expect(await rowsOf(owner.userId)).toEqual(before);
  });

  /** The answer that a request gets: a status, and for a refusal also the error code. */
  type Expected = 200 | 201 | `4${string}`;
  type Attempt = [answer: Expected, url: string, payload?: object | string];

  /**
   * Every route of the inventory that reads or changes a data set, with the owner's ids wherever it takes one. Where a
   * route takes two, also the test user's own item together with the owner's: there only the second id can refuse.
   * The ids that a run makes up (an upload token, a history entry) are empty while the owner has no data yet.
   */
  const attemptsWith = (late: {
    token: string;
    entry: string;
    ownToken: string;
    /** The extra percentage that the trying user has now. */
    extra: string;
  }): Record<string, Attempt[]> => {
    const { parent, sub, second, cancelled, rule, account, batch, tx } = OWNERS;
    const own = OTHERS;
    const specOf = (spec: object) => encodeURIComponent(JSON.stringify(spec));
    const only = (column: string, id: string) =>
      specOf({ filters: [{ column, op: "in", values: [id] }] });
    const selection = { kind: "selection", ids: [tx] };
    const mixed = { kind: "selection", ids: [own.tx, tx] };
    const ofBatch = { kind: "batch", batchId: batch };
    const february = { kind: "period", from: "2026-02-01", to: "2026-02-28" };
    // By id the owner's rows are not found; a whole period or everything is the test user's own period or ledger.
    const approval = (url: string, more: object = {}): Attempt[] => [
      ...[selection, mixed, ofBatch].map((scope): Attempt => [
        "404 not_found",
        url,
        { scope, ...more },
      ]),
      [200, url, { scope: february, ...more }],
    ];
    const reapply = (url: string, more: object = {}): Attempt[] => [
      ...[selection, mixed].map((scope): Attempt => ["404 not_found", url, { scope, ...more }]),
      [200, url, { scope: { kind: "all" }, ...more }],
    ];
    const file = (text: string) => ({ ext: "csv", data: Buffer.from(text).toString("base64") });
    // The owner has the category "Mine", the test user does not: only the owner's preview finds it.
    const rules = {
      expenseRules: file("keyword,category,flag\nmine,Mine,"),
      incomeRules: file("keyword,category,flag"),
      mapping: file("sub,parent\nMine,Own"),
    };
    const dataSheet = file(
      `id,date,amount,description,source,category,direction,flag,notes\n,05/01/2026,1.00,x,S,Mine,${DIRECTION_EXPENSE_WORD},,`,
    );
    const foreignTarget = { categoryId: second };
    return {
      "GET /api/session": [[200, "/api/session"]],
      "GET /api/backup/status": [[200, "/api/backup/status"]],
      "GET /api/backup/download": [[200, "/api/backup/download"]],
      "GET /api/views/:view/rows": [
        [200, "/api/views/ledger/rows"],
        [200, `/api/views/ledger/rows?spec=${only("account", account)}`],
        [200, `/api/views/ledger/rows?spec=${only("import", batch)}`],
        [200, "/api/views/history/rows"],
      ],
      "GET /api/views/:view/totals": [
        [200, "/api/views/ledger/totals"],
        [200, `/api/views/ledger/totals?spec=${only("category", second)}`],
      ],
      "GET /api/views/:view/groups": [
        [200, `/api/views/ledger/groups?spec=${specOf({ groupBy: "category" })}`],
      ],
      "GET /api/views/:view/values": [[200, "/api/views/ledger/values?column=category"]],
      "GET /api/dashboard/summary": [[200, "/api/dashboard/summary"]],
      "GET /api/dashboard/categories": [
        [200, "/api/dashboard/categories"],
        [200, `/api/dashboard/categories?parent=${parent}`],
      ],
      "GET /api/dashboard/matrix": [[200, "/api/dashboard/matrix"]],
      "GET /api/charity": [[200, "/api/charity"]],
      "GET /api/charity/rows": CHARITY_DRILL_FIGURES.map((figure) => [
        200,
        `/api/charity/rows?period=2026-02&figure=${figure}`,
      ]),
      "GET /api/categories": [[200, "/api/categories"]],
      "GET /api/categories/preview": [
        ["404 not_found", `/api/categories/preview?op=cancel&id=${sub}&target=${second}`],
        ["404 not_found", `/api/categories/preview?op=cancel&id=${own.sub}&target=${second}`],
        ["404 not_found", `/api/categories/preview?op=reparent&id=${own.sub}&target=${parent}`],
        ["404 not_found", `/api/categories/preview?op=reactivate&id=${cancelled}`],
      ],
      "GET /api/categories/:id/history": [[200, `/api/categories/${second}/history`]],
      "POST /api/categories": [
        ["404 not_found", "/api/categories", { name: "Mine", parentId: parent }],
      ],
      "PATCH /api/categories/:id": [["404 not_found", `/api/categories/${sub}`, { name: "Taken" }]],
      "POST /api/categories/:id/reparent": [
        [
          "404 not_found",
          `/api/categories/${sub}/reparent`,
          { newParentId: parent, confirm: true },
        ],
        [
          "404 not_found",
          `/api/categories/${own.sub}/reparent`,
          { newParentId: parent, confirm: true },
        ],
      ],
      "POST /api/categories/:id/cancel": [
        [
          "404 not_found",
          `/api/categories/${sub}/cancel`,
          { replacementId: second, confirm: true },
        ],
        [
          "404 not_found",
          `/api/categories/${own.sub}/cancel`,
          { replacementId: second, confirm: true },
        ],
      ],
      "POST /api/categories/:id/reactivate": [
        ["404 not_found", `/api/categories/${cancelled}/reactivate`, { confirm: true }],
      ],
      "DELETE /api/categories/:id": [
        ["404 not_found", `/api/categories/${OWNERS.common}`, { confirm: true }],
      ],
      "GET /api/rules": [
        [200, "/api/rules?list=expense"],
        [200, `/api/rules?categoryId=${sub}`],
      ],
      "GET /api/rules/order": [[200, "/api/rules/order?list=expense"]],
      "GET /api/rules/match-count": [
        [200, "/api/rules/match-count?list=expense&keyword=canary-shop&position=9"],
        [200, `/api/rules/match-count?list=expense&keyword=shop&exceptId=${tx}`],
      ],
      "GET /api/rules/:id/history": [[200, `/api/rules/${rule}/history`]],
      "POST /api/rules": [
        [
          "404 category_not_found",
          "/api/rules",
          { list: "expense", keyword: "mine", targetCategoryId: sub },
        ],
      ],
      "PATCH /api/rules/:id": [
        ["404 not_found", `/api/rules/${rule}`, { keyword: "taken" }],
        ["404 category_not_found", `/api/rules/${own.rule}`, { targetCategoryId: sub }],
      ],
      "POST /api/rules/:id/move": [
        ["404 not_found", `/api/rules/${rule}/move`, { position: 1, confirm: true }],
      ],
      "DELETE /api/rules/:id": [["404 not_found", `/api/rules/${rule}`, { confirm: true }]],
      "POST /api/rules/reapply/preview": reapply("/api/rules/reapply/preview"),
      "POST /api/rules/reapply": reapply("/api/rules/reapply", { confirm: true, expectedCount: 1 }),
      "POST /api/migration/rules/preview": [[200, "/api/migration/rules/preview", rules]],
      "POST /api/migration/rules/apply": [[200, "/api/migration/rules/apply", rules]],
      "GET /api/migration/options": [[200, "/api/migration/options"]],
      "GET /api/migration/status": [[200, "/api/migration/status"]],
      "POST /api/migration/history/preview": [
        [200, "/api/migration/history/preview", { dataSheet }],
      ],
      "POST /api/migration/history/load": [
        [
          "409 account_unusable",
          "/api/migration/history/load",
          { dataSheet, accounts: { S: { accountKey: "canary-key" } }, categoryAliases: {} },
        ],
      ],
      "POST /api/approval/approve/preview": approval("/api/approval/approve/preview"),
      "POST /api/approval/approve": approval("/api/approval/approve", { confirm: true }),
      "POST /api/approval/unapprove/preview": approval("/api/approval/unapprove/preview"),
      "POST /api/approval/unapprove": approval("/api/approval/unapprove", { confirm: true }),
      "PATCH /api/transactions/:id/classification": [
        ["404 not_found", `/api/transactions/${tx}/classification`, { categoryId: own.sub }],
        ["404 category_not_found", `/api/transactions/${own.tx}/classification`, foreignTarget],
        ["404 category_not_found", `/api/transactions/${SHARED_TX}/classification`, foreignTarget],
      ],
      "POST /api/transactions/classification": [
        [
          "404 not_found",
          "/api/transactions/classification",
          { ids: [tx], categoryId: own.sub, confirm: true },
        ],
        [
          "404 not_found",
          "/api/transactions/classification",
          { ids: [own.tx, tx], categoryId: own.sub, confirm: true },
        ],
        [
          "404 category_not_found",
          "/api/transactions/classification",
          { ids: [own.tx], ...foreignTarget, confirm: true },
        ],
      ],
      "PATCH /api/transactions/:id/notes": [
        ["404 not_found", `/api/transactions/${tx}/notes`, { notes: "taken" }],
      ],
      "POST /api/transactions/:id/clear-manual-mark": [
        ["404 not_found", `/api/transactions/${tx}/clear-manual-mark`, {}],
      ],
      "GET /api/transactions/:id/history": [
        [200, `/api/transactions/${tx}/history`],
        [200, `/api/transactions/${SHARED_TX}/history`],
      ],
      "POST /api/transactions/:id/restore": [
        [
          "404 not_found",
          `/api/transactions/${tx}/restore`,
          { entryId: late.entry, field: "category" },
        ],
        // Both users have a transaction with this id: only the wall around the history refuses the owner's entry.
        [
          "404 entry_not_found",
          `/api/transactions/${SHARED_TX}/restore`,
          { entryId: late.entry, field: "category" },
        ],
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
      "POST /api/migration/accept": [["409 no_migration", "/api/migration/accept", {}]],
      "GET /api/settings": [[200, "/api/settings"]],
      "PATCH /api/settings": [[200, "/api/settings", { language: "en" }]],
      "GET /api/accounts": [[200, "/api/accounts"]],
      "POST /api/accounts": [[201, "/api/accounts", { provider: "cal", name: "My card" }]],
      "PATCH /api/accounts/:id": [["404 not_found", `/api/accounts/${account}`, { name: "Taken" }]],
      "PUT /api/accounts/:id/opening-balance": [
        ["404 not_found", `/api/accounts/${account}/opening-balance`, { openingBalance: "1.00" }],
      ],
      "GET /api/import/history/:id": [["404 not_found", `/api/import/history/${batch}`]],
      "GET /api/import/history/:id/undo-preview": [
        ["404 not_found", `/api/import/history/${batch}/undo-preview`],
      ],
      "POST /api/import/history/:id/undo": [
        [
          "404 not_found",
          `/api/import/history/${batch}/undo`,
          { confirm: { rows: 6, modified: 6, approved: 0, effectiveDated: 0 } },
        ],
      ],
      "GET /api/settings/extra-percentage": [[200, "/api/settings/extra-percentage"]],
      "GET /api/settings/extra-percentage/preview": [
        [200, "/api/settings/extra-percentage/preview?percent=5"],
      ],
      "PUT /api/settings/extra-percentage": [
        [
          200,
          "/api/settings/extra-percentage",
          { percent: "5", from: late.extra, acknowledged: true },
        ],
      ],
      "GET /api/migration/compat-checks": [[200, "/api/migration/compat-checks"]],
      "POST /api/migration/compat-check": [
        [
          "400 invalid_request",
          "/api/migration/compat-check?provider=cal&account=canary-key&ext=csv",
          FILE,
        ],
      ],
      "GET /api/import/options": [[200, "/api/import/options"]],
      "POST /api/import/preview": [
        [
          "400 invalid_request",
          "/api/import/preview?provider=cal&account=canary-key&ext=csv",
          FILE,
        ],
        // Their own account: the owner's row of the same day and amount is not offered as the same transaction.
        [200, "/api/import/preview?provider=cal&account=card-a&ext=csv", FILE],
      ],
      "POST /api/import/commit": [
        ["404 expired", "/api/import/commit", { token: late.token }],
        [
          "409 adoption_changed",
          "/api/import/commit",
          { token: late.ownToken, adoptions: [{ line: 2, legacyId: OWNERS.legacy }] },
        ],
      ],
      "GET /api/import/preview/:token": [["404 expired", `/api/import/preview/${late.token}`]],
      "DELETE /api/import/preview/:token": [["404 expired", `/api/import/preview/${late.token}`]],
    };
  };

  /** Routes that are not tried here, each with the reason. A route that reads or changes a data set never goes here. */
  const NOT_TRIED: Record<string, string> = {
    "GET /health": "says only that the server is up",
    "GET /api/auth/google/start": "before a sign-in there is no data set",
    "GET /api/auth/google/callback": "before a sign-in there is no data set",
    "POST /api/auth/logout": "ends the caller's own session",
    "POST /jobs/backup":
      "needs the token of the scheduler, a session does not open it (TC-BAK-001)",
    "POST /api/migration/step":
      "takes no id and stores nothing: it writes the caller's own step to the log (TC-SEC-010)",
    "GET /api/users": "who may see and manage whom is TC-AUTH-007",
    "POST /api/users": "TC-AUTH-007",
    "DELETE /api/users/:id": "TC-AUTH-007",
    "POST /api/users/:id/reset": "TC-AUTH-007",
    "POST /api/users/:id/sessions/revoke": "TC-AUTH-007",
  };
  /** POST routes that change nothing: they are compared like the GET routes. */
  const ANSWERS_ONLY = [
    "POST /api/rules/reapply/preview",
    "POST /api/migration/rules/preview",
    "POST /api/migration/history/preview",
    "POST /api/approval/approve/preview",
    "POST /api/approval/unapprove/preview",
    "POST /api/templates/validate",
    "POST /api/templates/test",
    "POST /api/import/preview",
  ];
  const isRead = (route: string) => route.startsWith("GET ") || ANSWERS_ONLY.includes(route);
  /** Routes whose answer is the same for every user: they read the provider templates or the sent file only. */
  const SAME_FOR_ALL = [
    "GET /api/templates",
    "GET /api/templates/:provider",
    "POST /api/templates/validate",
    "POST /api/templates/test",
  ];

  interface Answer {
    route: string;
    url: string;
    /** The request also names an item of the test user. */
    mixed: boolean;
    expected: Expected;
    got: number | string;
    /** The body as text without what differs in every answer: a request id, an upload token. */
    text: string;
  }

  async function send(session: Session, route: string, attempt: Attempt): Promise<Answer> {
    const [expected, url, payload] = attempt;
    const res = await call(session, route.split(" ")[0] as Method, url, payload);
    let text = res.body;
    let got: number | string = res.statusCode;
    if (String(res.headers["content-type"]).includes("zip")) {
      // The copy, without the user's own earlier downloads and the checksums that change with them.
      text = Object.entries(unzipSync(new Uint8Array(res.rawPayload)))
        .filter(([name]) => name !== "manifest.json")
        .map(([name, bytes]) => `${name}\n${strFromU8(bytes)}`)
        .join("\n")
        .split("\n")
        .filter((line) => !(line.includes("backup.download") && line.includes(session.userId)))
        .join("\n");
    } else {
      const { token } = res.json<{ token?: string }>();
      if (token !== undefined) await call(session, "DELETE", `/api/import/preview/${token}`);
      const code = /^\{"error":\{"code":"(\w+)"/.exec(text)?.[1];
      if (code !== undefined && typeof expected === "string") got = `${res.statusCode} ${code}`;
      text = text.replace(/"(correlationId|token)":"[^"]*"/g, '"$1":""');
    }
    const mixed = /own-|20000000-/.test(JSON.stringify([url, payload]));
    return { route, url, mixed, expected, got, text };
  }

  /** The answers to every read, in the order of the list. */
  async function readAll(session: Session, attempts: Record<string, Attempt[]>): Promise<Answer[]> {
    const answers: Answer[] = [];
    for (const [route, requests] of Object.entries(attempts))
      if (isRead(route))
        for (const attempt of requests) answers.push(await send(session, route, attempt));
    return answers;
  }

  it.each([
    ["a member", "owner"],
    ["the operator", "other"],
  ] as const)(
    "TC-PRIV-007 NFR-PRIV-01#2 no route gives or changes another user's data: %s tries",
    async (_who, operator) => {
      await start(operator);
      await seed(other, OTHERS, "own", 101, { migration: false });
      await json(other, "PATCH", "/api/settings", { direction: "rtl" });
      expect((await call(other, "GET", "/api/backup/download")).statusCode).toBe(200);
      // First with an owner who has no data: what the test user sees then is all they may ever see.
      // The main user of before the release keeps 10; a new user starts at 0 (D-147).
      const [ownersExtra, extra] = operator === "owner" ? ["10", "0"] : ["0", "10"];
      const nothing = { token: "", entry: "", ownToken: "", extra };
      const without = await readAll(other, attemptsWith({ ...nothing, token: "x".repeat(43) }));

      await seed(owner, OWNERS, "canary", 10_000_019, { migration: true });
      await json(owner, "PATCH", "/api/settings", { language: "en", direction: "ltr" });
      await json(owner, "PUT", "/api/settings/extra-percentage", {
        percent: "25",
        from: ownersExtra,
        acknowledged: true,
      });
      await json(owner, "POST", "/api/approval/approve", {
        scope: { kind: "single", id: "canary-moved" },
        confirm: true,
      });
      const at = t.clock.now;
      t.clock.now = new Date(at.getTime() + 5 * 60_000);
      expect((await call(owner, "GET", "/api/backup/download")).statusCode).toBe(200);
      t.clock.now = at;
      const { token } = await stageFile(owner);
      const { token: ownToken } = await stageFile(other);
      const [entry] = await db.sql<{ id: string }[]>`SELECT id::text FROM audit_entry
        WHERE owner_id = ${owner.userId} AND entity_type = 'transaction' AND entity_id = ${SHARED_TX}`;
      const attempts = attemptsWith({ token, ownToken, entry: entry?.id ?? "", extra });
      const inventory = t.app.routeInventory.filter((route) => !route.startsWith("HEAD "));
      expect([...Object.keys(attempts), ...Object.keys(NOT_TRIED)].sort()).toEqual(
        [...inventory].sort(),
      );

      // Every read: the same answer as before the owner had data. That covers names and ids, and also sums, counts
      // and settings, which hold nothing that a search could recognise.
      const unread = await rowsOf(owner.userId);
      const reads = await readAll(other, attempts);
      expect(reads.filter(({ got, expected }) => got !== expected)).toEqual([]);
      expect(
        reads.filter((answer, index) => answer.text !== without[index]?.text).map((a) => a.url),
      ).toEqual([]);
      expect(await rowsOf(owner.userId)).toEqual(unread);
      // The owner gets another answer to the same requests: each of them could have shown something. A request that
      // also names an item of the test user is refused for the owner too.
      const owners = await readAll(owner, attempts);
      expect(
        owners
          .filter((answer, index) => answer.text === reads[index]?.text && !answer.mixed)
          .map((answer) => answer.route),
      ).toEqual(SAME_FOR_ALL);

      // Every change, the refused ones first: they change nothing for either user. The others change the test user's
      // own data only. No answer holds a name, a text, an id or an amount of the owner.
      const secret = [
        "canary",
        OWNERS.parent.slice(0, -2),
        owner.userId,
        ...["10000019", "100000.19", "100,000.19"],
      ];
      const changes = Object.entries(attempts)
        .filter(([route]) => !isRead(route))
        .flatMap(([route, requests]) => requests.map((attempt) => ({ route, attempt })));
      const refused = changes.filter(({ attempt: [answer] }) => typeof answer === "string");
      const allowed = changes.filter((change) => !refused.includes(change));
      const before = await rowsOf(owner.userId);
      const own = await rowsOf(other.userId);
      for (const { route, attempt } of [...refused, ...allowed]) {
        const { url, expected, got, text } = await send(other, route, attempt);
        expect(got, `${url} ${text}`).toBe(expected);
        for (const word of secret) expect(text.toLowerCase(), url).not.toContain(word);
        if (typeof expected === "string") expect(await rowsOf(other.userId), url).toEqual(own);
        expect(await rowsOf(owner.userId), url).toEqual(before);
      }
      expect((await call(owner, "GET", `/api/import/preview/${token}`)).statusCode).toBe(200);
    },
  );

  it("TC-PRIV-008 NFR-PRIV-01#3 the database refuses other owners' rows to the application", async () => {
    await start();
    await seed(owner, OWNERS, "canary", 10_000_019, { migration: true });
    await seed(other, OTHERS, "own", 101, { migration: true });

    // Every table with an owner is protected by the same two policies; a new one without them fails here.
    const mine = "(owner_id = ( SELECT cflow_owner() AS cflow_owner))";
    const tables = await db.sql<{ name: string; secured: boolean; policies: string[] }[]>`
      SELECT c.relname AS name, c.relrowsecurity AS secured,
        ARRAY(SELECT concat_ws(' ', polname, polcmd, polpermissive, pg_get_expr(polqual, polrelid),
            pg_get_expr(polwithcheck, polrelid), ARRAY(SELECT rolname::text FROM pg_roles WHERE oid = ANY (polroles)))
          FROM pg_policy WHERE polrelid = c.oid ORDER BY 1) AS policies
      FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'owner_id'
      WHERE c.relkind IN ('r', 'p') AND c.relnamespace = 'public'::regnamespace ORDER BY 1`;
    expect(tables.map((row) => ({ ...row }))).toEqual(
      [...LEDGER].sort().map((name) => ({
        name,
        secured: true,
        policies: [
          `open_data_set * t ${mine} ${mine} {cflow_app}`,
          "whole_backup r t true {cflow_backup}",
        ],
      })),
    );
    // A table without an owner is on this list on purpose.
    const common = await db.sql<{ name: string }[]>`
      SELECT c.relname AS name FROM pg_class c
      WHERE c.relkind IN ('r', 'p') AND c.relnamespace = 'public'::regnamespace AND NOT EXISTS (
        SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'owner_id') ORDER BY 1`;
    expect(common.map((row) => row.name)).toEqual([
      "app_user",
      "auth_session",
      "backup_run",
      "gate_record",
      "provider",
      "schema_migrations",
    ]);
    // Three things skip the policies: a view with the rights of its owner, stored results of a query (a materialized
    // view) or rows from elsewhere (a foreign table), and a function that runs with the rights of its owner.
    const views = await db.sql<{ name: string; kind: string; caller: boolean }[]>`
      SELECT relname AS name, relkind::text AS kind,
        coalesce('security_invoker=true' = ANY (reloptions), false) AS caller
      FROM pg_class WHERE relkind IN ('v', 'm', 'f') AND relnamespace = 'public'::regnamespace ORDER BY 1`;
    expect(views.filter((view) => view.kind !== "v" || !view.caller)).toEqual([]);
    const definers = await db.sql`
      SELECT proname FROM pg_proc WHERE prosecdef AND pronamespace = 'public'::regnamespace
        AND has_function_privilege('cflow_app', oid, 'EXECUTE')`;
    // On purpose (migration 0015): the server may not choose a role itself, so two functions do it under their own
    // conditions (no active operator; a removed user). They touch app_user only, never a ledger table.
    expect(definers.map((row) => row["proname"] as string).sort()).toEqual([
      "cflow_break_glass",
      "cflow_make_member",
    ]);

    // Every one of them as the server's role: the open data set only, and nothing without one.
    const count = (sql: Sql, relation: string, where = "") =>
      sql
        .unsafe<{ n: number }[]>(`SELECT count(*)::int AS n FROM ${relation} ${where}`)
        .then((r) => r[0]?.n);
    for (const relation of [...LEDGER, ...views.map((view) => view.name)]) {
      expect(await count(db.app, relation), `${relation} without an owner`).toBe(0);
      const seen = await readOwner(db.app, owner.userId, (sql) => count(sql, relation));
      expect(seen, relation).toBeGreaterThan(0);
      if (relation === "category_resolved") continue;
      expect(seen, relation).toBe(
        await count(db.sql, relation, `WHERE owner_id = '${owner.userId}'`),
      );
      const foreign = await readOwner(db.app, other.userId, (sql) =>
        count(sql, relation, `WHERE owner_id <> '${other.userId}'`),
      );
      expect(foreign, relation).toBe(0);
    }

    // A new row for another owner is refused in every table. The triggers are off, so that nothing but the policy
    // can refuse it: `replica` switches them off and leaves the policies on.
    for (const table of LEDGER) {
      const planted = db.sql.begin(async (tx) => {
        const [row] = await tx.unsafe<{ j: string }[]>(
          `SELECT to_jsonb(x)::text AS j FROM ${table} x WHERE owner_id = '${owner.userId}' LIMIT 1`,
        );
        await tx`SET LOCAL session_replication_role = replica`;
        await tx`SET LOCAL ROLE cflow_app`;
        await setOwner(tx, other.userId);
        await tx.unsafe(
          `INSERT INTO ${table} OVERRIDING SYSTEM VALUE
             SELECT * FROM jsonb_populate_record(null::${table}, $1::text::jsonb)`,
          [row?.j ?? ""],
        );
      });
      await expect(planted, table).rejects.toThrow(
        `new row violates row-level security policy for table "${table}"`,
      );
    }
    // A row never moves to another owner, another owner's row is not found, and no open data set means no write.
    const asOther = (statement: string) =>
      db.app.begin(async (tx) => {
        await setOwner(tx, other.userId);
        return tx.unsafe(statement);
      });
    await expect(asOther(`UPDATE account SET owner_id = '${owner.userId}'`)).rejects.toThrow(
      /owner of a row never changes|row-level security/,
    );
    expect(
      (await asOther(`UPDATE account SET display_name = 'x' WHERE owner_id = '${owner.userId}'`))
        .count,
    ).toBe(0);
    await expect(
      db.app`INSERT INTO account (key, provider_code, display_name) VALUES ('nobody', 'cal', 'Nobody')`,
    ).rejects.toThrow(/null value|row-level security/);

    // A row that points at another owner's row is refused even for the role that owns the tables, for every
    // reference between two tables with an owner. Only the triggers of the application are off, not the references.
    const references = await db.sql<{ name: string; from: string; column: string; to: string }[]>`
      SELECT k.conname AS name, k.conrelid::regclass::text AS from, k.confrelid::regclass::text AS to,
        (SELECT string_agg(a.attname, ',') FROM pg_attribute a WHERE a.attrelid = k.conrelid
          AND a.attnum = ANY (k.conkey) AND a.attname <> 'owner_id') AS column
      FROM pg_constraint k
      WHERE k.contype = 'f' AND k.conrelid::regclass::text = ANY (${[...LEDGER]})
        AND k.confrelid::regclass::text = ANY (${[...LEDGER]}) ORDER BY 1`;
    expect(references.map((key) => `${key.from}.${key.column}`)).toEqual([
      "category.parent_id",
      "category.replacement_id",
      "migration_acceptance.batch_id",
      "migration_check.account_id",
      "rule.target_category_id",
      "transaction.account_id",
      "transaction.category_id",
      "transaction.classified_rule_id",
      "transaction.import_batch_id",
    ]);
    for (const key of references) {
      const crossed = db.sql.begin(async (tx) => {
        await tx.unsafe(`ALTER TABLE ${key.from} DISABLE TRIGGER USER`);
        await tx.unsafe(`UPDATE ${key.from} SET ${key.column} =
            (SELECT id FROM ${key.to} WHERE owner_id = '${owner.userId}' LIMIT 1)
          WHERE owner_id = '${other.userId}' AND ${key.column} IS NOT NULL`);
      });
      await expect(crossed, key.name).rejects.toThrow(
        `violates foreign key constraint "${key.name}"`,
      );
    }

    // The server starts in production only as a role that the policies limit.
    await expect(assertLimitedRole(db.app)).resolves.toBeUndefined();
    await expect(assertLimitedRole(db.sql)).rejects.toThrow(/must sign in as cflow_app/);
  });
});
