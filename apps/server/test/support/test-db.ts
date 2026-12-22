import { randomBytes } from "node:crypto";
import postgres from "postgres";
import { connect, type Sql } from "../../src/db/client.js";
import { migrate } from "../../src/db/migrate.js";
import { APP_ROLE, BACKUP_ROLE, enableRoleLogins } from "../../src/release/roles.js";

// Test harness (ADR 0011): one throwaway database per test file, real PostgreSQL, no mocks.
// TEST_DATABASE_URL points at an administrative connection (default: the docker compose database).
const ADMIN_URL =
  process.env["TEST_DATABASE_URL"] ?? "postgres://cflow:cflow@localhost:5432/postgres";

// Throwaway passwords of the two roles in the test server; they protect nothing.
const ROLE_PASSWORD = "throwaway-role-password";

export interface ThrowawayDb {
  /** The role that owns the tables: test set-up and checks only. The server under test never gets it. */
  sql: Sql;
  /** `cflow_app`, the role of the running server (ADR 0023): everything the application does runs as it. */
  app: Sql;
  /** `cflow_backup`, the role of the backup job. */
  backup: Sql;
  /** The connection string of the running server's role. */
  appUrl: string;
  drop(): Promise<void>;
}

function urlOf(database: string, role?: string): string {
  const url = new URL(ADMIN_URL);
  url.pathname = `/${database}`;
  if (role !== undefined) {
    url.username = role;
    url.password = ROLE_PASSWORD;
  }
  return url.toString();
}

/** Roles belong to the server that all parallel test files share: changes to them run one at a time. */
export async function withRoleLock<T>(change: () => Promise<T>): Promise<T> {
  const admin = postgres(ADMIN_URL, { max: 1, onnotice: () => undefined });
  try {
    await admin`SELECT pg_advisory_lock(hashtext('cflow-test-roles'))`;
    return await change();
  } finally {
    await admin.end();
  }
}

export async function createThrowawayDb(options: { migrate?: boolean } = {}): Promise<ThrowawayDb> {
  const name = `cflow_test_${randomBytes(6).toString("hex")}`;
  const admin = postgres(ADMIN_URL, { max: 1, onnotice: () => undefined });
  await admin.unsafe(`CREATE DATABASE ${name}`);
  // Idle connections are given back: the end-to-end stack holds a dozen of these databases at once, and their
  // pools would otherwise fill the server's connection limit and refuse the next sign-in.
  const sql = connect(urlOf(name), { idleSeconds: 2 });
  const app = connect(urlOf(name, APP_ROLE), { idleSeconds: 2 });
  const backup = connect(urlOf(name, BACKUP_ROLE), { idleSeconds: 2 });
  if (options.migrate ?? true) {
    await migrate(sql);
    await withRoleLock(() =>
      enableRoleLogins(sql, [urlOf(name, APP_ROLE), urlOf(name, BACKUP_ROLE)]),
    );
  }
  return {
    sql,
    app,
    backup,
    appUrl: urlOf(name, APP_ROLE),
    async drop() {
      await Promise.all([sql.end(), app.end(), backup.end()]);
      await admin.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      await admin.end();
    },
  };
}
