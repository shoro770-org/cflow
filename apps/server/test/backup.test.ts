import { generateIdentity, identityToRecipient } from "age-encryption";
import { unzipSync, strFromU8 } from "fflate";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { loadConfig } from "../src/config/index.js";
import { GateError, recordGate, requireGates } from "../src/gates/index.js";
import { decryptBackup } from "../src/jobs/backup/encrypt.js";
import { loadSyntheticSeed } from "../src/db/seed/index.js";
import { migrate } from "../src/db/migrate.js";
import {
  EXPORT_TABLES,
  exportFullCopy,
  NOT_EXPORTED,
  readFullCopy,
  restoreFullCopy,
  type Manifest,
} from "../src/jobs/backup/export.js";
import type { ObjectStore } from "../src/jobs/backup/storage.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { previousRelease } from "./support/previous-release.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

const TOKEN = "t".repeat(40);
const OWNER = { sub: "sub-owner-201", email: "owner@example.test", name: "CANARY-DISPLAY-Owner" };
const SPOUSE = { sub: "sub-spouse-202", email: "spouse@example.test", name: "Spouse Display" };
const DAY = 24 * 60 * 60 * 1000;

let mock: MockOidc;
const dbs: ThrowawayDb[] = [];
beforeAll(async () => {
  mock = await startMockOidc();
});
afterAll(async () => {
  await mock.close();
});
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.drop()));
});

async function freshDb(options: { mainUser?: boolean } = {}) {
  const db = await createThrowawayDb(options);
  dbs.push(db);
  return db;
}

function memoryStore(failing = { value: false }) {
  const objects = new Map<string, Uint8Array>();
  const store: ObjectStore = {
    async put(key, bytes) {
      if (failing.value) throw new Error("storage unavailable");
      objects.set(key, bytes);
    },
  };
  return { objects, store, failing };
}

