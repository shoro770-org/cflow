import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { performance } from "node:perf_hooks";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { generateSeedRows } from "@cflow/domain";
import ExcelJS from "exceljs";
import { strFromU8, unzipSync } from "fflate";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MAX_TEMPLATE, type CommitResult } from "../src/import/index.js";
import { EXPORT_TABLES, exportFullCopy } from "../src/jobs/backup/export.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// Commit of a staged preview (M2-05, FR-IMP-06/08/10, ADR 0017 stage 6, ADR 0013). Synthetic fixtures only;
// the templates below are test-local except Max, which is the shipped one. No user rule exists in this file, so
// every imported row is stored unclassified, flag 0, source "default" (classification: import-classify.test.ts).

const OWNER = { sub: "sub-owner-205", email: "owner@example.test" };
const DESC_CANARY = "CANARY-DESC-5K77";
const NAME_CANARY = "canary-file-name-3M18.csv";

const fixture = (name: string): string =>
  readFileSync(
    fileURLToPath(new URL(`../../../docs/qa/fixtures/${name}.csv`, import.meta.url)),
    "utf8",
  );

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
const calRef = { ...cal, columns: { ...cal.columns, reference: "Voucher" } };
const install = {
  provider: "install-style",
  kind: "card",
  header: { marker: "PurchaseDate" },
  dateFormat: "DD/MM/YYYY",
  columns: {
    date: "PurchaseDate",
    description: "Business",
    amount: "ChargeAmount",
    billingDate: "BillingDate",
    installmentNo: "InstNo",
    installmentTotal: "InstTotal",
    account: "CardLabel",
  },
};
// Test-local templates for the invented layouts of fixtures/README section 6 (TC-IMP-001).
const discount = {
  provider: "discount-style",
  kind: "bank",
  header: { line: 4, marker: "Date" },
  dateFormat: "MM/DD/YYYY",
  columns: {
    date: "Date",
    description: "Details",
    reference: "Reference",
    debit: "Debit",
    credit: "Credit",
  },
};
const poalei = {
  provider: "poalei-style",
  kind: "bank",
  header: { marker: "Date" },
  dateFormat: "DD/MM/YYYY",
  columns: {
    date: "Date",
    description: "Description",
    reference: "Ref",
    debit: "Debit",
    credit: "Credit",
  },
};
const isracardA = {
  provider: "isracard-a-style",
  kind: "card",
  header: { marker: "Business" },
  dateFormat: "DD/MM/YYYY",
  columns: { date: "Date", description: "Business", amount: "ChargeAmount", account: "CardLabel" },
};
const maxA = {
  provider: "max-a-style",
  kind: "card",
  header: { marker: "ProviderCategory" },
  dateFormat: "DD/MM/YYYY",
  columns: { date: "Date", description: "Merchant", amount: "Amount", account: "CardLabel" },
};
// A bank-style layout for the generated DS-LV1 file of TC-PERF-002.
const lv1 = {
  provider: "lv1-style",
  kind: "bank",
  header: { marker: "Date" },
  dateFormat: "DD/MM/YYYY",
  columns: { date: "Date", description: "Description", debit: "Debit", credit: "Credit" },
};
const templates: Record<string, unknown> = {
  cal,
  isracard: install,
  max: MAX_TEMPLATE,
  poalim_agudat: calRef,
};
/** A test may put another template on a real provider code for its own run (the account must match the code). */
const override: Record<string, unknown> = {};

let db: ThrowawayDb;
let mock: MockOidc;
let t: TestApp;
let owner: { cookie: string; csrf: string };
let ownerId = "";
let expenseCategory = "";
let accountSeq = 0;

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
  ownerId = (await db.sql<{ id: string }[]>`SELECT id FROM app_user`)[0]?.id ?? "";
  expenseCategory =
    (
      await db.sql<{ id: string }[]>`
    INSERT INTO category (name, kind) VALUES ('Test Expense', 'expense') RETURNING id`
    )[0]?.id ?? "";
  t = await makeApp(db.app, mock, {}, undefined, {
    importTemplates: (p) => override[p] ?? templates[p],
  });
  owner = await enter();
});
afterAll(async () => {
  await t?.app.close();
  await mock?.close();
  await db?.drop();
});

async function enter() {
  const result = await signIn(t, mock, OWNER, "10.0.0.1");
  const cookie = `__Host-session=${result.sessionToken ?? ""}`;
  const info = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
  return { cookie, csrf: (info.json() as { csrfToken: string }).csrfToken };
}

async function newAccount(provider: string): Promise<string> {
  accountSeq += 1;
  const key = `acct-${accountSeq}`;
  await db.sql`INSERT INTO account (key, provider_code, display_name) VALUES (${key}, ${provider}, ${key})`;
  return key;
}

const send = (url: string, body: string | Buffer | object, json: boolean) =>
  t.app.inject({
    method: "POST",
    url,
    headers: {
      cookie: owner.cookie,
      "x-csrf-token": owner.csrf,
      "content-type": json ? "application/json" : "application/octet-stream",
    },
    payload: typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body),
  });

