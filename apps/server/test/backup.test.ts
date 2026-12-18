import { generateIdentity, identityToRecipient } from "age-encryption";
import { unzipSync, strFromU8 } from "fflate";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { loadConfig } from "../src/config/index.js";
import { GateError, recordGate, requireGates } from "../src/gates/index.js";
import { decryptBackup } from "../src/jobs/backup/encrypt.js";
import { restoreFullCopy } from "../src/jobs/backup/export.js";
import type { ObjectStore } from "../src/jobs/backup/storage.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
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

async function freshDb() {
  const db = await createThrowawayDb();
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
    db.sql,
    mock,
    { BACKUP_TRIGGER_TOKEN: TOKEN, BACKUP_AGE_PUBLIC_KEY: publicKey },
    undefined,
    { backupStore: memory.store },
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

describe("backups", () => {
  it("TC-BAK-001 NFR-BAK-01 NFR-BAK-01#4 an encrypted off-site copy exists for each day and a missed one is flagged", async () => {
    const db = await freshDb();
    const { t, objects, identity } = await setup(db);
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
    expect(Object.keys(unzipSync(plain)).sort()).toEqual([
      "app_user.csv",
      "audit_entry.csv",
      "manifest.json",
    ]);
    // The trigger needs the token: a wrong or missing token starts nothing.
    expect((await trigger(t, "wrong".repeat(10))).statusCode).toBe(401);
    expect((await t.app.inject({ method: "POST", url: "/jobs/backup" })).statusCode).toBe(401);
    expect(objects.size).toBe(3);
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

  it("TC-BAK-002 NFR-BAK-01#1 a restore recovers users, history and audit into a clean environment", async () => {
    const source = await freshDb();
    const { t, objects, identity } = await setup(source);
    // Real activity: two users sign in and out (audit entries), one extra audit row with JSON values.
    const owner = await enter(t, OWNER);
    await enter(t, SPOUSE);
    await source.sql`INSERT INTO audit_entry (occurred_at, actor_user_id, action, entity_type, entity_id, changes, reason, details)
      SELECT ${t.clock.now}, id, 'setting.change', 'setting', 'extra_percent', '[{"field":"extra","old":10,"new":5}]'::jsonb, '', '{"n":1}'::jsonb FROM app_user WHERE email = ${OWNER.email}`;
    expect(owner.cookie).toContain("__Host-session");
    await trigger(t);
    const artifact = [...objects.values()][0] ?? new Uint8Array();
    const rows = (sql: typeof source.sql) =>
      Promise.all([
        sql`SELECT id, email, google_sub, display_name, role, active FROM app_user ORDER BY email`,
        sql`SELECT id::text, actor_user_id, action, entity_type, entity_id, changes, reason, details FROM audit_entry ORDER BY id`,
      ]);
    const before = await rows(source.sql);
    await t.app.close();
    // Destroy the store and restore into a clean, migrated database, timing the drill.
    await source.drop();
    dbs.splice(dbs.indexOf(source), 1);
    const target = await freshDb();
    const started = performance.now();
    const counts = await restoreFullCopy(target.sql, await decryptBackup(artifact, identity));
    const elapsedMs = performance.now() - started;
    expect(elapsedMs).toBeGreaterThan(0);
    expect(counts).toEqual({ app_user: 2, audit_entry: 3 });
    const after = await rows(target.sql);
    expect(after).toEqual(before);
    // The restored users can sign in (their identity keys came back) and new audit entries continue the sequence.
    const t2 = await makeApp(target.sql, mock);
    const again = await signIn(t2, mock, OWNER);
    expect(again.location).toBe("/");
    expect((await target.sql`SELECT count(*)::int AS n FROM audit_entry`)[0]?.n).toBe(4);
    // A restore into a database that already holds data is refused.
    await expect(
      restoreFullCopy(target.sql, await decryptBackup(artifact, identity)),
    ).rejects.toThrow(/not empty/);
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
    const scratch = await freshDb();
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