async function setup(db: ThrowawayDb) {
  const identity = await generateIdentity();
  const publicKey = await identityToRecipient(identity);
  const memory = memoryStore();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email}), (${SPOUSE.email})`;
  const t = await makeApp(
    db.app,
    mock,
    { BACKUP_TRIGGER_TOKEN: TOKEN, BACKUP_AGE_PUBLIC_KEY: publicKey },
    undefined,
    { backupStore: memory.store, backupDb: db.backup },
  );
  return { t, identity, publicKey, ...memory };
}

const trigger = (t: TestApp, token = TOKEN) =>
  t.app.inject({
    method: "POST",
    url: "/jobs/backup",
    headers: { authorization: `Bearer ${token}` },
  });

async function enter(t: TestApp, identity: { sub: string; email: string; name?: string }) {
  const result = await signIn(t, mock, identity);
  return { cookie: `__Host-session=${result.sessionToken ?? ""}` };
}

/** Every exported table as JSON text per row, in the registry's order. */
async function snapshot(sql: ThrowawayDb["sql"]): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {};
  for (const table of EXPORT_TABLES) {
    const rows = await sql.unsafe<{ j: string }[]>(
      `SELECT to_jsonb(x)::text AS j FROM "${table.name}" x ORDER BY ${table.orderBy}`,
    );
    out[table.name] = rows.map((row) => row.j);
  }
  return out;
}

/** Synthetic history that touches every table and the hard cases of a restore (invented data only). */
async function populate(sql: ThrowawayDb["sql"], owner: string, now: Date) {
  await loadSyntheticSeed(sql, 300);
  // Edited seed rows: a renamed reserved category and provider, changed settings.
  await sql`UPDATE category SET name = 'Not sorted yet' WHERE reserved_key = 'unclassified'`;
  await sql`UPDATE provider SET name_he = 'Cal renamed' WHERE code = 'cal'`;
  await sql`UPDATE setting SET value = '500'::jsonb WHERE key = 'extra_percentage_hundredths'`;
  await sql`UPDATE setting SET value = '"en"'::jsonb WHERE key = 'ui_language'`;
  await sql`UPDATE setting SET value = '"12345"'::jsonb WHERE key = 'opening_charity_balance_minor'`;
  await sql`UPDATE account SET opening_balance_minor = 150075, source_identifiers = ARRAY['CARD, "A"', 'B']
    WHERE key = (SELECT min(key) FROM account)`;
  // A sub category cancelled with a replacement while its rows still point at it (ADR 0018).
  await sql`UPDATE category c SET status = 'cancelled', cancelled_at = ${now}, cancelled_by = ${owner},
      cancel_reason = 'merged', replacement_id = (
        SELECT r.id FROM category r WHERE r.kind = c.kind AND r.parent_id IS NOT NULL AND r.reserved_key IS NULL
          AND r.id <> c.id AND r.status = 'active' ORDER BY r.name LIMIT 1)
    WHERE c.id = (SELECT category_id FROM transaction t JOIN category k ON k.id = t.category_id
      WHERE k.kind = 'expense' AND k.reserved_key IS NULL AND t.direction = 'debit' ORDER BY t.id LIMIT 1)`;
  // User rules after the system rules, one with the ma'aser flag.
  await sql`INSERT INTO rule (list, position, keyword, keyword_norm, target_category_id, maaser_flag, created_by)
    SELECT 'expense', 3, 'Alpha, "Market"', 'alpha, "market"', id, true, ${owner} FROM category
    WHERE kind = 'expense' AND status = 'active' AND parent_id IS NOT NULL AND reserved_key IS NULL
    ORDER BY name LIMIT 1`;
  // A file batch with exact JSON numbers in its history rows, and an undone batch.
  const [batch] = await sql<{ id: string }[]>`
    INSERT INTO import_batch (kind, provider_code, file_name, committed_by, rows_added, file_date_min,
      file_date_max, export_local_at, first_row, last_row, report, template_snapshot)
    VALUES ('file', 'cal', 'synthetic-file.csv', ${owner}, 1, '2026-02-01', '2026-02-28', '2026-03-01 08:30:00',
      '{"description":"Line one\\nline, \\"two\\"","amountMinor":"1250","raw":12345678901234567890}'::jsonb,
      '{"description":"Plain Shop","amountMinor":"300"}'::jsonb, '{"warnings":[]}'::jsonb, '{"columns":4}'::jsonb)
    RETURNING id`;
  await sql`INSERT INTO import_batch (kind, status, provider_code, committed_by, undone_at, undone_by, undo_reason)
    VALUES ('file', 'undone', 'max', ${owner}, ${now}, ${owner}, 'wrong file')`;
  // A row with every optional field: effective date by the user, installments, notes with quotes and a line
  // break, a provider reference, the rule that classified it, approval by the owner.
  await sql`INSERT INTO transaction (id, content_key, occurrence, identity_status, import_batch_id, account_id,
      original_date, billing_date, installment_no, installment_total, effective_date, effective_date_source,
      effective_date_reason, direction, amount_minor, type, description, description_norm, provider_ref, id_extras,
      category_id, maaser_flag, classification_source, classified_rule_id, notes, approval_state, approved_at,
      approved_by)
    SELECT 'drill-1', 'drill-1', 2, 'legacy', ${batch?.id ?? ""}, a.id, '2026-02-10', '2026-03-02', 2, 3,
      '2026-01-31', 'user', 'moved to January', 'debit', 9999999999, 'expense', 'Alpha, "Market"',
      'alpha, "market"', 'REF-1', 'x1', r.target_category_id, true, 'rule', r.id, 'line 1\nline, "2"',
      'approved', ${now}, ${owner}
    FROM account a, rule r WHERE NOT r.is_system ORDER BY a.key LIMIT 1`;
  await sql`INSERT INTO migration_check (account_id, passed, counts, checked_by, checked_at)
    SELECT id, true, '{"matchedById":2}'::jsonb, ${owner}, ${now} FROM account ORDER BY key LIMIT 1`;
  await sql`INSERT INTO migration_acceptance (batch_id, accepted_by, accepted_at, skipped_accounts)
    VALUES (${batch?.id ?? ""}, ${owner}, ${now}, ARRAY['skipped-account'])`;
  await sql`INSERT INTO gate_record (name, recorded_at, passed, detail)
    VALUES ('restore_drill', ${now}, true, '{"counts":{"transaction":301}}'::jsonb)`;
}

describe("backups", () => {
  it("TC-BAK-001 NFR-BAK-01 NFR-BAK-01#4 an encrypted off-site copy exists for each day and a missed one is flagged", async () => {
    const db = await freshDb();
    const { t, objects, identity, publicKey } = await setup(db);
    for (let day = 0; day < 3; day++) {
      expect((await trigger(t)).statusCode).toBe(200);
      t.clock.now = new Date(t.clock.now.getTime() + DAY);
    }
    // One encrypted object per day, named by timestamp, readable only after decryption.
    const keys = [...objects.keys()].sort();
    expect(keys).toHaveLength(3);
    expect(new Set(keys.map((key) => key.slice(6, 16))).size).toBe(3);
    expect(keys.every((key) => key.endsWith(".zip.age"))).toBe(true);
    const plain = await decryptBackup(objects.get(keys[0] ?? "") ?? new Uint8Array(), identity);
    expect(Object.keys(unzipSync(plain)).sort()).toEqual(
      [...EXPORT_TABLES.map((table) => `${table.name}.csv`), "manifest.json"].sort(),
    );
    // The trigger needs the token: a wrong or missing token starts nothing.
    expect((await trigger(t, "wrong".repeat(10))).statusCode).toBe(401);
    expect((await t.app.inject({ method: "POST", url: "/jobs/backup" })).statusCode).toBe(401);
    expect(objects.size).toBe(3);
    // An empty backup is no backup: a role that sees no ledger rows (the server's own), or users without a ledger.
    const bare = await freshDb({ mainUser: false });
    await bare.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
    for (const [backupDb, reason] of [
      [db.app, "role_is_limited"],
      [bare.backup, "empty_backup"],
    ] as const) {
      const wrong = memoryStore();
      const env = { BACKUP_TRIGGER_TOKEN: TOKEN, BACKUP_AGE_PUBLIC_KEY: publicKey };
      const t2 = await makeApp(db.app, mock, env, undefined, {
        backupStore: wrong.store,
        backupDb,
      });
      expect((await trigger(t2)).statusCode, reason).toBe(502);
      expect(wrong.objects.size).toBe(0);
      expect(t2.logs.join("")).toContain(`"reason":"${reason}"`);
      await t2.app.close();
    }
    await db.sql`DELETE FROM backup_run WHERE NOT ok`;
    // A missed backup is shown to the users: 36 hours without a success raises the banner.
    t.clock.now = new Date(t.clock.now.getTime() + 2 * DAY);
    const { cookie } = await enter(t, OWNER);
    const status = await t.app.inject({
      method: "GET",
      url: "/api/backup/status",
      headers: { cookie },
    });
    expect((status.json() as { banner: boolean }).banner).toBe(true);
    await t.app.close();
  });

  it("TC-BAK-002 NFR-BAK-01#1 a restore drill brings back every table of a populated ledger into a clean environment", async () => {
    const source = await freshDb();
    const { t, objects, identity } = await setup(source);
    await enter(t, OWNER);
    await enter(t, SPOUSE);
    const owner =
      (await source.sql<{ id: string }[]>`SELECT id FROM app_user WHERE email = ${OWNER.email}`)[0]
        ?.id ?? "";
    await populate(source.sql, owner, t.clock.now);
    // Every table and column of the schema is either in the export registry or named as not exported.
    const schema = await source.sql<{ table_name: string; column_name: string }[]>`
      SELECT c.table_name, c.column_name FROM information_schema.columns c
      JOIN information_schema.tables t USING (table_schema, table_name)
      WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE'`;
    const registry = new Map(EXPORT_TABLES.map((table) => [table.name, [...table.columns].sort()]));
    const tableNames = [...new Set(schema.map((row) => row.table_name))].sort();
    expect(tableNames).toEqual([...registry.keys(), ...NOT_EXPORTED].sort());
    for (const [name, columns] of registry) {
      const actual = schema.filter((row) => row.table_name === name).map((row) => row.column_name);
      expect(actual.sort(), name).toEqual(columns);
    }
    const before = await snapshot(source.sql);
    for (const table of EXPORT_TABLES)
      expect(before[table.name]?.length, table.name).toBeGreaterThan(0);
    await trigger(t);
    const artifact = [...objects.values()][0] ?? new Uint8Array();
    await t.app.close();
    // Destroy the store and restore into a clean, migrated database, timing the drill.
    await source.drop();
    dbs.splice(dbs.indexOf(source), 1);
    const target = await freshDb({ mainUser: false });
    const started = performance.now();
    const counts = await restoreFullCopy(target.sql, await decryptBackup(artifact, identity));
    expect(performance.now() - started).toBeGreaterThan(0);
    expect(counts).toEqual(
      Object.fromEntries(EXPORT_TABLES.map((table) => [table.name, before[table.name]?.length])),
    );
    // Table by table, every row and every value is the same, including the ids of the seeded rows.
    const after = await snapshot(target.sql);
    for (const table of EXPORT_TABLES)
      expect(after[table.name], table.name).toEqual(before[table.name]);
    // The guards are back on: a cancelled category takes no new row, the audit trail stays append-only.
    const disabled = await target.sql`
      SELECT tgname FROM pg_trigger WHERE NOT tgisinternal AND tgenabled <> 'O'`;
    expect(disabled).toEqual([]);
    await expect(
      target.sql`INSERT INTO transaction (id, content_key, import_batch_id, account_id, original_date, direction,
        amount_minor, type, description, description_norm, category_id, classification_source)
        SELECT 'drill-new', 'drill-new', b.id, a.id, '2026-03-01', 'debit', 100, 'expense', 'x', 'x', c.id, 'manual'
        FROM import_batch b, account a, category c
        WHERE b.status = 'committed' AND c.status = 'cancelled' LIMIT 1`,
    ).rejects.toThrow(/cancelled category/);
    // The restored users can sign in and new audit entries continue the sequence.
    const t2 = await makeApp(target.app, mock);
    const again = await signIn(t2, mock, OWNER);
    expect(again.location).toBe("/");
    expect((await target.sql`SELECT count(*)::int AS n FROM audit_entry`)[0]?.n).toBe(
      (before["audit_entry"]?.length ?? 0) + 1,
    );
    // The backup before a release runs the new code on the schema of the previous release: the file is what that
    // release writes, format and columns included. This version names the way back instead of restoring it.
    const old = await createThrowawayDb({ migrate: false });
    dbs.push(old);
    await migrate(old.sql, { dir: previousRelease(9) });
    await old.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
    const oldCopy = await exportFullCopy(old.sql, t2.clock.now);
    const oldFiles = unzipSync(oldCopy);
    const textOf = (name: string) => strFromU8(oldFiles[name] ?? new Uint8Array());
    expect((JSON.parse(textOf("manifest.json")) as Manifest).version).toBe(2);
    expect(textOf("setting.csv").split("\n")[0]).toBe("key,value");
    expect(textOf("rule.csv").split("\n")).toHaveLength(4); // the header, two system rules, the end
    expect(() => readFullCopy(oldCopy)).toThrow(/A copy from before the owner/);
    // A restore into a database that already holds data is refused and changes nothing.
    const held = await snapshot(target.sql);
    await expect(
      restoreFullCopy(target.sql, await decryptBackup(artifact, identity)),
    ).rejects.toThrow(/not empty/);
    expect(await snapshot(target.sql)).toEqual(held);
    await t2.app.close();
  });

  it("TC-BAK-005 NFR-BAK-01#2 D-052 the off-site copy is encrypted before it leaves and the key is only the owner's", async () => {
    const db = await freshDb();
    const { t, objects, identity, publicKey } = await setup(db);
    await db.sql`INSERT INTO audit_entry (occurred_at, actor_user_id, action, entity_type, entity_id, details)
      SELECT ${t.clock.now}, id, 'setting.change', 'setting', 'CANARY-ENTITY-Zeta', '{"note":"CANARY-DETAIL-Zeta"}'::jsonb FROM app_user LIMIT 1`;
    await db.sql`UPDATE app_user SET display_name = ${OWNER.name} WHERE email = ${OWNER.email}`;
    await trigger(t);
    const [key, artifact] = [...objects.entries()][0] ?? ["", new Uint8Array()];
    // No readable canary in the artifact or its name, in either text encoding.
    for (const canary of [
      "CANARY-DISPLAY",
      "CANARY-DETAIL",
      "CANARY-ENTITY",
      "owner@example.test",
    ]) {
      expect(Buffer.from(artifact).toString("utf8")).not.toContain(canary);
      expect(Buffer.from(artifact).toString("latin1")).not.toContain(canary);
      expect(key).not.toContain(canary);
    }
    // It opens with the owner's key and only with it.
    const plain = await decryptBackup(artifact, identity);
    expect(strFromU8(unzipSync(plain)["app_user.csv"] ?? new Uint8Array())).toContain(
      "CANARY-DISPLAY-Owner",
    );
    const other = await generateIdentity();
    await expect(decryptBackup(artifact, other)).rejects.toThrow();
    // The host can hold only a PUBLIC key: a private key in the configuration is refused at start-up, and the
    // key pair of this test never existed outside the test process.
    expect(publicKey.startsWith("age1")).toBe(true);
    expect(() => loadConfig({ BACKUP_AGE_PUBLIC_KEY: identity })).toThrow(/BACKUP_AGE_PUBLIC_KEY/);
    await t.app.close();
  });

  it("TC-BAK-006 NFR-BAK-01#3 D-052 the app shows the age of the last download and a banner when the daily copy fails", async () => {
    const db = await freshDb();
    const { t, failing } = await setup(db);
    const owner = await enter(t, OWNER);
    const spouse = await enter(t, SPOUSE);
    const status = async (cookie: string) =>
      (
        await t.app.inject({ method: "GET", url: "/api/backup/status", headers: { cookie } })
      ).json() as {
        lastBackupAt: string | null;
        lastDownloadAt: string | null;
        banner: boolean;
      };
    expect(await status(owner.cookie)).toEqual({
      lastBackupAt: null,
      lastDownloadAt: null,
      banner: false,
    });
    // A simulated failed daily backup: the banner shows for both users.
    failing.value = true;
    expect((await trigger(t)).statusCode).toBe(502);
    for (const user of [owner, spouse]) expect((await status(user.cookie)).banner).toBe(true);
    // The next successful run removes it. The status holds timestamps and a flag only: no data, no names.
    failing.value = false;
    expect((await trigger(t)).statusCode).toBe(200);
    const after = await status(owner.cookie);
    expect(after.banner).toBe(false);
    expect(Object.keys(after).sort()).toEqual(["banner", "lastBackupAt", "lastDownloadAt"]);
    // The in-app download records its time, needs a recent sign-in, and is audited.
    const download = await t.app.inject({
      method: "GET",
      url: "/api/backup/download",
      headers: { cookie: owner.cookie },
    });
    expect(download.statusCode).toBe(200);
    expect(download.headers["content-type"]).toBe("application/zip");
    expect((await status(owner.cookie)).lastDownloadAt).toBe(t.clock.now.toISOString());
    // The other user has not downloaded theirs.
    expect((await status(spouse.cookie)).lastDownloadAt).toBeNull();
    expect(
      (await db.sql`SELECT count(*)::int AS n FROM audit_entry WHERE action = 'backup.download'`)[0]
        ?.n,
    ).toBe(1);
    t.clock.now = new Date(t.clock.now.getTime() + 16 * 60 * 1000);
    const stale = await t.app.inject({
      method: "GET",
      url: "/api/backup/download",
      headers: { cookie: owner.cookie },
    });
    expect(stale.statusCode).toBe(403);
    await t.app.close();
  });
});