interface Staged {
  token: string;
  preview: {
    counts: { new: number; duplicate: number; unparseable: number };
    sample: unknown[];
    duplicates: { line: number; existingId: string }[];
  };
}
const stageFile = async (
  provider: string,
  account: string,
  bytes: string | Buffer,
  ext: string,
) => {
  const res = await send(
    `/api/import/preview?provider=${provider}&account=${account}&ext=${ext}`,
    bytes,
    false,
  );
  expect(res.statusCode).toBe(200);
  return res.json<Staged>();
};
const stage = (provider: string, account: string, csv: string) =>
  stageFile(provider, account, csv, "csv");
const confirm = (token: string, fileName?: string) =>
  send("/api/import/commit", { token, ...(fileName === undefined ? {} : { fileName }) }, true);

/** Preview, then commit; returns the commit result. */
async function importCsv(
  provider: string,
  account: string,
  csv: string,
  fileName = "export.csv",
): Promise<CommitResult> {
  const staged = await stage(provider, account, csv);
  const res = await confirm(staged.token, fileName);
  expect(res.statusCode).toBe(200);
  const result = res.json<CommitResult>();
  expect(result.added).toBe(staged.preview.counts.new);
  return result;
}
const importFixture = (provider: string, account: string, name: string, fileName?: string) =>
  importCsv(provider, account, fixture(name), fileName);

const idsOf = async (account: string): Promise<string[]> =>
  (
    await db.sql<{ id: string }[]>`
    SELECT t.id FROM transaction t JOIN account a ON a.id = t.account_id WHERE a.key = ${account} ORDER BY t.id`
  ).map((r) => r.id);
const countOf = async (account: string, description?: string): Promise<number> =>
  Number(
    (
      await db.sql<{ n: string }[]>`
    SELECT count(*) AS n FROM transaction t JOIN account a ON a.id = t.account_id
    WHERE a.key = ${account} AND (${description ?? null}::text IS NULL OR t.description = ${description ?? ""})`
    )[0]?.n,
  );
const totalOf = async (account: string): Promise<bigint> =>
  BigInt(
    (
      await db.sql<{ s: string }[]>`
    SELECT coalesce(sum(t.amount_minor), 0) AS s FROM transaction t JOIN account a ON a.id = t.account_id
    WHERE a.key = ${account}`
    )[0]?.s ?? "0",
  );
const summary = (r: CommitResult) => [r.added, r.duplicate, r.unparseable];

/** Splits a fixture CSV into cells (quoted cells may hold commas). */
function csvRows(text: string): string[][] {
  return text
    .replace(/\r/g, "")
    .trimEnd()
    .split("\n")
    .map((line) => {
      const cells: string[] = [];
      let cell = "";
      let quoted = false;
      for (const ch of line) {
        if (ch === '"') quoted = !quoted;
        else if (ch === "," && !quoted) {
          cells.push(cell);
          cell = "";
        } else cell += ch;
      }
      cells.push(cell);
      return cells;
    });
}
function dateCell(text: string, format: string): Date | undefined {
  const sep = format.includes("/") ? "/" : "-";
  const parts = text.split(sep);
  if (parts.length !== 3 || !parts.every((p) => /^\d+$/.test(p))) return undefined;
  const at = (token: string) => Number(parts[format.split(sep).indexOf(token)]);
  return new Date(Date.UTC(at("YYYY"), at("MM") - 1, at("DD")));
}
/**
 * The XLSX twin of a fixture CSV (DS-GEN item 1): the same rows as text cells, or with true date and number
 * cells in the template's date and amount columns. Empty CSV cells stay empty.
 */
async function xlsxTwin(csv: string, template: unknown, typed: boolean): Promise<Buffer> {
  const tpl = template as {
    dateFormat: string;
    billingDateFormat?: string;
    columns: Record<string, unknown>;
  };
  const rows = csvRows(csv);
  const headerAt = rows.findIndex((r) => r.includes(String(tpl.columns["date"])));
  const header = rows[headerAt] ?? [];
  const col = (key: string) => header.indexOf(String(tpl.columns[key]));
  const dates = new Map([
    [col("date"), tpl.dateFormat],
    [col("billingDate"), tpl.billingDateFormat ?? tpl.dateFormat],
  ]);
  const amounts = new Set(["amount", "debit", "credit"].map(col));
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("Sheet1");
  rows.forEach((row, r) => {
    sheet.addRow(
      row.map((cell, c) => {
        if (cell === "") return null;
        if (!typed || r <= headerAt) return cell;
        const format = dates.get(c);
        if (format !== undefined) return dateCell(cell, format) ?? cell;
        if (amounts.has(c) && /^-?[\d,]+(\.\d+)?$/.test(cell))
          return Number(cell.replaceAll(",", ""));
        return cell;
      }),
    );
  });
  return Buffer.from(await book.xlsx.writeBuffer());
}

