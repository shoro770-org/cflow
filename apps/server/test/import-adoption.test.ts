import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { allowEverything, type CommandDeps } from "../src/command/index.js";
import { readLegacySheet } from "../src/migration/legacy-reader.js";
import { loadLegacyHistory } from "../src/migration/history-load.js";
import { DIRECTION_EXPENSE_WORD as EXPENSE } from "../src/migration/vocabulary.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// M8-06 adoption step (FR-MIG-07, ADR 0021, ADR 0013): invented legacy rows are migrated, then a differently
// worded provider file is previewed and committed. Synthetic data only.

const OWNER = { sub: "sub-owner-806", email: "owner@example.test" };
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
const templates: Record<string, unknown> = { cal, isracard: install };

// The incoming file of fixtures/imp-adoption-cal.csv.
const ADOPTION_FILE = [
  "TxnDate,Merchant,ChargeAmount,CardLabel",
  "05/03/2026,Alpha Market Branch 3,500.00,CARD-A",
  "29/03/2026,GAMMA PHARMACY LTD,60.00,CARD-A",
  "12/03/2026,Parking Iota,41.00,CARD-A",
].join("\n");

let db: ThrowawayDb;
let mock: MockOidc;
let t: TestApp;
let owner: { cookie: string; csrf: string };
let deps: CommandDeps;
let actor = { userId: "" };
let seq = 0;

const HEADER = "id,date,amount,description,source,category,direction,flag,notes";

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
  actor = { userId: (await db.sql<{ id: string }[]>`SELECT id FROM app_user`)[0]?.id ?? "" };
  deps = { sql: db.app, policy: allowEverything, now: () => new Date("2026-12-21T10:00:00Z") };
  const [food] = await db.sql<{ id: string }[]>`
    INSERT INTO category (name, kind) VALUES ('Food', 'expense') RETURNING id`;
  await db.sql`INSERT INTO category (name, kind, parent_id) VALUES
    ('Groceries', 'expense', ${food?.id ?? ""}), ('Pharmacy', 'expense', ${food?.id ?? ""})`;
  t = await makeApp(db.app, mock, {}, undefined, {
    importTemplates: (p) => templates[p],
    // Many uploads at one moment of the fake clock; the limit itself is TC-SEC-011.
    uploadLimits: { files: 1000 },
  });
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

/** A fresh Cal-style account holding the given legacy rows (date DD/MM/YYYY, amount, description, category, notes). */
async function accountWithLegacy(
  provider: string,
  rows: readonly [string, string, string, string, string?][],
): Promise<string> {
  seq += 1;
  const key = `acct-${seq}`;
  const label = `Card ${seq}`;
  await db.sql`INSERT INTO account (key, provider_code, display_name) VALUES (${key}, ${provider}, ${key})`;
  const lines = rows.map(
    ([date, amount, description, category, notes]) =>
      `,${date},${amount},${description},${label},${category},${EXPENSE},,${notes ?? ""}`,
  );
  const read = await readLegacySheet(Buffer.from([HEADER, ...lines].join("\n"), "utf8"), "csv");
  await loadLegacyHistory(deps, actor, { read, accounts: { [label]: { accountKey: key } } });
  return key;
}

const send = (url: string, body: string | object, json: boolean) =>
  t.app.inject({
    method: "POST",
    url,
    headers: {
      cookie: owner.cookie,
      "x-csrf-token": owner.csrf,
      "content-type": json ? "application/json" : "application/octet-stream",
    },
    payload: typeof body === "string" ? body : JSON.stringify(body),
  });

interface PairView {
  line: number;
  legacyId: string;
  class: "A" | "B";
  dateDiffers: boolean;
  legacy: { description: string; category: string; approved: boolean };
}
interface Staged {
  token: string;
  preview: {
    counts: { new: number; duplicate: number };
    adoption: {
      counters: Record<string, number>;
      groups: { id: number; ambiguous: boolean; pairs: PairView[] }[];
    };
  };
}
async function stage(provider: string, account: string, csv: string): Promise<Staged> {
  const res = await send(
    `/api/import/preview?provider=${provider}&account=${account}&ext=csv`,
    csv,
    false,
  );
  expect(res.statusCode).toBe(200);
  return res.json<Staged>();
}
const commit = (token: string, adoptions?: unknown) =>
  send("/api/import/commit", { token, fileName: "export.csv", adoptions }, true);
const pairsOf = (s: Staged): PairView[] => s.preview.adoption.groups.flatMap((g) => g.pairs);

const L = (date: string, amount: string, description: string, category: string, notes?: string) =>
  [date, amount, description, category, notes] as [string, string, string, string, string?];
const ADOPTION_LEGACY = [
  L("05/03/2026", "500.00", "Alpha Market", "Groceries", "kept note"),
  L("29/03/2026", "60.00", "Gamma Pharmacy", "Pharmacy"),
  L("12/03/2026", "40.00", "Parking Iota", "Groceries"),
];

