import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { HISTORY_VIEW, type RowsResult, type TotalsResult } from "@cflow/contracts";
import { normalizeDescription } from "@cflow/domain/identity";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { CommitResult, UndoPreview } from "../src/import/index.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// History and undo of import batches (M2-07a, FR-IMP-10, FR-IMP-13, D-075). Server side only: the warning,
// the confirmation, the removal, the history record and the audit. The manual work of the common scenario U1
// is written with SQL (a manual flag also marks the row manual, as the M3 edit does). Synthetic fixtures only.

const OWNER = { sub: "sub-owner-207", email: "owner@example.test" };
const SPOUSE = { sub: "sub-spouse-207", email: "spouse@example.test" };
const NAME_CANARY = "canary-household-name-7Q42.csv";

const fixture = (name: string): string =>
  readFileSync(
    fileURLToPath(new URL(`../../../docs/qa/fixtures/${name}.csv`, import.meta.url)),
    "utf8",
  );

const calTemplate = {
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

interface Session {
  cookie: string;
  csrf: string;
}
let db: ThrowawayDb;
let mock: MockOidc;
let t: TestApp;
let owner: Session;
let spouse: Session;
let ownerId = "";
let spouseId = "";
let expenseCategory = "";
let accountSeq = 0;

async function enter(identity: { sub: string; email: string }, ip: string): Promise<Session> {
  const result = await signIn(t, mock, identity, ip);
  const cookie = `__Host-session=${result.sessionToken ?? ""}`;
  const info = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
  return { cookie, csrf: (info.json() as { csrfToken: string }).csrfToken };
}

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email, display_name) VALUES (${OWNER.email}, 'Owner'), (${SPOUSE.email}, 'Spouse')`;
  ownerId =
    (await db.sql<{ id: string }[]>`SELECT id FROM app_user WHERE email = ${OWNER.email}`)[0]?.id ??
    "";
  spouseId =
    (await db.sql<{ id: string }[]>`SELECT id FROM app_user WHERE email = ${SPOUSE.email}`)[0]
      ?.id ?? "";
  expenseCategory =
    (
      await db.sql<{ id: string }[]>`
    INSERT INTO category (name, kind) VALUES ('Test Expense', 'expense') RETURNING id`
    )[0]?.id ?? "";
  t = await makeApp(db.app, mock, {}, undefined, { importTemplates: () => calTemplate });
  owner = await enter(OWNER, "10.0.0.1");
  spouse = await enter(SPOUSE, "10.0.0.2");
});
afterAll(async () => {
  await t?.app.close();
  await mock?.close();
  await db?.drop();
});

/** Moves the test clock; a jump longer than the idle limit ends the sessions, so both users sign in again. */
async function setNow(date: Date): Promise<void> {
  t.clock.now = date;
  owner = await enter(OWNER, "10.0.0.1");
  spouse = await enter(SPOUSE, "10.0.0.2");
}

async function newAccount(): Promise<string> {
  accountSeq += 1;
  const key = `acct-${accountSeq}`;
  await db.sql`INSERT INTO account (key, provider_code, display_name) VALUES (${key}, 'cal', ${key})`;
  return key;
}

const post = (session: Session, url: string, body: string | object, json = true) =>
  t.app.inject({
    method: "POST",
    url,
    headers: {
      cookie: session.cookie,
      "x-csrf-token": session.csrf,
      "content-type": json ? "application/json" : "application/octet-stream",
    },
    payload: typeof body === "string" ? body : JSON.stringify(body),
  });
const get = (url: string, session = owner) =>
  t.app.inject({ method: "GET", url, headers: { cookie: session.cookie } });

async function stage(account: string, csv: string) {
  const res = await post(
    owner,
    `/api/import/preview?provider=cal&account=${account}&ext=csv`,
    csv,
    false,
  );
  expect(res.statusCode).toBe(200);
  return res.json<{ token: string }>();
}
async function importCsv(
  account: string,
  name: string,
  fileName = `${name}.csv`,
): Promise<CommitResult> {
  const staged = await stage(account, fixture(name));
  const res = await post(owner, "/api/import/commit", { token: staged.token, fileName });
  expect(res.statusCode).toBe(200);
  return res.json<CommitResult>();
}

const previewOf = async (batchId: string): Promise<UndoPreview> => {
  const res = await get(`/api/import/history/${batchId}/undo-preview`);
  expect(res.statusCode).toBe(200);
  return res.json<{ preview: UndoPreview }>().preview;
};
const confirmationOf = (p: UndoPreview) => ({
  rows: p.rowCount,
  modified: p.modified.length,
  approved: p.approved.length,
  effectiveDated: p.effectiveDated.length,
});
const undo = (batchId: string, body: object, session = owner) =>
  post(session, `/api/import/history/${batchId}/undo`, body);
/** The full, correct confirmation of the warning as it is now. */
async function undoConfirmed(batchId: string, reason?: string, session = owner) {
  const preview = await previewOf(batchId);
  return undo(
    batchId,
    { ...(reason === undefined ? {} : { reason }), confirm: confirmationOf(preview) },
    session,
  );
}

const rowIds = async (batchId: string): Promise<string[]> =>
  (
    await db.sql<
      { id: string }[]
    >`SELECT id FROM transaction WHERE import_batch_id = ${batchId} ORDER BY id`
  ).map((r) => r.id);
const idOf = async (account: string, description: string, amountMinor: number): Promise<string> =>
  (
    await db.sql<{ id: string }[]>`
    SELECT t.id FROM transaction t JOIN account a ON a.id = t.account_id
    WHERE a.key = ${account} AND t.description = ${description} AND t.amount_minor = ${amountMinor}`
  )[0]?.id ?? "";

/** U1: imp-cal-a as B1, the manual work of the common scenario, then imp-ovl-1 as B2 (same account). */
async function scenarioU1(fileA = "cal-march.csv") {
  const account = await newAccount();
  const b1 = await importCsv(account, "imp-cal-a", fileA);
  await db.sql`UPDATE transaction SET category_id = ${expenseCategory}, classification_source = 'manual'
    WHERE id = ${await idOf(account, "Mystery Kiosk Kappa", 7700)}`;
  await db.sql`UPDATE transaction SET notes = 'keep' WHERE id = ${await idOf(account, "Zeta Tools", 12000)}`;
  await db.sql`UPDATE transaction SET maaser_flag = true, classification_source = 'manual'
    WHERE id = ${await idOf(account, "Gamma Pharmacy", 8500)}`;
  for (const [description, amount] of [
    ["Alpha Market", 42050],
    ["Beta Fuel", 25000],
  ] as const) {
    await db.sql`UPDATE transaction SET category_id = ${expenseCategory}, approval_state = 'approved',
      approved_at = now(), approved_by = ${ownerId} WHERE id = ${await idOf(account, description, amount)}`;
  }
  await db.sql`UPDATE transaction SET effective_date = '2026-04-01', effective_date_source = 'user'
    WHERE id = ${await idOf(account, "Eta Restaurant", 18000)}`;
  const b2 = await importCsv(account, "imp-ovl-1", "ovl-1.csv");
  return { account, b1, b2 };
}

const historyRows = async (spec: object): Promise<RowsResult> => {
  const res = await get(`/api/views/history/rows?spec=${encodeURIComponent(JSON.stringify(spec))}`);
  expect(res.statusCode).toBe(200);
  return res.json<RowsResult>();
};
const ledgerTotals = async (filters: object[]): Promise<TotalsResult> => {
  const res = await get(
    `/api/views/ledger/totals?spec=${encodeURIComponent(JSON.stringify({ filters }))}`,
  );
  return res.json<TotalsResult>();
};

describe("import history and undo", { timeout: 120_000 }, () => {
  it("TC-HIST-001 the history record keeps every field, the snapshots, the reason, who and when", async () => {
    const tag = "hist1-";
    await setNow(new Date("2026-03-02T10:00:00Z"));
    const account = await newAccount();
    const b1 = await importCsv(account, "imp-cal-a", `${tag}cal-march.csv`);
    await setNow(new Date("2026-03-03T11:30:00Z"));
    const b2 = await importCsv(account, "imp-ovl-1", `${tag}ovl-1.csv`);
    // Row a: newest first, with the fields of FR-IMP-10.
    const list = await historyRows({
      filters: [{ column: "file_name", op: "contains", value: tag }],
      sort: [{ column: "committed_at", direction: "desc" }],
    });
    expect(list.rows.map((r) => r["batch"])).toEqual([b2.batchId, b1.batchId]);
    expect(list.rows[0]).toMatchObject({
      status: "committed",
      provider: "cal",
      file_name: `${tag}ovl-1.csv`,
      committed_at: "2026-03-03 11:30:00",
      rows_added: "10",
      rows_duplicate: "0",
      rows_unparseable: "0",
      date_min: "2026-03-01",
      date_max: "2026-03-10",
      export_at: null,
    });
    expect(list.rows[1]).toMatchObject({
      rows_added: "8",
      date_min: "2026-03-05",
      date_max: "2026-03-25",
    });
    // Row b: each batch lists exactly its own rows; a row a later import skipped stays with its creator.
    const later = await importCsv(account, "imp-ovl-2", `${tag}ovl-2.csv`);
    expect(later.added).toBe(5);
    for (const [batch, n] of [
      [b1.batchId, 8],
      [b2.batchId, 10],
      [later.batchId, 5],
    ] as const) {
      const rows = await get(
        `/api/views/ledger/rows?spec=${encodeURIComponent(JSON.stringify({ filters: [{ column: "import", op: "in", values: [batch] }] }))}`,
      );
      expect(rows.json<RowsResult>().count).toBe(n);
    }
    // Row c: first and last row of the file, in file order, unchanged by later reclassification.
    const detail = async (id: string) =>
      (await get(`/api/import/history/${id}`)).json<{ batch: Record<string, unknown> }>().batch;
    const before = await detail(b1.batchId);
    expect(before["firstRow"]).toMatchObject({
      date: "2026-03-05",
      description: "Alpha Market",
      amountMinor: "42050",
    });
    expect(before["lastRow"]).toMatchObject({
      date: "2026-03-25",
      description: "Zeta Tools",
      amountMinor: "12000",
    });
    await db.sql`UPDATE transaction SET category_id = ${expenseCategory}, classification_source = 'manual'
      WHERE import_batch_id = ${b1.batchId}`;
    expect((await detail(b1.batchId))["firstRow"]).toEqual(before["firstRow"]);
    // Row d: the export time is stored and returned exactly as written, without conversion.
    await db.sql`UPDATE import_batch SET export_local_at = '2026-03-06 14:30:00' WHERE id = ${b2.batchId}`;
    expect((await detail(b2.batchId))["exportLocalAt"]).toBe("2026-03-06T14:30:00");
    expect(
      (
        await historyRows({
          filters: [{ column: "export_at", op: "contains", value: "2026-03-06 14:30" }],
        })
      ).rows.map((r) => r["batch"]),
    ).toContain(b2.batchId);
    expect((await detail(b1.batchId))["exportLocalAt"]).toBeNull();
    // Row e: undo by the second user with a reason, and another undo with an empty reason.
    await setNow(new Date("2026-03-08T09:15:00Z"));
    expect((await undoConfirmed(b1.batchId, "wrong file", spouse)).statusCode).toBe(200);
    expect((await undoConfirmed(later.batchId)).statusCode).toBe(200);
    const undone = await detail(b1.batchId);
    expect(undone).toMatchObject({
      status: "undone",
      fileName: `${tag}cal-march.csv`,
      dateMin: "2026-03-05",
      dateMax: "2026-03-25",
      rowsAdded: 8,
      rowsDuplicate: 0,
      rowsUnparseable: 0,
      undoReason: "wrong file",
      undoneAt: "2026-03-08T09:15:00Z",
      undoneBy: spouseId,
    });
    expect(undone["firstRow"]).toEqual(before["firstRow"]);
    expect((await detail(later.batchId))["undoReason"]).toBeNull();
    const byReason = await historyRows({
      filters: [{ column: "undo_reason", op: "contains", value: "WRONG" }],
    });
    expect(byReason.rows.map((r) => r["batch"])).toEqual([b1.batchId]);
    const byStatus = await historyRows({
      filters: [
        { column: "status", op: "in", values: ["undone"] },
        { column: "file_name", op: "contains", value: tag },
      ],
    });
    expect(byStatus.rows.map((r) => r["batch"]).sort()).toEqual([b1.batchId, later.batchId].sort());
    // The audit entry of the summary lists the removed modified rows by id.
    const [summary] = await db.sql<{ details: { modifiedIds: string[] } }[]>`
      SELECT details FROM audit_entry WHERE action = 'import.undo' AND entity_type = 'import_batch' AND entity_id = ${b1.batchId}`;
    expect(summary?.details.modifiedIds).toHaveLength(8);
  });

  it("TC-HIST-007 no removal without the explicit confirmation, and never twice", async () => {
    const { b1 } = await scenarioU1();
    const rows = await rowIds(b1.batchId);
    expect(rows).toHaveLength(8);
    const full = confirmationOf(await previewOf(b1.batchId));
    expect(full).toEqual({ rows: 8, modified: 3, approved: 2, effectiveDated: 1 });
    // No confirmation at all, an incomplete one, and one that confirms only the modified rows: all refused.
    expect((await undo(b1.batchId, { reason: "x" })).statusCode).toBe(400);
    expect((await undo(b1.batchId, { confirm: { rows: 8, modified: 3 } })).statusCode).toBe(400);
    const onlyModified = await undo(b1.batchId, { confirm: { ...full, approved: 0 } });
    expect(onlyModified.statusCode).toBe(409);
    expect(onlyModified.json<{ error: { code: string } }>().error.code).toBe("confirmation_stale");
    expect(await rowIds(b1.batchId)).toEqual(rows);
    expect(
      await db.sql`SELECT 1 FROM audit_entry WHERE action = 'import.undo' AND (entity_id = ${b1.batchId} OR entity_id = ANY(${rows}))`,
    ).toHaveLength(0);
    // With the confirmation the approved rows go too.
    expect((await undo(b1.batchId, { confirm: full })).statusCode).toBe(200);
    expect(await rowIds(b1.batchId)).toEqual([]);
    // A second undo (stale tab, double click) is refused, changes nothing and writes no further entry.
    const entries = async () =>
      (
        await db.sql`SELECT 1 FROM audit_entry WHERE action = 'import.undo' AND entity_id = ${b1.batchId}`
      ).length;
    const first = await entries();
    const again = await undo(b1.batchId, {
      confirm: { rows: 0, modified: 0, approved: 0, effectiveDated: 0 },
    });
    expect(again.statusCode).toBe(409);
    expect(again.json<{ error: { code: string } }>().error.code).toBe("already_undone");
    expect(await entries()).toBe(first);
    expect(
      await db.sql`SELECT 1 FROM audit_entry WHERE action = 'import.undo' AND entity_type = 'import_batch' AND entity_id = ${b1.batchId}`,
    ).toHaveLength(1);
    // An unknown batch is a plain not found.
    expect((await undo("00000000-0000-4000-8000-000000000000", { confirm: full })).statusCode).toBe(
      404,
    );
  });

  it("TC-HIST-008 undo removes exactly the chosen batch, at any time", async () => {
    const { account, b1, b2 } = await scenarioU1();
    // Make the flagged rows of the scenario match the case (Zeta Tools and Gamma Pharmacy flagged).
    await db.sql`UPDATE transaction SET maaser_flag = true WHERE id = ${await idOf(account, "Zeta Tools", 12000)}`;
    const march = [{ column: "date", op: "range", min: "2026-03-01", max: "2026-03-31" }];
    const flagged = [...march, { column: "flag", op: "is", value: true }];
    const accountFilter =
      (await db.sql<{ id: string }[]>`SELECT id FROM account WHERE key = ${account}`)[0]?.id ?? "";
    const scoped = (extra: object[]) => [
      ...extra,
      { column: "account", op: "in", values: [accountFilter] },
    ];
    const [beforeAll_, beforeFlag] = [
      await ledgerTotals(scoped(march)),
      await ledgerTotals(scoped(flagged)),
    ];
    const unclassifiedBefore = (
      await db.sql<{ n: string }[]>`
      SELECT count(*) AS n FROM transaction t JOIN category c ON c.id = t.category_id WHERE c.kind = 'unclassified'
      AND t.import_batch_id = ${b1.batchId}`
    )[0]?.n;
    // Row b setup: B2 rows modified before the undo of B1.
    await db.sql`UPDATE transaction SET notes = 'b2 note', effective_date = '2026-04-02', effective_date_source = 'user'
      WHERE import_batch_id = ${b2.batchId} AND original_date = '2026-03-01'`;
    const b2Snapshot = async () =>
      JSON.stringify(
        await db.sql`SELECT to_jsonb(x) FROM transaction x WHERE import_batch_id = ${b2.batchId} ORDER BY id`,
      );
    const b2Before = await b2Snapshot();
    const b2Audit = async () =>
      (
        await db.sql`SELECT 1 FROM audit_entry WHERE entity_type = 'transaction' AND entity_id = ANY(${await rowIds(b2.batchId)})`
      ).length;
    const auditBefore = await b2Audit();
    expect((await undoConfirmed(b1.batchId)).statusCode).toBe(200);
    // Rows a and b.
    expect(await rowIds(b1.batchId)).toEqual([]);
    expect(await rowIds(b2.batchId)).toHaveLength(10);
    expect(await b2Snapshot()).toBe(b2Before);
    expect(await b2Audit()).toBe(auditBefore);
    expect(
      (
        await db.sql<
          { s: string }[]
        >`SELECT sum(amount_minor) AS s FROM transaction WHERE import_batch_id = ${b2.batchId}`
      )[0]?.s,
    ).toBe("93000");
    // Row c: B1's net expenses (1,247.50), its flagged rows (205.00) and its unclassified rows leave the totals.
    const [afterAll_, afterFlag] = [
      await ledgerTotals(scoped(march)),
      await ledgerTotals(scoped(flagged)),
    ];
    expect(BigInt(beforeAll_.expenseMinor ?? "0") - BigInt(afterAll_.expenseMinor ?? "0")).toBe(
      124750n,
    );
    expect(BigInt(beforeFlag.expenseMinor ?? "0") - BigInt(afterFlag.expenseMinor ?? "0")).toBe(
      20500n,
    );
    expect(Number(unclassifiedBefore)).toBe(5);
    // Row d: a second imp-cal-a batch that added nothing (8 duplicates): the preview says 0 and nothing else moves.
    const fresh = await newAccount();
    const first = await importCsv(fresh, "imp-cal-a", "first.csv");
    const second = await importCsv(fresh, "imp-cal-a", "second.csv");
    expect(second.added).toBe(0);
    expect((await previewOf(second.batchId)).rowCount).toBe(0);
    expect((await undoConfirmed(second.batchId)).json<{ removed: number }>().removed).toBe(0);
    expect(await rowIds(first.batchId)).toHaveLength(8);
    // Row e: 400 days later, any batch can go, in any order, also after a re-import.
    await setNow(new Date(t.clock.now.getTime() + 400 * 86_400_000));
    const a = await newAccount();
    const ba = await importCsv(a, "imp-ovl-1", "ba.csv");
    await importCsv(a, "imp-ovl-2", "bb.csv");
    const bc = await importCsv(a, "imp-cal-a", "bc.csv");
    await setNow(new Date(t.clock.now.getTime() + 400 * 86_400_000));
    expect((await undoConfirmed(ba.batchId, "old", spouse)).statusCode).toBe(200);
    expect((await undoConfirmed(bc.batchId)).statusCode).toBe(200);
    const again = await importCsv(a, "imp-ovl-1", "again.csv");
    expect(again.added).toBe(10);
    expect((await undoConfirmed(again.batchId)).statusCode).toBe(200);
    const undone = await db.sql<{ undone_by: string }[]>`
      SELECT undone_by FROM import_batch WHERE id = ANY(${[ba.batchId, bc.batchId, again.batchId]}) AND status = 'undone' ORDER BY undone_at, id`;
    expect(undone).toHaveLength(3);
    expect(undone.map((r) => r.undone_by).sort()).toEqual([ownerId, ownerId, spouseId].sort());
  });

  it("TC-HIST-009 re-import after undo starts fresh", async () => {
    const { account, b1 } = await scenarioU1();
    expect((await undoConfirmed(b1.batchId)).statusCode).toBe(200);
    const b3 = await importCsv(account, "imp-cal-a", "again.csv");
    expect([b3.added, b3.duplicate]).toEqual([8, 0]);
    const rows = await db.sql<Record<string, unknown>[]>`
      SELECT approval_state, classification_source, maaser_flag, notes, effective_date FROM transaction WHERE import_batch_id = ${b3.batchId}`;
    expect(rows).toHaveLength(8);
    // No manual work: the import classifies by rule or not at all ("bit transfer Lambda" meets a seeded rule).
    for (const r of rows) {
      expect(r).toEqual({
        approval_state: "unapproved",
        classification_source: expect.stringMatching(/^(rule|default)$/),
        maaser_flag: false,
        notes: null,
        effective_date: null,
      });
    }
    const history = await historyRows({
      filters: [{ column: "batch", op: "contains", value: "-" }],
    });
    const statusOf = (id: string) => history.rows.find((r) => r["batch"] === id)?.["status"];
    expect([statusOf(b1.batchId), statusOf(b3.batchId)]).toEqual(["undone", "committed"]);
  });

  it("TC-HIST-015 undo of a batch whose rows a later import skipped", async () => {
    const account = await newAccount();
    const a = await importCsv(account, "imp-ovl-1", "a.csv");
    const b = await importCsv(account, "imp-ovl-2", "b.csv");
    expect([a.added, b.added, b.duplicate]).toEqual([10, 5, 5]);
    const preview = await previewOf(a.batchId);
    expect(preview.rowCount).toBe(10);
    expect(preview.alsoInLaterBatches).toEqual([{ batchId: b.batchId, rows: 5 }]);
    expect((await undoConfirmed(a.batchId)).statusCode).toBe(200);
    expect(await rowIds(a.batchId)).toEqual([]);
    expect(await rowIds(b.batchId)).toHaveLength(5);
    const again = await importCsv(account, "imp-ovl-2", "b2.csv");
    expect(again.added).toBe(5);
  });

  it("TC-HIST-006 the server-computed warning lists the modified, approved and effective-dated rows", async () => {
    const { b1 } = await scenarioU1();
    const p = await previewOf(b1.batchId);
    expect(p.rowCount).toBe(8);
    const names = (rows: readonly { description: string; amountMinor: string }[]) =>
      rows.map((r) => `${r.description} ${r.amountMinor}`).sort();
    expect(names(p.modified)).toEqual([
      "Gamma Pharmacy 8500",
      "Mystery Kiosk Kappa 7700",
      "Zeta Tools 12000",
    ]);
    expect(names(p.approved)).toEqual(["Alpha Market 42050", "Beta Fuel 25000"]);
    expect(p.effectiveDated).toEqual([
      expect.objectContaining({
        description: "Eta Restaurant",
        date: "2026-03-12",
        effectiveDate: "2026-04-01",
      }),
    ]);
    expect(p.alsoInLaterBatches).toEqual([]);
    // A cleared mark is not listed.
    await db.sql`UPDATE transaction SET classification_source = 'default'
      WHERE id = ${await idOf((await db.sql<{ key: string }[]>`SELECT a.key FROM account a JOIN transaction t ON t.account_id = a.id WHERE t.import_batch_id = ${b1.batchId} LIMIT 1`)[0]?.key ?? "", "Mystery Kiosk Kappa", 7700)}`;
    expect((await previewOf(b1.batchId)).modified).toHaveLength(2);
  });

  it("TC-HIST-006 FR-IMP-13 a flag set by a rule at import is not manual work; a manual edit is", async () => {
    // "No unmodified row is listed": a rule's flag copied at import is the rule result, not the user's work.
    const [tools] = await db.sql<{ id: string }[]>`
      INSERT INTO category (name, kind, parent_id) VALUES ('Test Tools', 'expense', ${expenseCategory})
      RETURNING id`;
    const [rule] = await db.sql<{ id: string }[]>`
      INSERT INTO rule (list, position, keyword, keyword_norm, target_category_id, maaser_flag)
      VALUES ('expense', 3, 'tools', ${normalizeDescription("tools")}, ${tools?.id ?? ""}, true)
      RETURNING id`;
    try {
      const account = await newAccount();
      const batch = await importCsv(account, "imp-cal-a");
      const zeta = await idOf(account, "Zeta Tools", 12000);
      const [stored] = await db.sql<{ maaser_flag: boolean; classification_source: string }[]>`
        SELECT maaser_flag, classification_source FROM transaction WHERE id = ${zeta}`;
      expect(stored).toEqual({ maaser_flag: true, classification_source: "rule" });
      expect((await previewOf(batch.batchId)).modified).toEqual([]);

      // A direct flag edit and a bulk assignment are manual work and are listed.
      const edit = await t.app.inject({
        method: "PATCH",
        url: `/api/transactions/${await idOf(account, "Gamma Pharmacy", 8500)}/classification`,
        headers: { cookie: owner.cookie, "x-csrf-token": owner.csrf },
        payload: { maaserFlag: true },
      });
      expect(edit.statusCode).toBe(200);
      const bulk = await post(owner, "/api/transactions/classification", {
        ids: [await idOf(account, "Beta Fuel", 25000)],
        categoryId: tools?.id ?? "",
        confirm: true,
      });
      expect(bulk.statusCode).toBe(200);
      const modified = (await previewOf(batch.batchId)).modified;
      expect(modified.map((r) => `${r.description} ${r.amountMinor}`).sort()).toEqual([
        "Beta Fuel 25000",
        "Gamma Pharmacy 8500",
      ]);
    } finally {
      await db.sql`DELETE FROM rule WHERE id = ${rule?.id ?? ""}`;
    }
  });

  it("TC-HIST-019 the file name never leaks into logs, errors or the audit trail", async () => {
    const account = await newAccount();
    const imported = await importCsv(account, "imp-cal-a", NAME_CANARY);
    const cancelled = await stage(account, fixture("imp-ovl-1"));
    expect(
      (
        await t.app.inject({
          method: "DELETE",
          url: `/api/import/preview/${cancelled.token}`,
          headers: { cookie: owner.cookie, "x-csrf-token": owner.csrf },
        })
      ).statusCode,
    ).toBe(204);
    expect(
      (
        await undo(imported.batchId, {
          confirm: { rows: 1, modified: 0, approved: 0, effectiveDated: 0 },
        })
      ).statusCode,
    ).toBe(409);
    expect((await undoConfirmed(imported.batchId, "wrong file")).statusCode).toBe(200);
    const second = await undoConfirmed(imported.batchId);
    expect(second.statusCode).toBe(409);
    expect(second.body).not.toContain(NAME_CANARY);
    expect(t.logs.join("\n")).not.toContain(NAME_CANARY);
    expect(JSON.stringify(await db.sql`SELECT to_jsonb(x) FROM audit_entry x`)).not.toContain(
      NAME_CANARY,
    );
    // The only place that has it is the history record.
    expect(
      (
        await historyRows({
          filters: [{ column: "file_name", op: "contains", value: NAME_CANARY }],
        })
      ).count,
    ).toBe(1);
  });

  it("TC-HIST-020 a concurrent undo and import serialize, with no lost rows and no half-removed batch", async () => {
    for (const rounds of [1, 2, 3]) {
      const account = await newAccount();
      const b1 = await importCsv(account, "imp-cal-a", `race-${rounds}.csv`);
      const staged = await stage(account, fixture("imp-cal-a"));
      const preview = await previewOf(b1.batchId);
      const [undoRes, commitRes] = await Promise.all([
        undo(b1.batchId, { confirm: confirmationOf(preview) }),
        post(owner, "/api/import/commit", { token: staged.token, fileName: `race-${rounds}b.csv` }),
      ]);
      expect(undoRes.statusCode).toBe(200);
      expect(commitRes.statusCode).toBe(200);
      const added = commitRes.json<CommitResult>().added;
      // Undo first: the import adds the 8 rows as new. Import first: it skips them, then the undo removes them.
      expect([0, 8]).toContain(added);
      expect(await rowIds(b1.batchId)).toEqual([]);
      const stored = Number(
        (
          await db.sql<
            { n: string }[]
          >`SELECT count(*) AS n FROM transaction t JOIN account a ON a.id = t.account_id WHERE a.key = ${account}`
        )[0]?.n,
      );
      expect(stored).toBe(added);
    }
    // Every stored row belongs to a committed batch.
    expect(
      await db.sql`SELECT 1 FROM transaction t JOIN import_batch b ON b.id = t.import_batch_id WHERE b.status <> 'committed'`,
    ).toHaveLength(0);
  });

  it("TC-AUD-004 after an undo the entries of its removed rows still exist, with no file data in the trail", async () => {
    const { account, b1 } = await scenarioU1(NAME_CANARY);
    const ids = await rowIds(b1.batchId);
    const alphaId = await idOf(account, "Alpha Market", 42050);
    expect((await undoConfirmed(b1.batchId, "wrong file", spouse)).statusCode).toBe(200);
    // One entry per removed row plus the summary, all with the real actor.
    const removedEntries = await db.sql<{ actor_user_id: string; operation_id: string }[]>`
      SELECT actor_user_id, operation_id FROM audit_entry WHERE action = 'import.undo' AND entity_type = 'transaction' AND entity_id = ANY(${ids})`;
    expect(removedEntries).toHaveLength(8);
    expect(new Set(removedEntries.map((e) => e.actor_user_id))).toEqual(new Set([spouseId]));
    expect(new Set(removedEntries.map((e) => e.operation_id)).size).toBe(1);
    const remaining =
      await db.sql`SELECT 1 FROM audit_entry WHERE entity_type = 'transaction' AND entity_id = ANY(${ids}) AND action = 'import.commit'`;
    expect(remaining).toHaveLength(8);
    // The modified and approved rows carry their old values; nothing is editable.
    const lost = await db.sql<{ changes: { field: string }[] }[]>`
      SELECT changes FROM audit_entry WHERE action = 'import.undo' AND entity_id = ${alphaId}`;
    expect(lost[0]?.changes.map((c) => c.field)).toContain("approval_state");
    await expect(db.sql`DELETE FROM audit_entry WHERE action = 'import.undo'`).rejects.toThrow(
      /append-only/,
    );
    await expect(
      db.sql`UPDATE audit_entry SET reason = 'edited' WHERE action = 'import.undo'`,
    ).rejects.toThrow(/append-only/);
    // A scan of every entry finds no file name.
    expect(JSON.stringify(await db.sql`SELECT to_jsonb(x) FROM audit_entry x`)).not.toContain(
      NAME_CANARY,
    );
  });

  it("TC-XC-001 history view: every column sorts both ways and accepts the filter of its type", async () => {
    const sample: Record<string, object> = {
      text: { op: "contains", value: "a" },
      number: { op: "range", min: "0" },
      money: { op: "range", min: "0" },
      date: { op: "range", min: "2000-01-01" },
      enum: { op: "in", values: [null] },
      boolean: { op: "is", value: true },
    };
    for (const col of HISTORY_VIEW.columns) {
      for (const direction of ["asc", "desc"]) {
        const spec = {
          sort: [{ column: col.id, direction }],
          filters: [{ column: col.id, ...sample[col.type] }],
        };
        const res = await get(
          `/api/views/history/rows?spec=${encodeURIComponent(JSON.stringify(spec))}`,
        );
        expect(res.statusCode, `${col.id} ${direction}`).toBe(200);
      }
    }
  });
});
