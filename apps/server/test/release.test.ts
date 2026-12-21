import { cpSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadConfig } from "../src/config/index.js";
import { MIGRATIONS_DIR } from "../src/db/migrate.js";
import { schemaSnapshot } from "../src/db/schema-snapshot.js";
import { buildApp } from "../src/http/app.js";
import { backupPolicy, controlTotals, releaseStep } from "../src/release/index.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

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
    db: db.sql,
  });
  const response = await app.inject({ method: "GET", url: "/health" });
  await app.close();
  return { status: response.statusCode, body: response.json() as { status: string }, logs };
}

describe("release", () => {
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