const rowsOf = (account: string) =>
  db.sql<
    {
      id: string;
      description: string;
      identity_status: string;
      notes: string | null;
      approval_state: string;
      category: string;
      batch_kind: string;
    }[]
  >`
    SELECT t.id, t.description, t.identity_status, t.notes, t.approval_state, c.name AS category,
      b.kind AS batch_kind
    FROM transaction t JOIN account a ON a.id = t.account_id JOIN category c ON c.id = t.category_id
    JOIN import_batch b ON b.id = t.import_batch_id
    WHERE a.key = ${account} ORDER BY t.original_date, t.description`;

describe("TC-MIG-029 adoption step in the import preview", { timeout: 120_000 }, () => {
  it("TC-MIG-029 a: the preview proposes the two reworded rows with their differing fields and writes nothing", async () => {
    const account = await accountWithLegacy("cal", ADOPTION_LEGACY);
    const before = await rowsOf(account);
    const staged = await stage("cal", account, ADOPTION_FILE);
    expect(staged.preview.counts).toMatchObject({ new: 3, duplicate: 0 });
    expect(staged.preview.adoption.counters).toEqual({
      duplicateById: 0,
      proposedA: 0,
      proposedB: 2,
      ambiguousGroups: 0,
      new: 1,
      legacyUnmatchedInRange: 1,
    });
    const pairs = pairsOf(staged);
    expect(pairs.map((p) => [p.legacy.description, p.class, p.dateDiffers])).toEqual([
      ["Alpha Market", "B", false],
      ["Gamma Pharmacy", "B", false],
    ]);
    expect(pairs[0]?.legacy).toMatchObject({ category: "Groceries", approved: true });
    expect(await rowsOf(account)).toEqual(before);
  });

  it("b: confirm all re-keys the legacy rows, keeps their classification and adopts nothing twice", async () => {
    const account = await accountWithLegacy("cal", ADOPTION_LEGACY);
    const staged = await stage("cal", account, ADOPTION_FILE);
    const pairs = pairsOf(staged);
    const res = await commit(
      staged.token,
      pairs.map((p) => ({ line: p.line, legacyId: p.legacyId })),
    );
    expect(res.statusCode).toBe(200);
    expect(
      res.json<{ added: number; report: { adoption: Record<string, number> } }>(),
    ).toMatchObject({
      added: 1,
      report: { adoption: { adopted: 2, proposedB: 2 } },
    });
    const rows = await rowsOf(account);
    expect(rows).toHaveLength(4);
    const alpha = rows.find((r) => r.description === "Alpha Market Branch 3");
    expect(alpha).toMatchObject({
      identity_status: "confirmed",
      notes: "kept note",
      approval_state: "approved",
      category: "Groceries",
      batch_kind: "migration",
    });
    expect(alpha?.id).not.toBe(pairs[0]?.legacyId);
    expect(rows.find((r) => r.description === "GAMMA PHARMACY LTD")?.identity_status).toBe(
      "confirmed",
    );
    expect(
      rows
        .filter((r) => r.description === "Parking Iota")
        .map((r) => r.batch_kind)
        .sort(),
    ).toEqual(["file", "migration"]);

    // The audit keeps old and new ID and the legacy text; the stored report holds no text.
    const audit = await db.sql<{ changes: { field: string; old: string; new: string }[] }[]>`
      SELECT changes FROM audit_entry WHERE details->>'operation' = 'rekey' AND entity_id = ${alpha?.id ?? ""}`;
    expect(audit).toHaveLength(1);
    expect(audit[0]?.changes).toEqual([
      { field: "id", old: pairs[0]?.legacyId, new: alpha?.id },
      { field: "description", old: "Alpha Market", new: "Alpha Market Branch 3" },
    ]);
    const reports = await db.sql<{ report: unknown }[]>`
      SELECT report FROM import_batch WHERE kind = 'file' ORDER BY committed_at DESC LIMIT 1`;
    expect(JSON.stringify(reports[0]?.report)).not.toContain("Alpha");

    // A re-import finds all three rows by ID alone: nothing proposed, nothing added.
    const again = await stage("cal", account, ADOPTION_FILE);
    expect(again.preview.counts).toMatchObject({ new: 0, duplicate: 3 });
    expect(again.preview.adoption.groups).toEqual([]);
  });

  it("c and d: rejecting inserts a new row and leaves the legacy row; choices apply per pair", async () => {
    const account = await accountWithLegacy("cal", ADOPTION_LEGACY);
    const rejected = await stage("cal", account, ADOPTION_FILE);
    expect((await commit(rejected.token, [])).statusCode).toBe(200);
    const afterReject = await rowsOf(account);
    expect(afterReject).toHaveLength(6);
    expect(afterReject.filter((r) => r.identity_status === "legacy")).toHaveLength(3);

    const second = await accountWithLegacy("cal", ADOPTION_LEGACY);
    const staged = await stage("cal", second, ADOPTION_FILE);
    const [first] = pairsOf(staged);
    expect(
      (await commit(staged.token, [{ line: first?.line, legacyId: first?.legacyId }])).statusCode,
    ).toBe(200);
    const rows = await rowsOf(second);
    expect(rows).toHaveLength(5);
    expect(rows.filter((r) => r.identity_status === "confirmed")).toHaveLength(1);
    expect(rows.filter((r) => r.identity_status === "legacy")).toHaveLength(2);
  });

  it("refuses a pair the computation does not propose, a repeated legacy row and a malformed body", async () => {
    const account = await accountWithLegacy("cal", ADOPTION_LEGACY);
    const staged = await stage("cal", account, ADOPTION_FILE);
    const [first, second] = pairsOf(staged);
    const bad = await commit(staged.token, [{ line: second?.line, legacyId: first?.legacyId }]);
    expect(bad.statusCode).toBe(409);
    expect(bad.json<{ error: { code: string } }>().error.code).toBe("adoption_changed");
    expect(await rowsOf(account)).toHaveLength(3);

    const staged2 = await stage("cal", account, ADOPTION_FILE);
    expect((await commit(staged2.token, [{ line: 1, legacyId: "not-an-id" }])).statusCode).toBe(
      400,
    );
  });

  it("an ambiguous group is shown with its candidates and needs an explicit pair", async () => {
    const account = await accountWithLegacy("cal", [
      L("05/03/2026", "500.00", "Alpha Market North", "Groceries"),
      L("05/03/2026", "500.00", "Alpha Market North Branch", "Groceries"),
    ]);
    const csv = [
      "TxnDate,Merchant,ChargeAmount,CardLabel",
      "05/03/2026,Alpha Market North Branch 7,500.00,CARD-A",
    ].join("\n");
    const staged = await stage("cal", account, csv);
    expect(staged.preview.adoption.counters).toMatchObject({
      ambiguousGroups: 1,
      proposedA: 0,
      proposedB: 0,
      new: 0,
    });
    const [group] = staged.preview.adoption.groups;
    expect(group?.ambiguous).toBe(true);
    expect(group?.pairs).toHaveLength(2);
    const chosen = group?.pairs[1];
    expect(
      (await commit(staged.token, [{ line: chosen?.line, legacyId: chosen?.legacyId }])).statusCode,
    ).toBe(200);
    const rows = await rowsOf(account);
    expect(rows.map((r) => r.identity_status).sort()).toEqual(["confirmed", "legacy"]);
    expect(rows.find((r) => r.identity_status === "confirmed")?.description).toBe(
      "Alpha Market North Branch 7",
    );
  });

  it("e: a legacy installment row is proposed for installment 1 of 3 and takes its installment fields", async () => {
    const legacy = [L("10/01/2026", "100.00", "Gamma Appliances", "Groceries")];
    const file = [
      "PurchaseDate,Business,OriginalAmount,OriginalCurrency,ChargeAmount,BillingDate,InstNo,InstTotal,CardLabel",
      "10/01/2026,Gamma Appliances,300.00,ILS,100.00,02/02/2026,1,3,CARD-B",
    ].join("\n");
    const adopted = await accountWithLegacy("isracard", legacy);
    const staged = await stage("isracard", adopted, file);
    const [pair] = pairsOf(staged);
    expect(pair).toMatchObject({ class: "A", dateDiffers: false });
    expect(
      (await commit(staged.token, [{ line: pair?.line, legacyId: pair?.legacyId }])).statusCode,
    ).toBe(200);
    const [row] = await db.sql<
      {
        installment_no: number;
        installment_total: number;
        id_extras: string;
        effective_date: Date | null;
        reason: string;
      }[]
    >`
      SELECT t.installment_no, t.installment_total, t.id_extras, t.effective_date, t.effective_date_reason AS reason
      FROM transaction t JOIN account a ON a.id = t.account_id WHERE a.key = ${adopted}`;
    expect(row).toMatchObject({
      installment_no: 1,
      installment_total: 3,
      id_extras: "installment=1/3",
      reason: "installment",
    });
    expect(row?.effective_date?.toISOString().slice(0, 10)).toBe("2026-02-02");

    const rejected = await accountWithLegacy("isracard", legacy);
    const staged2 = await stage("isracard", rejected, file);
    expect((await commit(staged2.token, [])).statusCode).toBe(200);
    expect(await rowsOf(rejected)).toHaveLength(2);
  });

  it("a legacy row matched by ID is confirmed and is no longer a candidate", async () => {
    const account = await accountWithLegacy("cal", [
      L("05/03/2026", "500.00", "Alpha Market", "Groceries"),
    ]);
    const exact = [
      "TxnDate,Merchant,ChargeAmount,CardLabel",
      "05/03/2026,ALPHA  market,500.00,CARD-A",
    ].join("\n");
    const staged = await stage("cal", account, exact);
    expect(staged.preview.counts).toMatchObject({ new: 0, duplicate: 1 });
    expect(staged.preview.adoption.counters.legacyUnmatchedInRange).toBe(0);
    expect((await commit(staged.token)).statusCode).toBe(200);
    expect((await rowsOf(account))[0]?.identity_status).toBe("confirmed");
    // A later reworded row on the same day can no longer take the matched row.
    const next = await stage("cal", account, ADOPTION_FILE);
    expect(pairsOf(next)).toEqual([]);
  });
});
