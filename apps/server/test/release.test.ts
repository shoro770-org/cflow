import { randomBytes } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadConfig } from "../src/config/index.js";
import { MIGRATIONS_DIR } from "../src/db/migrate.js";
import { schemaSnapshot } from "../src/db/schema-snapshot.js";
import { buildApp } from "../src/http/app.js";
import { backupPolicy, controlTotals, releaseStep } from "../src/release/index.js";
import { connect } from "../src/db/client.js";
import { enableRoleLogins, roleLogin } from "../src/release/roles.js";
import { createThrowawayDb, withRoleLock, type ThrowawayDb } from "./support/test-db.js";

const SNAPSHOT = join(MIGRATIONS_DIR, "..", "schema.snapshot.txt");
const CANARY = "CANARY-SEED-MERCHANT-Zeta";
const dbs: ThrowawayDb[] = [];
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.drop()));
});

async function freshDb(migrate: boolean) {
  const db = await createThrowawayDb({ migrate });
  dbs.push(db);
  return db;
}

// A migration directory holding only the first `count` real migrations: "the previous release".
function previousRelease(count: number, extra: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), "release-"));
  for (const file of readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .slice(0, count)) {
    cpSync(join(MIGRATIONS_DIR, file), join(dir, file));
  }
  for (const [name, text] of Object.entries(extra)) writeFileSync(join(dir, name), text);
  return dir;
}

async function health(db: ThrowawayDb) {
  const logs: string[] = [];
  const app = await buildApp({
    config: loadConfig({ NODE_ENV: "test" }),
    logSink: { write: (line) => logs.push(line) },
    db: db.app,
  });
  const response = await app.inject({ method: "GET", url: "/health" });
  await app.close();
  return { status: response.statusCode, body: response.json() as { status: string }, logs };
}