describe("gates", () => {
  it("TC-HOST-001 NFR-HOST-01#1 NFR-BAK-01#4 D-050 a recorded restore drill exists before the first real import", async () => {
    const source = await freshDb();
    const { t, objects, identity } = await setup(source);
    await trigger(t);
    const artifact = [...objects.values()][0] ?? new Uint8Array();
    const scratch = await freshDb({ mainUser: false });
    const counts = await restoreFullCopy(scratch.sql, await decryptBackup(artifact, identity));
    const recordedAt = new Date("2026-03-02T09:00:00Z");
    await recordGate(source.sql, "restore_drill", { passed: true, counts }, recordedAt);
    const record = (
      await source.sql`SELECT name, recorded_at, passed, detail FROM gate_record WHERE name = 'restore_drill'`
    )[0];
    expect(record?.passed).toBe(true);
    expect((record?.recorded_at as Date).toISOString()).toBe(recordedAt.toISOString());
    // Counts and the result only: no table content in the record.
    expect(Object.keys(record?.detail as object)).toEqual(["counts"]);
    expect(
      Object.values((record?.detail as { counts: Record<string, number> }).counts).every(
        (n) => typeof n === "number",
      ),
    ).toBe(true);
    await t.app.close();
  });

  it("TC-HOST-003 NFR-HOST-01#3 no real file is imported while a gate is not recorded as passed", async () => {
    const db = await freshDb();
    const names = async () => (await db.sql`SELECT count(*)::int AS n FROM app_user`)[0]?.n;
    const at = new Date("2026-03-02T09:00:00Z");
    // Nothing recorded, one recorded, a failed drill: refused, and the refusal writes nothing.
    await expect(requireGates(db.sql)).rejects.toThrow(GateError);
    await recordGate(db.sql, "restore_drill", { passed: true }, at);
    await expect(requireGates(db.sql)).rejects.toThrow(/provider_terms/);
    await recordGate(db.sql, "provider_terms", { passed: false }, at);
    await expect(requireGates(db.sql)).rejects.toThrow(/provider_terms/);
    expect(await names()).toBe(0);
    // Both recorded as passed: allowed.
    await recordGate(db.sql, "provider_terms", { passed: true }, at);
    await expect(requireGates(db.sql)).resolves.toBeUndefined();
  });
});
