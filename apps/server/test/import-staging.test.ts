import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  buildPreview,
  identifyRows,
  parseCore,
  sqlLedgerReader,
  StagingStore,
  STAGING_TTL_MS,
  type Preview,
} from "../src/import/index.js";
import type { ImportLimits } from "../src/import/index.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// Memory staging and preview (M2-04, FR-IMP-05/11, ADR 0017 stage 5, ADR 0006). Synthetic data only: the
// fixtures under docs/qa/fixtures are invented and the templates below are test-local.

const OWNER = { sub: "sub-owner-204", email: "owner@example.test" };
const SPOUSE = { sub: "sub-spouse-205", email: "spouse@example.test" };
const DESC_CANARY = "CANARY-DESC-7Q41";
const NAME_CANARY = "canary-file-name-9Z20.csv";

const fixture = (name: string): Buffer =>
  readFileSync(fileURLToPath(new URL(`../../../docs/qa/fixtures/${name}.csv`, import.meta.url)));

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
const templates: Record<string, unknown> = { cal, max: cal, isracard: install };

let db: ThrowawayDb;
let mock: MockOidc;
let t: TestApp;
let logLines: string[];
let owner: { cookie: string; csrf: string };
let spouse: { cookie: string; csrf: string };
let categoryId = "";
let accountSeq = 0;

async function enter(identity: { sub: string; email: string }, ip: string) {
  const result = await signIn(t, mock, identity, ip);
  const cookie = `__Host-session=${result.sessionToken ?? ""}`;
  const info = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
  return { cookie, csrf: (info.json() as { csrfToken: string }).csrfToken };
}