// A table owner without superuser rights, as on the production database. The two application roles belong to the
// whole test server, so this owner gets the right to administer them, which on production it has as their creator.
async function plainOwnerDb() {
  const db = await createThrowawayDb({ migrate: false });
  dbs.push(db);
  const owner = `release_${randomBytes(6).toString("hex")}`;
  const name = new URL(db.appUrl).pathname.slice(1);
  await db.sql.unsafe(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'cflow_app') THEN CREATE ROLE cflow_app NOLOGIN; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'cflow_backup') THEN CREATE ROLE cflow_backup NOLOGIN; END IF;
    EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL; END $$;
    CREATE ROLE ${owner} LOGIN CREATEROLE PASSWORD 'throwaway';
    GRANT cflow_app, cflow_backup TO ${owner} WITH ADMIN OPTION;
    ALTER DATABASE ${name} OWNER TO ${owner};
    ALTER SCHEMA public OWNER TO ${owner}`);
  const url = new URL(db.appUrl);
  url.username = owner;
  url.password = "throwaway";
  const sql = connect(url.toString());
  return {
    db,
    sql,
    async done() {
      await sql.end();
      await db.sql.unsafe(`REASSIGN OWNED BY ${owner} TO CURRENT_USER`);
      await db.sql.unsafe(`DROP OWNED BY ${owner} CASCADE; DROP ROLE ${owner}`);
    },
  };
}

describe("release", () => {
  it("TC-HOST-007 NFR-SEC-01#1 NFR-HOST-01 the release sets up the database roles, and the server's role cannot do what the release role can", async () => {
    // Which connection settings name one of the two roles.
    for (const [url, role] of [
      ["postgres://cflow_app:a-long-throwaway-password@db.example.test/x", "cflow_app"],
      ["postgres://cflow_backup:a-long-throwaway-password@db.example.test/x", "cflow_backup"],
      ["postgres://neondb_owner:a-long-throwaway-password@db.example.test/x", undefined],
      [undefined, undefined],
    ] as const)
      expect(roleLogin(url)?.role).toBe(role);

    const { db, sql, done } = await plainOwnerDb();
    await releaseStep(sql, { backup: async () => undefined });
    await withRoleLock(() => enableRoleLogins(sql, [db.appUrl, undefined]));
    const other = "postgres://neondb_owner:a-long-throwaway-password@db.example.test/x";
    expect(await enableRoleLogins(sql, [other])).toEqual([]);
    const short = "postgres://cflow_app:too-short@db.example.test/x";
    await expect(enableRoleLogins(sql, [short])).rejects.toThrow(/at least 20 characters$/);

    const [me] = await db.app<{ role: string; owned: number }[]>`
      SELECT current_user AS role,
        (SELECT count(*)::int FROM pg_class c WHERE pg_get_userbyid(c.relowner) = current_user) AS owned`;
    expect(me).toEqual({ role: "cflow_app", owned: 0 });
    for (const forbidden of [
      "CREATE TABLE sneaky (id int)",
      "ALTER TABLE audit_entry DISABLE TRIGGER USER",
      "ALTER TABLE transaction DISABLE ROW LEVEL SECURITY",
      "UPDATE audit_entry SET reason = 'x'",
      "DELETE FROM audit_entry",
      "TRUNCATE audit_entry",
      "DELETE FROM import_batch",
      "SELECT * FROM schema_migrations",
    ])
      await expect(db.app.unsafe(forbidden), forbidden).rejects.toThrow(
        /permission denied|must be owner/,
      );
    await done();
  });

  it("TC-HOST-006 NFR-HOST-01 a release migrates the previous schema without changing the data, and a failed release leaves production as it was", async () => {
    // (1) all migrations on an empty database give exactly the schema snapshot of the repository.
    const empty = await freshDb(true);
    expect((await schemaSnapshot(empty.sql)).join("\n")).toBe(
      readFileSync(SNAPSHOT, "utf8").trimEnd(),
    );

    // (2) the previous release's schema holds data; the release step adds the new migrations; counts are unchanged.
    const previous = previousRelease(1);
    const prod = await freshDb(false);
    await releaseStep(prod.sql, { backup: async () => undefined, dir: previous });
    await prod.sql`INSERT INTO app_user (email, display_name) VALUES ('owner@example.test', ${CANARY}), ('spouse@example.test', 'Spouse')`;
    const before = await controlTotals(prod.sql);
    let backups = 0;
    const result = await releaseStep(prod.sql, { backup: async () => void (backups += 1) });
    expect(backups).toBe(1);
    expect(result.applied).toEqual([
      "0002_audit",
      "0003_backup_gates",
      "0004_ledger_core",
      "0005_rules",
      "0006_approval",
      "0007_migration_check",
      "0008_migration_acceptance",
      "0009_roles",
    ]);
    expect(result.before.counts).toEqual(before.counts);
    expect(result.unexpectedChanges).toEqual([]);
    expect((await controlTotals(prod.sql)).counts["app_user"]).toBe(2);
    expect((await health(prod)).body).toEqual({ status: "ok" });

    // (3) a release whose last migration fails midway: nothing is migrated, a backup was taken first,
    // and the previous version still serves with the same totals.
    const target = await freshDb(false);
    await releaseStep(target.sql, { backup: async () => undefined, dir: previous });
    await target.sql`INSERT INTO app_user (email) VALUES ('owner@example.test'), ('spouse@example.test')`;
    const failing = previousRelease(3, {
      "0004_broken.sql": "CREATE TABLE half_done (id int); SELECT 1 / 0;",
    });
    const snapshotBefore = await schemaSnapshot(target.sql);
    const totalsBefore = await controlTotals(target.sql);
    let backupTaken = false;
    await expect(
      releaseStep(target.sql, { backup: async () => void (backupTaken = true), dir: failing }),
    ).rejects.toThrow();
    expect(backupTaken).toBe(true);
    expect(await schemaSnapshot(target.sql)).toEqual(snapshotBefore);
    expect(await controlTotals(target.sql)).toEqual(totalsBefore);
    expect((await health(target)).status).toBe(200);

    // (3b) a release that cannot take its backup stops before changing anything.
    await expect(
      releaseStep(target.sql, {
        backup: async () => {
          throw new Error("backup failed");
        },
        dir: previousRelease(3),
      }),
    ).rejects.toThrow("backup failed");
    expect(await schemaSnapshot(target.sql)).toEqual(snapshotBefore);

    // (3c) the backup policy: a production release without an off-site backup is refused unless the owner allowed it.
    const none = (env: Record<string, string>) =>
      backupPolicy(loadConfig({ NODE_ENV: "production", ...env }));
    expect(none({})).toBe("refuse");
    expect(none({ ALLOW_RELEASE_WITHOUT_BACKUP: "false" })).toBe("refuse");
    expect(none({ ALLOW_RELEASE_WITHOUT_BACKUP: "true" })).toBe("skip");
    expect(backupPolicy(loadConfig({ NODE_ENV: "test" }))).toBe("skip");
    expect(
      none({
        BACKUP_S3_ENDPOINT: "https://storage.example.test",
        BACKUP_S3_BUCKET: "bucket",
        BACKUP_S3_ACCESS_KEY_ID: "key",
        BACKUP_S3_SECRET_ACCESS_KEY: "secret",
        BACKUP_AGE_PUBLIC_KEY: "age1examplepublickeyexamplepublickeyexamplepublickeyexamplepub",
      }),
    ).toBe("configured");

    // (4) no log line of the run contains seed data.
    const logs = (await health(prod)).logs.join("\n");
    expect(logs).not.toContain(CANARY);
    expect(logs).not.toContain("owner@example.test");
  });
});
