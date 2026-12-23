import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { type Config, loadConfig } from "../src/config/index.js";
import { MIGRATIONS_DIR } from "../src/db/migrate.js";
import { schemaSnapshot } from "../src/db/schema-snapshot.js";
import { buildApp } from "../src/http/app.js";
import { backupPolicy, controlTotals, releaseStep } from "../src/release/index.js";
import { connect, type Sql } from "../src/db/client.js";
import {
  assertLimitedRole,
  checkConnections,
  enableRoleLogins,
  needsLimitedRole,
  openRoles,
} from "../src/release/roles.js";
import { previousRelease } from "./support/previous-release.js";
import { createThrowawayDb, withRoleLock, type ThrowawayDb } from "./support/test-db.js";

const SNAPSHOT = join(MIGRATIONS_DIR, "..", "schema.snapshot.txt");
const CANARY = "CANARY-SEED-MERCHANT-Zeta";
const dbs: ThrowawayDb[] = [];
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.drop()));
});

async function freshDb(migrate: boolean) {
  const db = await createThrowawayDb({ migrate, mainUser: false });
  dbs.push(db);
  return db;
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
    // A wrong connection setting stops the release before it touches anything, and the message names the setting only.
    const at = (user: string, rest = "@db.example.test/x") => `postgres://${user}${rest}`;
    const good = {
      NODE_ENV: "production",
      RELEASE_DATABASE_URL: at("neondb_owner:SECRET-of-the-owner-role"),
      DATABASE_URL: at("cflow_app:SECRET-a-long-password"),
      BACKUP_DATABASE_URL: at("cflow_backup:SECRET-a-long-password"),
    };
    const check = (change: Record<string, string | undefined>) =>
      checkConnections(loadConfig({ ...good, ...change }));
    expect(() => check({})).not.toThrow();
    expect(() => check({ BACKUP_DATABASE_URL: undefined })).not.toThrow();
    // Local development may use one role for everything.
    expect(() =>
      checkConnections(loadConfig({ DATABASE_URL: at("cflow:cflow", "@localhost/x") })),
    ).not.toThrow();
    const wrong: [Record<string, string | undefined>, RegExp][] = [
      // Addresses that do not parse, or parse into something else because of one character in the password.
      [
        { DATABASE_URL: at("cflow_app:SECRET/with-a-slash") },
        /^Invalid configuration: DATABASE_URL$/,
      ],
      [
        { DATABASE_URL: at("cflow_app:SECRET#with-a-hash") },
        /^Invalid configuration: DATABASE_URL$/,
      ],
      [{ DATABASE_URL: at("cflow_app:12/SECRET") }, /^Invalid configuration: DATABASE_URL$/],
      [
        { DATABASE_URL: at("cflow_app:SECRET%with-a-percent") },
        /^Invalid configuration: DATABASE_URL$/,
      ],
      [
        { DATABASE_URL: at("cflow_app:SECRET", "db.example.test/x") },
        /^Invalid configuration: DATABASE_URL$/,
      ],
      [
        { RELEASE_DATABASE_URL: at("owner:SECRET/x") },
        /^Invalid configuration: RELEASE_DATABASE_URL$/,
      ],
      [{ BACKUP_DATABASE_URL: at("x:SECRET#x") }, /^Invalid configuration: BACKUP_DATABASE_URL$/],
      [
        { MAX_ACTIVE_USERS: "", MAIN_USER_EMAIL: "SECRET" },
        /^Invalid configuration: MAIN_USER_EMAIL$/,
      ],
      // Addresses that parse and name the wrong role, a short password or another database.
      [{ DATABASE_URL: good.RELEASE_DATABASE_URL }, /^DATABASE_URL must sign in as cflow_app /],
      [
        { DATABASE_URL: at("CFLOW_APP:SECRET-a-long-password") },
        /^DATABASE_URL must sign in as cflow_app /,
      ],
      [{ DATABASE_URL: at("cflow_app:SECRET-short") }, /cflow_app needs at least 20 characters$/],
      [
        { DATABASE_URL: at("cflow_app:SECRET-a-long-password", "@db.example.test/y") },
        /the same database /,
      ],
      [{ DATABASE_URL: undefined }, /^DATABASE_URL is required /],
      [{ RELEASE_DATABASE_URL: undefined }, /^RELEASE_DATABASE_URL is required /],
      [
        { RELEASE_DATABASE_URL: good.DATABASE_URL },
        /^RELEASE_DATABASE_URL must sign in as the owner /,
      ],
      [
        { BACKUP_DATABASE_URL: good.DATABASE_URL },
        /^BACKUP_DATABASE_URL must sign in as cflow_backup /,
      ],
    ];
    for (const [change, message] of wrong) {
      expect(() => check(change)).toThrow(message);
      expect(() => check(change)).not.toThrow(/SECRET/);
    }

    const { db, sql, done } = await plainOwnerDb();
    try {
      const urls = { DATABASE_URL: db.appUrl, BACKUP_DATABASE_URL: undefined };
      const release = (beforeCommit: (tx: Sql) => Promise<void>) =>
        withRoleLock(() => releaseStep(sql, { backup: async () => undefined, beforeCommit }));
      // A role that could see more than the policies show it stops the release, and nothing of it is saved.
      const [name] = await sql<{ role: string }[]>`SELECT current_user AS role`;
      await expect(
        release(async (tx) => {
          await tx.unsafe(
            `CREATE ROLE ${name?.role ?? ""}_x; GRANT ${name?.role ?? ""}_x TO cflow_app`,
          );
          await openRoles(tx, urls);
        }),
      ).rejects.toThrow(/cflow_app has too many rights: it has the rights of another role$/);
      expect(await sql`SELECT id FROM schema_migrations`).toEqual([]);

      await release((tx) => openRoles(tx, urls));
      const other = at("neondb_owner:a-long-throwaway-password");
      expect(await enableRoleLogins(sql, [other])).toEqual([]);

      const [me] = await db.app<Record<string, unknown>[]>`
        SELECT current_user AS role, rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb AS powerful,
          (SELECT count(*)::int FROM pg_auth_members m WHERE m.member = r.oid) AS memberships,
          (SELECT count(*)::int FROM pg_class c WHERE c.relowner = r.oid) AS owned
        FROM pg_roles r WHERE rolname = current_user`;
      expect(me).toEqual({ role: "cflow_app", powerful: false, memberships: 0, owned: 0 });
      for (const forbidden of [
        "CREATE TABLE sneaky (id int)",
        "ALTER TABLE audit_entry DISABLE TRIGGER USER",
        "ALTER TABLE transaction DISABLE ROW LEVEL SECURITY",
        "UPDATE audit_entry SET reason = 'x'",
        "DELETE FROM audit_entry",
        "TRUNCATE audit_entry",
        "DELETE FROM import_batch",
        "SELECT * FROM schema_migrations",
        "UPDATE app_user SET role = 'operator'",
        "UPDATE app_user SET email = 'x@example.test'",
        "UPDATE backup_run SET ok = true",
      ])
        await expect(db.app.unsafe(forbidden), forbidden).rejects.toThrow(
          /permission denied|must be owner/,
        );
      await expect(
        db.app`INSERT INTO backup_run (kind, started_at, ok) VALUES ('scheduled', now(), true)`,
      ).rejects.toThrow(/downloads only/);

      // The start-up check: only cflow_app may serve, and only while every ledger table is protected.
      await expect(assertLimitedRole(db.app)).resolves.toBeUndefined();
      await withRoleLock(() =>
        enableRoleLogins(sql, [db.appUrl.replace("cflow_app", "cflow_backup")]),
      );
      const refusal = /^DATABASE_URL must sign in as cflow_app, .*: /.source;
      await expect(assertLimitedRole(db.backup)).rejects.toThrow(
        new RegExp(`${refusal}the setting names another role$`),
      );
      await expect(assertLimitedRole(sql)).rejects.toThrow(
        new RegExp(`${refusal}the setting names another role, .*it owns tables$`),
      );
      await sql`ALTER TABLE rule DISABLE ROW LEVEL SECURITY`;
      await expect(assertLimitedRole(db.app)).rejects.toThrow(
        new RegExp(`${refusal}row-level security is off on rule$`),
      );
      // It may be skipped only against a database on the same computer.
      const needed = (NODE_ENV: Config["NODE_ENV"], host: string) =>
        needsLimitedRole({ NODE_ENV, DATABASE_URL: at("any", `@${host}/x`) });
      expect(needed("development", "localhost:5432")).toBe(false);
      expect(needed("development", "db.example.test")).toBe(true); // NODE_ENV was forgotten at the host
      expect(needed("production", "localhost")).toBe(true);
    } finally {
      await done();
    }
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
    const result = await releaseStep(prod.sql, {
      backup: async () => void (backups += 1),
      settings: {
        "cflow.main_user_email": "owner@example.test",
        "cflow.other_users": "empty-ledger",
      },
    });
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
      "0010_owner",
      "0011_operator",
      "0012_charity_choice",
      "0015_user_access",
    ]);
    expect(result.before.counts).toEqual(before.counts);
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

    // (3c) a migration that adds or drops rows without the release knowing is undone.
    for (const statement of [
      "INSERT INTO app_user (email) VALUES ('third@example.test');",
      "DELETE FROM app_user WHERE email = 'spouse@example.test';",
    ])
      await expect(
        releaseStep(target.sql, {
          backup: async () => undefined,
          dir: previousRelease(3, { "0004_rows.sql": statement }),
        }),
      ).rejects.toThrow(/changed the number of rows of app_user: nothing was saved$/);
    expect(await schemaSnapshot(target.sql)).toEqual(snapshotBefore);
    expect(await controlTotals(target.sql)).toEqual(totalsBefore);

    // (3d) a dry run reports what the release would do, takes no backup and saves nothing.
    const rehearsal = await releaseStep(target.sql, {
      backup: () => Promise.reject(new Error("no backup in a dry run")),
      dryRun: true,
      settings: {
        "cflow.main_user_email": "owner@example.test",
        "cflow.other_users": "deactivate",
      },
    });
    expect(rehearsal.applied).toHaveLength(12);
    expect(rehearsal.before.counts).toEqual({ app_user: 2 });
    expect(rehearsal.after.counts).toMatchObject({ app_user: 2, audit_entry: 1, transaction: 0 });
    expect(await schemaSnapshot(target.sql)).toEqual(snapshotBefore);

    // (3e) the backup policy: a production release without an off-site backup is refused unless the owner allowed it.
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