async function boot(importLimits?: Partial<ImportLimits>) {
  t = await makeApp(db.app, mock, {}, undefined, {
    importTemplates: (provider) => templates[provider],
    ...(importLimits === undefined ? {} : { importLimits }),
  });
  logLines = t.logs;
  owner = await enter(OWNER, "10.0.0.1");
  spouse = await enter(SPOUSE, "10.0.0.2");
}

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email}), (${SPOUSE.email})`;
  const [category] = await db.sql<{ id: string }[]>`
    INSERT INTO category (name, kind) VALUES ('Test Expense', 'expense') RETURNING id`;
  categoryId = category?.id ?? "";
  await boot();
});
afterAll(async () => {
  await t?.app.close();
  await mock?.close();
  await db?.drop();
});

/** A fresh card account of the given provider; each scenario starts from its own empty store. */
async function newAccount(provider: string): Promise<string> {
  accountSeq += 1;
  const key = `acct-${accountSeq}`;
  await db.sql`INSERT INTO account (key, provider_code, display_name) VALUES (${key}, ${provider}, ${key})`;
  return key;
}

/** Stores a fixture as an earlier import would have (the commit itself is M2-05), through plain SQL. */
async function seed(name: string, template: object, provider: string, key: string) {
  const parsed = await parseCore({ bytes: fixture(name), extension: "csv", template });
  const [batch] = await db.sql<{ id: string }[]>`
    INSERT INTO import_batch (kind, provider_code) VALUES ('file', ${provider}) RETURNING id`;
  const [account] = await db.sql<{ id: string }[]>`SELECT id FROM account WHERE key = ${key}`;
  for (const r of identifyRows(parsed.rows, provider, key)) {
    await db.sql`INSERT INTO transaction
      (id, content_key, occurrence, import_batch_id, account_id, original_date, direction, amount_minor, type, is_refund,
       description, description_norm, category_id, classification_source)
      VALUES (${r.id}, ${r.contentKey}, ${r.occurrence}, ${batch?.id ?? ""}, ${account?.id ?? ""}, ${r.row.originalDate},
       ${r.row.direction}, ${String(r.row.amountMinor)}, ${r.row.direction === "debit" ? "expense" : "expense"}, ${r.row.direction === "credit"},
       ${r.row.description}, ${r.row.description.toLowerCase()}, ${categoryId}, 'default')`;
  }
}

const post = (
  user: { cookie: string; csrf: string },
  provider: string,
  account: string,
  body: Buffer | string,
  ext = "csv",
) =>
  t.app.inject({
    method: "POST",
    url: `/api/import/preview?provider=${provider}&account=${account}&ext=${ext}`,
    headers: {
      cookie: user.cookie,
      "x-csrf-token": user.csrf,
      "content-type": "application/octet-stream",
    },
    payload: body,
  });
const del = (user: { cookie: string; csrf: string }, token: string) =>
  t.app.inject({
    method: "DELETE",
    url: `/api/import/preview/${token}`,
    headers: { cookie: user.cookie, "x-csrf-token": user.csrf },
  });
const getPreview = (user: { cookie: string }, token: string) =>
  t.app.inject({
    method: "GET",
    url: `/api/import/preview/${token}`,
    headers: { cookie: user.cookie },
  });
interface PostBody {
  token: string;
  expiresAt: string;
  preview: Preview;
}
const previewOf = async (
  provider: string,
  account: string,
  file: string | Buffer,
): Promise<PostBody> => {
  const body = typeof file === "string" ? fixture(file) : file;
  const res = await post(owner, provider, account, body);
  expect(res.statusCode).toBe(200);
  return res.json<PostBody>();
};

const ledgerState = async () => {
  const q = async (table: string) =>
    Number((await db.sql<{ n: string }[]>`SELECT count(*) AS n FROM ${db.sql(table)}`)[0]?.n);
  return {
    transactions: await q("transaction"),
    batches: await q("import_batch"),
    audit: await q("audit_entry"),
  };
};

async function dumpAllText(): Promise<string> {
  const tables = await db.sql<{ t: string }[]>`
    SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'public'`;
  const parts: string[] = [];
  for (const { t: name } of tables) {
    const rows = await db.sql`SELECT to_jsonb(x)::text AS j FROM ${db.sql(name)} x`;
    parts.push(...rows.map((r) => String(r["j"])));
  }
  return parts.join("\n");
}

const tmpListing = () => readdirSync(tmpdir()).sort();
/**
 * Other test files use the temp directory at the same time, so the scan looks at what is new there: no copy of an
 * upload. A copy would belong to the user that runs the server; the files of others (the container runtime of the CI
 * machine writes some) can be unreadable.
 */
function expectNoTempCopy(before: readonly string[]): void {
  for (const name of tmpListing().filter((entry) => !before.includes(entry))) {
    expect(name).not.toContain("canary");
    const path = join(tmpdir(), name);
    const file = statSync(path, { throwIfNoEntry: false });
    if (file?.isFile() === true && file.uid === process.getuid?.())
      expect(readFileSync(path, "utf8")).not.toContain(DESC_CANARY);
  }
}

// Each preview parses its upload in a fresh worker thread (ADR 0006), and the worker boots with the tsx
// loader: about 0.5 s on an idle machine, several seconds when CI runs the other import files in
// parallel. TC-IMP-028 runs five previews, so the default 5 s limit timed out on CI; the other import
// files use the same limit.
describe("import staging and preview", { timeout: 120_000 }, () => {
  it("TC-IMP-028 the preview reports what the commit will do, and writes nothing", async () => {
    const before = await ledgerState();
    // a: ovl-2 after ovl-1
    const a = await newAccount("cal");
    await seed("imp-ovl-1", cal, "cal", a);
    const stateA = await ledgerState();
    const resA = await previewOf("cal", a, "imp-ovl-2");
    expect(resA.preview.counts).toMatchObject({ new: 5, duplicate: 5, unparseable: 0 });
    expect(resA.preview.sample.length).toBeGreaterThan(0);
    const existing = identifyRows(
      (await parseCore({ bytes: fixture("imp-ovl-1"), extension: "csv", template: cal })).rows,
      "cal",
      a,
    );
    // Duplicate lines of ovl-2 (rows 06..10 sit on file lines 6..10 of ovl-1 and lines 2..6 of ovl-2).
    expect(resA.preview.duplicates.map((d) => d.line)).toEqual([2, 3, 4, 5, 6]);
    const ledgerIds = new Set(existing.map((e) => e.id));
    for (const d of resA.preview.duplicates) expect(ledgerIds.has(d.existingId)).toBe(true);
    // The preview wrote nothing; cancel drops the staging and writes nothing.
    expect(await ledgerState()).toEqual(stateA);
    expect((await del(owner, resA.token)).statusCode).toBe(204);
    expect((await getPreview(owner, resA.token)).statusCode).toBe(404);
    expect(await ledgerState()).toEqual(stateA);
    // b: ident-3 after ident-2
    const b = await newAccount("cal");
    await seed("imp-ident-2", cal, "cal", b);
    const resB = await previewOf("cal", b, "imp-ident-3");
    expect(resB.preview.counts).toMatchObject({ new: 1, duplicate: 2 });
    expect(resB.preview.groups).toEqual([
      expect.objectContaining({
        description: "Coffee Kiosk Nu",
        date: "2026-03-02",
        amountMinor: "1800",
        inFile: 3,
        inLedger: 2,
        toAdd: 1,
      }),
    ]);
    // c: sameday-cal after cal-a; without such rows there is no warning
    const c = await newAccount("cal");
    await seed("imp-cal-a", cal, "cal", c);
    const resC = await previewOf("cal", c, "imp-sameday-cal");
    expect(resC.preview.counts.new).toBe(3);
    expect(resC.preview.warnings.sameDayOtherBatch).toEqual({
      rows: 2,
      dates: ["2026-03-05", "2026-03-07"],
    });
    const empty = await newAccount("cal");
    expect((await previewOf("cal", empty, "imp-sameday-cal")).preview.warnings).toEqual({});
    // d: install2-m2 after m1: one row dated in an earlier month, none in an approved month, then one
    const d = await newAccount("isracard");
    await seed("imp-install2-m1", install, "isracard", d);
    const resD = await previewOf("isracard", d, "imp-install2-m2");
    expect(resD.preview.warnings.lateArrival).toEqual({
      rows: 1,
      latestImportedDate: "2026-02-05",
      byMonth: [{ month: "2026-01", rows: 1 }],
      inApprovedMonths: 0,
    });
    await db.sql`UPDATE transaction SET approval_state = 'approved', approved_at = now()
      WHERE account_id = (SELECT id FROM account WHERE key = ${d}) AND original_date = '2026-01-12'`;
    const again = await getPreview(owner, resD.token);
    expect(again.json<{ preview: Preview }>().preview.warnings.lateArrival?.inApprovedMonths).toBe(
      1,
    );
    // e: a file of two cards for one account, five of its rows already under another account of the company
    const e = await newAccount("max");
    await seed("imp-ovl-1", cal, "max", e);
    const f = await newAccount("max");
    const lines = fixture("imp-ovl-2").toString("utf8").trimEnd().split(/\r?\n/);
    const twoCards = Buffer.from(
      lines.map((l, i) => (i === 7 ? l.replace("CARD-A", "CARD-B") : l)).join("\n"),
    );
    const resF = await previewOf("max", f, twoCards);
    expect(resF.preview.counts).toMatchObject({ new: 10, duplicate: 0 });
    expect(resF.preview.warnings).toEqual({
      severalAccounts: { accounts: 2 },
      inOtherAccount: { rows: 5 },
    });
    expect(JSON.stringify(resF.preview)).not.toContain("CARD-");
    await db.sql`UPDATE account SET active = false WHERE key = ${f}`;
    expect((await post(owner, "max", f, twoCards)).statusCode).toBe(400);
    // None of the previews changed the ledger beyond the seeded rows.
    const after = await ledgerState();
    expect(after.batches - before.batches).toBe(5);
    expect(after.audit).toBe(before.audit);
  });

  it("TC-IMP-016 the preview counts added and skipped rows (preview parts)", async () => {
    // c: the same file twice; d: either order of the overlap files gives 15 rows in total
    const c = await newAccount("cal");
    await seed("imp-cal-a", cal, "cal", c);
    expect((await previewOf("cal", c, "imp-cal-a")).preview.counts).toMatchObject({
      new: 0,
      duplicate: 8,
      unparseable: 0,
    });
    const reader = sqlLedgerReader(db.sql);
    const files = ["imp-ovl-2", "imp-ovl-1"] as const;
    const account = await newAccount("cal");
    await seed(files[0], cal, "cal", account);
    const second = await previewOf("cal", account, files[1]);
    expect(second.preview.counts).toMatchObject({ new: 5, duplicate: 5 });
    expect(await reader.latestDate(account)).toBe("2026-03-15");
  });

  it("TC-IMP-030 unparseable rows are reported by line and reason in the preview", async () => {
    const a = await newAccount("cal");
    const bad = await previewOf("cal", a, "imp-bad");
    expect(bad.preview.counts).toMatchObject({ new: 3, duplicate: 0, unparseable: 5 });
    expect(bad.preview.unparseable).toEqual([
      { line: 3, code: "date_invalid" },
      { line: 4, code: "amount_not_a_number" },
      { line: 5, code: "description_empty" },
      { line: 7, code: "missing_columns" },
      { line: 8, code: "date_pattern_mismatch" },
    ]);
    // Reasons hold line numbers and codes only, never the text of the bad rows.
    expect(JSON.stringify(bad.preview.unparseable)).not.toMatch(/Beta Fuel|abc|Eta Restaurant/);
    expect(
      (
        await post(
          owner,
          "cal",
          a,
          "TxnDate,Merchant,ChargeAmount,CardLabel\n31/02/2026,X,1.00,C\n",
        )
      ).json<PostBody>().preview.counts,
    ).toMatchObject({ new: 0, duplicate: 0, unparseable: 1 });
  });

  it("TC-IMP-003 rejected uploads leave no trace (refusal parts of the preview)", async () => {
    const a = await newAccount("cal");
    const before = { ledger: await ledgerState(), tmp: tmpListing(), logs: logLines.length };
    const cases: [string, Buffer | string, string, string][] = [
      ["empty_file", "", "csv", "empty_file"],
      ["unsupported_type", Buffer.from("%PDF-1.4 fake"), "pdf", "unsupported_type"],
      ["fake xlsx", Buffer.from(`${DESC_CANARY} not a zip`), "xlsx", "unsupported_type"],
      ["exe renamed csv", Buffer.from("MZ\u0090\u0000\u0003 binary"), "csv", "unsupported_type"],
    ];
    for (const [label, body, ext, code] of cases) {
      const res = await post(owner, "cal", a, body, ext);
      expect(res.statusCode, label).toBe(422);
      const error = res.json<{ error: { code: string; message: string; correlationId: string } }>()
        .error;
      expect(error.code, label).toBe(code);
      expect(res.body).not.toContain(DESC_CANARY);
    }
    expect(await ledgerState()).toEqual(before.ledger);
    expectNoTempCopy(before.tmp);
    // Nothing is staged: an unknown token is "expired".
    expect(logLines.slice(before.logs).join("\n")).not.toContain(DESC_CANARY);
    // One byte over the byte limit is refused with its code; the limit itself is accepted afterwards.
    await t.app.close();
    await boot({ maxBytes: fixture("imp-cal-a").length });
    expect(
      (await post(owner, "cal", a, Buffer.concat([fixture("imp-cal-a"), Buffer.from("\n")]))).json<{
        error: { code: string };
      }>().error.code,
    ).toBe("too_large");
    expect((await post(owner, "cal", a, fixture("imp-cal-a"))).statusCode).toBe(200);
    await t.app.close();
    await boot({ maxDataRows: 7 });
    expect(
      (await post(owner, "cal", a, fixture("imp-cal-a"))).json<{ error: { code: string } }>().error
        .code,
    ).toBe("too_many_rows");
    await t.app.close();
    await boot();
  });

  it("TC-IMP-050 staging holds only the allowed data and is purged after every outcome", async () => {
    const canaryFile = Buffer.from(
      `TxnDate,Merchant,ChargeAmount,CardLabel\n05/03/2026,${DESC_CANARY},12.50,CARD-A\n`,
    );
    const a = await newAccount("cal");
    // The other user has an account of their own with the same key (D-136).
    await db.sql`INSERT INTO account (owner_id, key, provider_code, display_name)
      SELECT id, ${a}, 'cal', 'Card' FROM app_user WHERE email = ${SPOUSE.email}`;
    const tmpBefore = tmpListing();
    const ledgerBefore = await ledgerState();
    // cancel after preview: nothing anywhere
    const first = await post(owner, "cal", a, canaryFile);
    expect(first.statusCode).toBe(200);
    expect(first.json<PostBody>().preview.sample[0]?.description).toBe(DESC_CANARY);
    const { token } = first.json<PostBody>();
    // The token is bound to the user: the other user sees it as expired.
    expect((await getPreview(spouse, token)).statusCode).toBe(404);
    expect((await del(spouse, token)).statusCode).toBe(404);
    expect((await getPreview(owner, token)).statusCode).toBe(200);
    expect((await del(owner, token)).statusCode).toBe(204);
    const scan = async () => {
      const text = [await dumpAllText(), logLines.join("\n")].join("\n");
      expect(text).not.toContain(DESC_CANARY);
      expect(text).not.toContain(NAME_CANARY);
      expectNoTempCopy(tmpBefore);
      // Sign-ins write audit entries of their own; the ledger and the history are what must not move.
      const now = await ledgerState();
      expect({ ...now, audit: 0 }).toEqual({ ...ledgerBefore, audit: 0 });
    };
    await scan();
    // failed upload (corrupt): error body without name or content, nothing held
    const corrupt = await post(owner, "cal", a, Buffer.from(`\u0000\u0001${DESC_CANARY}`), "xlsx");
    expect(corrupt.statusCode).toBe(422);
    expect(corrupt.body).not.toContain(DESC_CANARY);
    expect(Object.keys(corrupt.json<{ error: object }>().error).sort()).toEqual([
      "code",
      "correlationId",
      "message",
    ]);
    expect(corrupt.body).not.toMatch(/\bat .*\(.*:\d+:\d+\)|select |\/tmp\//i);
    await scan();
    // logout drops everything staged in the session
    const kept = (await post(spouse, "cal", a, canaryFile)).json<PostBody>().token;
    expect((await getPreview(spouse, kept)).statusCode).toBe(200);
    await t.app.inject({
      method: "POST",
      url: "/api/auth/logout",
      headers: { cookie: spouse.cookie, "x-csrf-token": spouse.csrf },
    });
    spouse = await enter(SPOUSE, "10.0.0.2");
    expect((await getPreview(spouse, kept)).statusCode).toBe(404);
    await scan();
    // Every event line carries only allow-listed fields (TC-SEC-010 part).
    for (const line of logLines) {
      for (const key of Object.keys(JSON.parse(line) as Record<string, unknown>)) {
        expect([
          "level",
          "time",
          "event",
          "requestId",
          "userId",
          "route",
          "method",
          "status",
          "durationMs",
          "count",
          "rowNumber",
          "reason",
          "code",
        ]).toContain(key);
      }
    }
    await fifteenMinuteRule();
    await parseTimeoutLeavesNothing();
    await unknownTargetsAndReadOnly();
  });

  const fifteenMinuteRule = async () => {
    let clock = new Date("2026-03-01T08:00:00Z");
    const store = new StagingStore(() => clock);
    const staged = { provider: "cal", accountKey: "a", parsed: { rows: [], errors: [] } };
    const owner1 = { userId: "u1", sessionId: "s1" };
    expect(STAGING_TTL_MS).toBe(15 * 60 * 1000);
    // confirm (take) at 14:59 succeeds
    const ok = store.put(owner1, staged);
    clock = new Date(clock.getTime() + (14 * 60 + 59) * 1000);
    expect(store.take(ok.token, "u1")).toBe(staged);
    expect(store.take(ok.token, "u1")).toBeUndefined();
    // confirm at 15:01 fails and the entry is gone
    const late = store.put(owner1, staged);
    clock = new Date(clock.getTime() + (15 * 60 + 1) * 1000);
    expect(store.take(late.token, "u1")).toBeUndefined();
    expect(store.size).toBe(0);
    // a sweep drops an entry nobody asks for again
    const idle = store.put(owner1, staged);
    clock = new Date(clock.getTime() + STAGING_TTL_MS);
    store.purgeExpired();
    expect(store.size).toBe(0);
    expect(store.get(idle.token, "u1")).toBeUndefined();
    // a user holds three previews: a fourth takes the place of the user's own oldest
    const others = store.put({ userId: "u2", sessionId: "s2" }, staged);
    const mine = Array.from({ length: 4 }, () => store.put(owner1, staged).token);
    expect(mine.map((token) => store.get(token, "u1") !== undefined)).toEqual([
      false,
      true,
      true,
      true,
    ]);
    expect(store.get(others.token, "u2")).toBe(staged);
    // the same rule through the endpoint, on the application clock
    const a = await newAccount("cal");
    const res = (await post(owner, "cal", a, fixture("imp-cal-a"))).json<PostBody>();
    t.clock.now = new Date(t.clock.now.getTime() + (14 * 60 + 59) * 1000);
    expect((await getPreview(owner, res.token)).statusCode).toBe(200);
    t.clock.now = new Date(t.clock.now.getTime() + 2 * 1000);
    const expired = await getPreview(owner, res.token);
    expect(expired.statusCode).toBe(404);
    expect(expired.json<{ error: { code: string } }>().error.code).toBe("expired");
    // the clock moved by 15 minutes: sign in again for the later tests
    owner = await enter(OWNER, "10.0.0.3");
  };

  const parseTimeoutLeavesNothing = async () => {
    await t.app.close();
    await boot({ parseTimeoutMs: 1 });
    const a = await newAccount("cal");
    const ledgerBefore = await ledgerState();
    const res = await post(owner, "cal", a, fixture("imp-cal-a"));
    expect(res.statusCode).toBe(422);
    expect(res.json<{ error: { code: string } }>().error.code).toBe("parse_timeout");
    expect(await ledgerState()).toEqual(ledgerBefore);
    await t.app.close();
    await boot();
  };

  const unknownTargetsAndReadOnly = async () => {
    const a = await newAccount("cal");
    expect((await post(owner, "nope", a, fixture("imp-cal-a"))).statusCode).toBe(400);
    expect((await post(owner, "cal", "missing-account", fixture("imp-cal-a"))).statusCode).toBe(
      400,
    );
    // the preview builder never writes: it only needs the read-only reader
    const staged = {
      provider: "cal",
      accountKey: a,
      parsed: await parseCore({ bytes: fixture("imp-cal-a"), extension: "csv", template: cal }),
    };
    const before = await ledgerState();
    const preview = await buildPreview(staged, sqlLedgerReader(db.sql));
    expect(preview.counts.new).toBe(8);
    expect(await ledgerState()).toEqual(before);
  };
});