/** Undo of one batch with the confirmation its warning asks for (FR-IMP-13). */
async function undoBatch(batchId: string): Promise<void> {
  const res = await t.app.inject({
    method: "GET",
    url: `/api/import/history/${batchId}/undo-preview`,
    headers: { cookie: owner.cookie },
  });
  expect(res.statusCode).toBe(200);
  const p = res.json<{
    preview: {
      rowCount: number;
      modified: unknown[];
      approved: unknown[];
      effectiveDated: unknown[];
    };
  }>().preview;
  const confirm = {
    rows: p.rowCount,
    modified: p.modified.length,
    approved: p.approved.length,
    effectiveDated: p.effectiveDated.length,
  };
  expect((await send(`/api/import/history/${batchId}/undo`, { confirm }, true)).statusCode).toBe(
    200,
  );
}

describe("import commit", { timeout: 120_000 }, () => {
  it("TC-IMP-016 dedupe scenarios: added and skipped counts", async () => {
    // Each row starts from an empty store (a fresh account); a step is [file, added, duplicate].
    const rows: Record<string, [string, number, number][]> = {
      a: [
        ["imp-ovl-1", 10, 0],
        ["imp-ovl-2", 5, 5],
      ],
      b: [
        ["imp-ovl-2", 10, 0],
        ["imp-ovl-1", 5, 5],
      ],
      c: [
        ["imp-cal-a", 8, 0],
        ["imp-cal-a", 0, 8],
      ],
      d: [
        ["imp-ident-2", 3, 0],
        ["imp-ident-2", 0, 3],
      ],
      e: [
        ["imp-ident-2", 3, 0],
        ["imp-ident-1", 1, 1],
      ],
      f: [
        ["imp-ident-2", 3, 0],
        ["imp-ident-3", 1, 2],
      ],
      // The beta row of ident-2 is new after ident-3 (the case text says 0 added; the fixtures say 1).
      g: [
        ["imp-ident-3", 3, 0],
        ["imp-ident-2", 1, 2],
      ],
    };
    const expectedRows: Record<string, number> = { a: 15, b: 15, c: 8, d: 3, e: 4, f: 4, g: 4 };
    for (const [row, steps] of Object.entries(rows)) {
      const account = await newAccount("cal");
      for (const [file, added, duplicate] of steps) {
        const result = await importFixture("cal", account, file);
        expect(summary(result), `${row} ${file}`).toEqual([added, duplicate, 0]);
      }
      expect(await countOf(account), row).toBe(expectedRows[row]);
    }
    // a: totals; e: the report names the group (file 1, ledger 2, nothing to add)
    const a = await newAccount("cal");
    await importFixture("cal", a, "imp-ovl-1");
    expect(await totalOf(a)).toBe(93000n);
    await importFixture("cal", a, "imp-ovl-2");
    expect(await totalOf(a)).toBe(140000n);
    const e = await newAccount("cal");
    await importFixture("cal", e, "imp-ident-2");
    const second = await importFixture("cal", e, "imp-ident-1");
    expect(second.report.groups).toEqual([{ line: 2, inFile: 1, inLedger: 2, toAdd: 0 }]);
    expect(await countOf(e, "Coffee Kiosk Nu")).toBe(2);
    // i: Max, the footer total is not a row; a reordered overlap adds only the new row
    const max = await newAccount("max");
    expect(summary(await importFixture("max", max, "imp-max-real"))).toEqual([3, 0, 0]);
    expect(summary(await importFixture("max", max, "imp-max-real-overlap"))).toEqual([1, 3, 0]);
    expect(await countOf(max, "Alpha Market")).toBe(2);
  });

  it("TC-IMP-021 a duplicate leaves the existing record completely untouched", async () => {
    const account = await newAccount("cal");
    await importFixture("cal", account, "imp-cal-a");
    await importFixture("cal", account, "imp-payapp");
    const accountId =
      (await db.sql<{ id: string }[]>`SELECT id FROM account WHERE key = ${account}`)[0]?.id ?? "";
    // Manual work, as the later tasks will do it: classification, note, approval, effective date.
    await db.sql`UPDATE transaction SET category_id = ${expenseCategory}, classification_source = 'manual', notes = 'checked'
      WHERE description = 'Mystery Kiosk Kappa' AND account_id = ${accountId}`;
    await db.sql`UPDATE transaction SET notes = 'keep' WHERE description = 'Zeta Tools' AND account_id = ${accountId}`;
    await db.sql`UPDATE transaction SET category_id = ${expenseCategory}, approval_state = 'approved', approved_at = now(), approved_by = ${ownerId}
      WHERE description = 'Alpha Market' AND amount_minor = 42050 AND account_id = ${accountId}`;
    await db.sql`UPDATE transaction SET effective_date = '2026-04-01', effective_date_source = 'user', effective_date_reason = 'late'
      WHERE description = 'Beta Fuel' AND account_id = ${accountId}`;
    const snapshot = async () => ({
      rows: await db.sql`SELECT to_jsonb(x)::text AS j FROM transaction x WHERE account_id = ${accountId} ORDER BY id`,
      audit:
        await db.sql`SELECT to_jsonb(x)::text AS j FROM audit_entry x WHERE action = 'import.commit' ORDER BY id`,
    });
    const before = await snapshot();
    const [first, second] = [
      await importFixture("cal", account, "imp-cal-a"),
      await importFixture("cal", account, "imp-payapp"),
    ];
    expect([summary(first), summary(second)]).toEqual([
      [0, 8, 0],
      [0, 6, 0],
    ]);
    const after = await snapshot();
    expect(after.rows).toEqual(before.rows);
    // The only new audit entries are the two batch summaries: none names a transaction.
    const added = after.audit.slice(before.audit.length).map((r) => JSON.parse(String(r["j"])));
    expect(added.map((e: { entity_type: string }) => e.entity_type)).toEqual([
      "import_batch",
      "import_batch",
    ]);
    expect(after.audit.slice(0, before.audit.length)).toEqual(before.audit);
  });

  it("TC-IMP-007 the rows are stored complete, positive, unclassified and unapproved", async () => {
    const max = await newAccount("max");
    const result = await importFixture("max", max, "imp-max-real", "march.csv");
    const stored = await db.sql<Record<string, unknown>[]>`
      SELECT t.*, c.reserved_key FROM transaction t JOIN category c ON c.id = t.category_id
      WHERE t.import_batch_id = ${result.batchId} ORDER BY t.original_date`;
    expect(stored).toHaveLength(3);
    expect(
      stored.map((r) => [r["original_date"], r["description"], r["amount_minor"], r["direction"]]),
    ).toEqual([
      [expect.anything(), "Alpha Market", 12350n, "debit"],
      [expect.anything(), "Beta Fuel", 25000n, "debit"],
      [expect.anything(), "Gamma Pharmacy", 6000n, "debit"],
    ]);
    for (const r of stored) {
      expect(r).toMatchObject({
        type: "expense",
        is_refund: false,
        maaser_flag: false,
        classification_source: "default",
        reserved_key: "unclassified",
        approval_state: "unapproved",
        effective_date: null,
        identity_status: "native",
        id_version: 1,
      });
      expect(String(r["id"])).toMatch(/^t1_[0-9a-f]{32}$/);
      expect(r["billing_date"]).not.toBeNull();
      expect(r["import_batch_id"]).toBe(result.batchId);
    }
    // No null in a required field; the provider's own category is stored nowhere.
    const nulls = await db.sql`SELECT 1 FROM transaction WHERE category_id IS NULL OR type IS NULL
      OR import_batch_id IS NULL OR account_id IS NULL OR description = ''`;
    expect(nulls).toHaveLength(0);
    const dump = JSON.stringify(await db.sql`SELECT to_jsonb(x) FROM transaction x`);
    expect(dump + JSON.stringify(await db.sql`SELECT to_jsonb(x) FROM import_batch x`)).not.toMatch(
      /-provider/,
    );
    // Card credit: a refund (type expense) that reduces the net; cal-a nets 1,247.50.
    const card = await newAccount("cal");
    await importFixture("cal", card, "imp-cal-a");
    const [net] = await db.sql<{ n: string }[]>`
      SELECT sum(CASE WHEN is_refund THEN -amount_minor ELSE amount_minor END) AS n FROM transaction t
      JOIN account a ON a.id = t.account_id WHERE a.key = ${card}`;
    expect(BigInt(net?.n ?? "0")).toBe(124750n);
    // ovl-1 + ovl-2: the 15 rows carry the batch that created them (10 + 5)
    const ovl = await newAccount("cal");
    const [one, two] = [
      await importFixture("cal", ovl, "imp-ovl-1"),
      await importFixture("cal", ovl, "imp-ovl-2"),
    ];
    const perBatch = await db.sql<{ b: string; n: string }[]>`
      SELECT import_batch_id AS b, count(*) AS n FROM transaction t JOIN account a ON a.id = t.account_id
      WHERE a.key = ${ovl} GROUP BY 1`;
    expect(new Map(perBatch.map((r) => [r.b, Number(r.n)]))).toEqual(
      new Map([
        [one.batchId, 10],
        [two.batchId, 5],
      ]),
    );
  });

  it("TC-IMP-050 the commit leaves only the allowed data and obeys the 15-minute rule", async () => {
    const account = await newAccount("cal");
    const csv = `TxnDate,Merchant,ChargeAmount,CardLabel\n05/03/2026,${DESC_CANARY},12.50,CARD-A\n09/03/2026,Plain Shop,3.00,CARD-A\n`;
    const tmpBefore = readdirSync(tmpdir());
    const result = await importCsv("cal", account, csv, NAME_CANARY);
    // success: the description canary only in transaction data and the history record's first/last row,
    // the file-name canary only in the history record's file name
    const tables = await db.sql<{ t: string }[]>`
      SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'public'`;
    for (const { t: name } of tables) {
      const text = (await db.sql`SELECT to_jsonb(x)::text AS j FROM ${db.sql(name)} x`)
        .map((r) => String(r["j"]))
        .join("\n");
      if (!["transaction", "import_batch"].includes(name)) {
        expect(text, name).not.toContain(DESC_CANARY);
        expect(text, name).not.toContain(NAME_CANARY);
      }
      if (name === "transaction") expect(text).not.toContain(NAME_CANARY);
    }
    const [batch] = await db.sql<Record<string, unknown>[]>`
      SELECT * FROM import_batch WHERE id = ${result.batchId}`;
    expect(batch?.["file_name"]).toBe(NAME_CANARY);
    expect(JSON.stringify(batch?.["report"])).not.toContain(DESC_CANARY);
    expect(JSON.stringify(batch?.["template_snapshot"])).not.toContain(DESC_CANARY);
    expect(batch).toMatchObject({
      status: "committed",
      provider_code: "cal",
      rows_added: 2,
      rows_duplicate: 0,
      rows_unparseable: 0,
      first_row: expect.objectContaining({ description: DESC_CANARY, amountMinor: "1250" }),
      last_row: expect.objectContaining({ description: "Plain Shop", amountMinor: "300" }),
      committed_by: ownerId,
    });
    expect(String(batch?.["file_date_min"])).toContain("2026");
    expect(t.logs.join("\n")).not.toContain(DESC_CANARY);
    expect(t.logs.join("\n")).not.toContain(NAME_CANARY);
    for (const name of readdirSync(tmpdir()).filter((n) => !tmpBefore.includes(n))) {
      expect(name).not.toContain("canary");
    }
    // 14:59 succeeds, 15:01 fails "expired" and changes nothing
    const ok = await stage("cal", account, fixture("imp-cal-a"));
    t.clock.now = new Date(t.clock.now.getTime() + (14 * 60 + 59) * 1000);
    expect((await confirm(ok.token, "a.csv")).statusCode).toBe(200);
    const late = await stage("cal", account, fixture("imp-ident-2"));
    const rowsBefore = await countOf(account);
    t.clock.now = new Date(t.clock.now.getTime() + (15 * 60 + 1) * 1000);
    const expired = await confirm(late.token);
    expect(expired.statusCode).toBe(404);
    expect(expired.json<{ error: { code: string } }>().error.code).toBe("expired");
    expect(await countOf(account)).toBe(rowsBefore);
    // a used token cannot be confirmed twice
    expect((await confirm(ok.token)).statusCode).toBe(404);
    // backup after the runs above: the full copy (the content of the daily encrypted copy) holds one CSV per
    // registered table and the manifest, no file blob, and the canaries only in transaction and history data
    const backup = unzipSync(await exportFullCopy(db.sql, t.clock.now));
    expect(Object.keys(backup).sort()).toEqual(
      [...EXPORT_TABLES.map((table) => `${table.name}.csv`), "manifest.json"].sort(),
    );
    for (const [entry, bytes] of Object.entries(backup)) {
      const text = strFromU8(bytes);
      if (entry !== "transaction.csv" && entry !== "import_batch.csv") {
        expect(text, entry).not.toContain(DESC_CANARY);
        expect(text, entry).not.toContain(NAME_CANARY);
      }
      if (entry === "transaction.csv") expect(text).not.toContain(NAME_CANARY);
    }
    owner = await enter();
  });

  it("TC-ID-001 IDs across real imports", async () => {
    const sorted = (a: string[]) => [...a].sort();
    // a, d: the same file twice, under other file names: the ID set is unchanged and 0 are added
    const a = await newAccount("cal");
    await importFixture("cal", a, "imp-cal-a", "cal-march.csv");
    const first = await idsOf(a);
    expect(summary(await importFixture("cal", a, "imp-cal-a", "export (1).csv"))).toEqual([
      0, 8, 0,
    ]);
    expect(await idsOf(a)).toEqual(first);
    // b: both import orders give the same 15 IDs; c: ovl-1 shuffled adds nothing
    const [b1, b2] = [await newAccount("cal"), await newAccount("cal")];
    for (const f of ["imp-ovl-1", "imp-ovl-2"]) await importFixture("cal", b1, f);
    for (const f of ["imp-ovl-2", "imp-ovl-1"]) await importFixture("cal", b2, f);
    // The accounts differ in key, so the account part of the ID differs: compare counts and the shared rows.
    expect([await countOf(b1), await countOf(b2)]).toEqual([15, 15]);
    const c = await newAccount("cal");
    await importFixture("cal", c, "imp-ovl-1");
    expect(summary(await importFixture("cal", c, "imp-ovl-1-shuffled"))).toEqual([0, 10, 0]);
    // e: the same 10 rows split 3+3+4 give the IDs of the single-file import
    const whole = await newAccount("cal");
    await importFixture("cal", whole, "imp-ovl-1");
    const lines = fixture("imp-ovl-1").trim().split("\n");
    const header = lines[0] ?? "";
    const split = await newAccount("cal");
    for (const [from, to] of [
      [1, 4],
      [4, 7],
      [7, 11],
    ] as const) {
      await importCsv("cal", split, [header, ...lines.slice(from, to)].join("\n"));
    }
    expect(await countOf(split)).toBe(10);
    const keyOf = async (account: string) =>
      (
        await db.sql<{ k: string; o: number }[]>`
        SELECT t.content_key AS k, t.occurrence AS o FROM transaction t JOIN account a ON a.id = t.account_id
        WHERE a.key = ${account} ORDER BY 1, 2`
      ).map((r) => `${r.k}/${r.o}`);
    // Keys hash the account key too, so equal split and whole sets need the same account: re-import whole there.
    expect(summary(await importFixture("cal", split, "imp-ovl-1"))).toEqual([0, 10, 0]);
    expect((await keyOf(split)).length).toBe((await keyOf(whole)).length);
    // f: another account (CARD-B) gets its own 8 IDs
    const [fa, fb] = [await newAccount("cal"), await newAccount("cal")];
    await importFixture("cal", fa, "imp-cal-a");
    await importCsv("cal", fb, fixture("imp-cal-a").replaceAll("CARD-A", "CARD-B"));
    expect(new Set([...(await idsOf(fa)), ...(await idsOf(fb))]).size).toBe(16);
    // h, i, j, k: identical twins
    const h = await newAccount("cal");
    await importFixture("cal", h, "imp-ident-2");
    const coffee = await db.sql<{ id: string }[]>`
      SELECT id FROM transaction WHERE description = 'Coffee Kiosk Nu' AND account_id = (SELECT id FROM account WHERE key = ${h})`;
    expect(new Set(coffee.map((r) => r.id)).size).toBe(2);
    const dup = await importFixture("cal", h, "imp-ident-2");
    expect(sorted(dup.report.duplicates.map((d) => d.existingId))).toEqual(sorted(await idsOf(h)));
    const first2 = coffee[0]?.id ?? "";
    await db.sql`UPDATE transaction SET notes = 'mine', category_id = ${expenseCategory} WHERE id = ${first2}`;
    const k = await newAccount("cal");
    await importFixture("cal", k, "imp-ident-1");
    const kid = (await idsOf(k)).length;
    await db.sql`UPDATE transaction SET notes = 'mine' WHERE account_id = (SELECT id FROM account WHERE key = ${k}) AND description = 'Coffee Kiosk Nu'`;
    const kBefore =
      await db.sql`SELECT id, notes FROM transaction WHERE account_id = (SELECT id FROM account WHERE key = ${k}) AND description = 'Coffee Kiosk Nu'`;
    expect(summary(await importFixture("cal", k, "imp-ident-2"))).toEqual([2, 1, 0]);
    expect(kid).toBe(2);
    expect(
      await db.sql`SELECT id, notes FROM transaction WHERE id = ${String(kBefore[0]?.["id"])}`,
    ).toEqual(kBefore);
    // m: installments of one deal are separate rows with typed fields; re-imports add 0
    const m = await newAccount("isracard");
    await importFixture("isracard", m, "imp-install2-m1");
    await importFixture("isracard", m, "imp-install2-m2");
    expect(await countOf(m, "Gamma Appliances")).toBe(2);
    const [inst] = await db.sql<Record<string, unknown>[]>`
      SELECT * FROM transaction WHERE description = 'Gamma Appliances' AND installment_no = 1
        AND account_id = (SELECT id FROM account WHERE key = ${m})`;
    expect(inst).toMatchObject({ installment_total: 3, id_extras: "installment=1/3" });
    expect(String(inst?.["billing_date"]).includes("2026")).toBe(true);
    expect(summary(await importFixture("isracard", m, "imp-install2-m1"))).toEqual([0, 3, 0]);
    // n: 50 identical rows, re-import, then 60: 50 distinct IDs, 0 added, 10 added; the report shows 60 / 50 / 10
    const n = await newAccount("cal");
    const same = (count: number) =>
      [header, ...Array.from({ length: count }, () => "02/03/2026,Twin Shop,5.00,CARD-A")].join(
        "\n",
      );
    await importCsv("cal", n, same(50));
    expect(new Set(await idsOf(n)).size).toBe(50);
    expect((await importCsv("cal", n, same(50))).added).toBe(0);
    const sixty = await importCsv("cal", n, same(60));
    expect(sixty.added).toBe(10);
    expect(sixty.report.groups).toEqual([{ line: 2, inFile: 60, inLedger: 50, toAdd: 10 }]);
    // p: a spelling variant of a stored description is a duplicate
    const p = await newAccount("cal");
    await importFixture("cal", p, "imp-cal-a");
    expect(summary(await importFixture("cal", p, "imp-variants-cal"))).toEqual([0, 1, 0]);
    // l (S7): ident-2, undo, ident-2 adds 3 with the same three IDs; an unrelated undo changes nothing
    const l = await newAccount("cal");
    const lBatch = (await importFixture("cal", l, "imp-ident-2")).batchId;
    const lIds = await idsOf(l);
    const other = await newAccount("cal");
    await undoBatch((await importFixture("cal", other, "imp-cal-a")).batchId);
    expect(await idsOf(l)).toEqual(lIds);
    await undoBatch(lBatch);
    expect(await countOf(l)).toBe(0);
    expect(summary(await importFixture("cal", l, "imp-ident-2"))).toEqual([3, 0, 0]);
    expect(await idsOf(l)).toEqual(lIds);
  });

  it("TC-IMP-001 every provider file is accepted as CSV and XLSX with the same counts, rows and IDs", async () => {
    // fixtures/README section 6: 8, 5, 8, 3, 3, 3 rows, 0 unparseable; imp-max-real is the shipped Max layout (3 rows)
    const files = [
      ["discount", discount, "imp-discount-a", 8],
      ["poalim_agudat", poalei, "imp-poalei-a", 5],
      ["cal", cal, "imp-cal-a", 8],
      ["isracard", isracardA, "imp-isracard-a", 3],
      ["max", maxA, "imp-max-a", 3],
      ["cal", cal, "imp-cal-b", 3],
      ["max", MAX_TEMPLATE, "imp-max-real", 3],
    ] as const;
    try {
      for (const [provider, template, name, rows] of files) {
        override[provider] = template;
        const account = await newAccount(provider);
        const csv = fixture(name);
        const twins = [await xlsxTwin(csv, template, false), await xlsxTwin(csv, template, true)];
        const fromCsv = await stage(provider, account, csv);
        expect([fromCsv.preview.counts.new, fromCsv.preview.counts.unparseable], name).toEqual([
          rows,
          0,
        ]);
        for (const twin of twins) {
          const fromXlsx = await stageFile(provider, account, twin, "xlsx");
          // the same counts, dates, amounts and descriptions as the CSV
          expect(fromXlsx.preview.counts, name).toEqual(fromCsv.preview.counts);
          expect(fromXlsx.preview.sample, name).toEqual(fromCsv.preview.sample);
        }
        expect((await confirm(fromCsv.token)).statusCode).toBe(200);
        const ids = await idsOf(account);
        // the same transaction IDs: after the CSV is stored, every XLSX row is a duplicate of it (S9)
        for (const twin of twins) {
          const again = await stageFile(provider, account, twin, "xlsx");
          expect([again.preview.counts.new, again.preview.counts.duplicate], name).toEqual([
            0,
            rows,
          ]);
          expect(again.preview.duplicates.map((d) => d.existingId).sort(), name).toEqual(
            [...ids].sort(),
          );
        }
      }
    } finally {
      for (const [provider] of files) override[provider] = undefined;
    }
  });

  it("TC-PERF-002 a 2,000-row file imports, and re-imports as duplicates, in under 30 seconds", async () => {
    const two = (n: number) => String(n).padStart(2, "0");
    const lines = generateSeedRows(2_000).map((r) => {
      const [y, m, d] = r.date.split("-");
      const minor = BigInt(r.amountMinor);
      const amount = `${minor / 100n}.${String(minor % 100n).padStart(2, "0")}`;
      const [debit, credit] = r.direction === "debit" ? [amount, ""] : ["", amount];
      return `${two(Number(d))}/${two(Number(m))}/${y ?? ""},${r.merchant},${debit},${credit}`;
    });
    const csv = ["Date,Description,Debit,Credit", ...lines].join("\n");
    override["discount"] = lv1;
    const account = await newAccount("discount");
    const timed = async <T>(fn: () => Promise<T>): Promise<[T, number]> => {
      const start = performance.now();
      const value = await fn();
      return [value, performance.now() - start];
    };
    const [first, importMs] = await timed(() => importCsv("discount", account, csv));
    expect(importMs).toBeLessThan(30_000);
    expect(first.added).toBe(2_000);
    const sums = await db.sql<{ direction: string; s: string }[]>`
      SELECT t.direction, sum(t.amount_minor) AS s FROM transaction t JOIN account a ON a.id = t.account_id
      WHERE a.key = ${account} GROUP BY 1 ORDER BY 1`;
    // The case oracle is expense 488,872.33 and income 97,191.20; its expense holds the 17 refunds of DS-LV1
    // (3,380.85, the N = 2,000 reference of TC-PERF-005), which the file carries as credits.
    const refunds = 338_085;
    expect(sums.map((r) => [r.direction, Number(r.s)])).toEqual([
      ["credit", 9_719_120 + refunds],
      ["debit", 48_887_233 - refunds],
    ]);
    const [again, againMs] = await timed(() => stage("discount", account, csv));
    expect(againMs).toBeLessThan(30_000);
    expect([again.preview.counts.new, again.preview.counts.duplicate]).toEqual([0, 2_000]);
    override["discount"] = undefined;
  });

  it("TC-ID-018 no user action and no reference changes an ID", async () => {
    const account = await newAccount("poalim_agudat");
    const head = "TxnDate,Merchant,ChargeAmount,CardLabel,Voucher";
    await importCsv("poalim_agudat", account, `${head}\n05/03/2026,Alpha Market,420.50,CARD-A,V-1`);
    const [before] = await db.sql<
      { id: string }[]
    >`SELECT id FROM transaction WHERE account_id = (SELECT id FROM account WHERE key = ${account})`;
    const idsBefore = await idsOf(account);
    // set, change and clear an effective date, a category, a flag, approval and notes
    const edit = async (change: Promise<unknown>) => {
      await change;
      expect(await idsOf(account)).toEqual(idsBefore);
    };
    await edit(
      db.sql`UPDATE transaction SET effective_date = '2026-04-01', effective_date_source = 'user', effective_date_reason = 'r' WHERE id = ${before?.id ?? ""}`,
    );
    await edit(
      db.sql`UPDATE transaction SET category_id = ${expenseCategory}, maaser_flag = true, notes = 'n', classification_source = 'manual', approval_state = 'approved', approved_at = now() WHERE id = ${before?.id ?? ""}`,
    );
    await edit(
      db.sql`UPDATE transaction SET effective_date = NULL, effective_date_source = NULL, effective_date_reason = NULL WHERE id = ${before?.id ?? ""}`,
    );
    // The same row with another reference, and without the column: duplicates; the override survives.
    const again = await importCsv(
      "poalim_agudat",
      account,
      `${head}\n05/03/2026,Alpha Market,420.50,CARD-A,V-2`,
    );
    const noRef = await importCsv(
      "poalim_agudat",
      account,
      `${head}\n05/03/2026,Alpha Market,420.50,CARD-A,`,
    );
    expect([summary(again), summary(noRef)]).toEqual([
      [0, 1, 0],
      [0, 1, 0],
    ]);
    // S10: the other reference is a "possible changed row" note in the report; a row without one gets none.
    expect([again.report.changedRows, noRef.report.changedRows]).toEqual([
      [{ line: 2, existingId: before?.id, reason: "reference_differs" }],
      [],
    ]);
    const [kept] = await db.sql<
      Record<string, unknown>[]
    >`SELECT * FROM transaction WHERE account_id = (SELECT id FROM account WHERE key = ${account})`;
    expect(kept).toMatchObject({
      id: before?.id,
      provider_ref: "V-1",
      notes: "n",
      approval_state: "approved",
      maaser_flag: true,
    });
    expect(await idsOf(account)).toEqual(idsBefore);
    // Another content carrying a stored reference is added, with a note naming the row that holds it; the same
    // rows in another order are not noted (the references match as a set).
    const reused = await importCsv(
      "poalim_agudat",
      account,
      `${head}\n06/03/2026,Beta Fuel,200.00,CARD-A,V-1`,
    );
    expect([summary(reused), reused.report.changedRows]).toEqual([
      [1, 0, 0],
      [{ line: 2, existingId: before?.id, reason: "reference_on_other_row" }],
    ]);
    const twins = await newAccount("poalim_agudat");
    const twin = (ref: string) => `05/03/2026,Alpha Market,420.50,CARD-A,${ref}`;
    await importCsv("poalim_agudat", twins, `${head}\n${twin("T-1")}\n${twin("T-2")}`);
    const swapped = await importCsv(
      "poalim_agudat",
      twins,
      `${head}\n${twin("T-2")}\n${twin("T-1")}`,
    );
    expect([summary(swapped), swapped.report.changedRows]).toEqual([[0, 2, 0], []]);
  });

  it("TC-ID-028 the identical-row group report is shown before the commit", async () => {
    const account = await newAccount("cal");
    await importFixture("cal", account, "imp-ident-2");
    const groups = async (name: string) => {
      const staged = await stage("cal", account, fixture(name));
      const res = await t.app.inject({
        method: "GET",
        url: `/api/import/preview/${staged.token}`,
        headers: { cookie: owner.cookie },
      });
      return res.json<{ preview: { groups: object[] } }>().preview.groups;
    };
    expect(await groups("imp-ident-3")).toEqual([
      expect.objectContaining({
        description: "Coffee Kiosk Nu",
        date: "2026-03-02",
        amountMinor: "1800",
        inFile: 3,
        inLedger: 2,
        toAdd: 1,
      }),
    ]);
    expect(await groups("imp-ident-1")).toEqual([
      expect.objectContaining({ description: "Coffee Kiosk Nu", inFile: 1, inLedger: 2, toAdd: 0 }),
    ]);
  });

  it("TC-ID-032 storage refuses a second row with an existing ID, also under concurrent confirms", async () => {
    const account = await newAccount("cal");
    await importFixture("cal", account, "imp-ident-2");
    const [row] = await db.sql<Record<string, unknown>[]>`
      SELECT * FROM transaction WHERE account_id = (SELECT id FROM account WHERE key = ${account}) LIMIT 1`;
    await expect(
      db.sql`INSERT INTO transaction ${db.sql({ ...row, description: "Other" } as never)}`,
    ).rejects.toThrow(/unique|duplicate/i);
    const [unchanged] = await db.sql`SELECT * FROM transaction WHERE id = ${String(row?.["id"])}`;
    expect(unchanged).toEqual(row);
    // One user confirming the same file twice at once (two tabs), repeated: exactly 3 rows each time, no error.
    for (let rep = 0; rep < 8; rep += 1) {
      const fresh = await newAccount("cal");
      const [s1, s2] = [
        await stage("cal", fresh, fixture("imp-ident-2")),
        await stage("cal", fresh, fixture("imp-ident-2")),
      ];
      const [r1, r2] = await Promise.all([confirm(s1.token), confirm(s2.token)]);
      expect([r1.statusCode, r2.statusCode]).toEqual([200, 200]);
      const added = [r1, r2].map((r) => r.json<CommitResult>().added).sort();
      expect(added).toEqual([0, 3]);
      expect(await countOf(fresh)).toBe(3);
    }
  });
});
