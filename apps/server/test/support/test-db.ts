import { randomBytes } from "node:crypto";
import postgres from "postgres";
import { connect, type Sql } from "../../src/db/client.js";
import { migrate } from "../../src/db/migrate.js";
import { OWNER_SETTING } from "../../src/db/owner.js";
import { APP_ROLE, BACKUP_ROLE, enableRoleLogins } from "../../src/release/roles.js";

// Test harness (ADR 0011): one throwaway database per test file, real PostgreSQL, no mocks.
// TEST_DATABASE_URL points at an administrative connection (default: the docker compose database).
const ADMIN_URL =
  process.env["TEST_DATABASE_URL"] ?? "postgres://cflow:cflow@localhost:5432/postgres";

// Throwaway passwords of the two roles in the test server; they protect nothing. Roles belong to the whole server, so
// a test run also resets the login of a development server that uses the same one: start that server again afterwards.
const ROLE_PASSWORD = "throwaway-role-password";

/** The id of the first user a test adds: the owner of everything the test sets up through `db.sql`. */
export const MAIN_USER_ID = "00000000-0000-4000-8000-00000000000a";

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

const MAIN_USER_TRIGGERS = `
  CREATE FUNCTION test_main_user_id() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM app_user) THEN
      NEW.id := '${MAIN_USER_ID}';
      NEW.role := 'operator';
    END IF;
    RETURN NEW;
  END $$;
  CREATE TRIGGER test_main_user_id BEFORE INSERT ON app_user FOR EACH ROW EXECUTE FUNCTION test_main_user_id();
  CREATE FUNCTION test_main_user_data() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    PERFORM cflow_starter_data(NEW.id);
    -- As the release leaves the user who was there before (migration 0012).
    UPDATE setting SET value = '"on"' WHERE owner_id = NEW.id AND key = 'charity_tracking';
    UPDATE setting SET value = '1000' WHERE owner_id = NEW.id AND key = 'extra_percentage_hundredths';
    UPDATE setting SET value = 'false' WHERE owner_id = NEW.id AND key = 'income_counts_for_maaser';
    RETURN NULL;
  END $$;
  CREATE TRIGGER test_main_user_data AFTER INSERT ON app_user FOR EACH ROW
    WHEN (NEW.id = '${MAIN_USER_ID}') EXECUTE FUNCTION test_main_user_data();`;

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

/**
 * `db.sql` works on the data set of the main user, so a test sets up rows without naming an owner. The first user a
 * test inserts becomes that user, is the operator, and gets the starter rows, as at a first sign-in. `mainUser: false` leaves the
 * database as the migrations left it (a restore target, a release rehearsal).
 */
export async function createThrowawayDb(
  options: { migrate?: boolean; mainUser?: boolean } = {},
): Promise<ThrowawayDb> {
  const name = `cflow_test_${randomBytes(6).toString("hex")}`;
  const admin = postgres(ADMIN_URL, { max: 1, onnotice: () => undefined });
  await admin.unsafe(`CREATE DATABASE ${name}`);
  // Small pools, and idle connections are given back: the end-to-end stack holds a dozen of these databases at once,
  // and their pools would otherwise fill the server's connection limit and refuse the next sign-in.
  const pool = { idleSeconds: 2, max: 5 };
  const mainUser = options.mainUser ?? options.migrate ?? true;
  const sql = connect(urlOf(name), {
    ...pool,
    ...(mainUser ? { settings: { [OWNER_SETTING]: MAIN_USER_ID } } : {}),
  });
  const app = connect(urlOf(name, APP_ROLE), pool);
  const backup = connect(urlOf(name, BACKUP_ROLE), pool);
  if (options.migrate ?? true) {
    await migrate(sql);
    if (mainUser) await sql.unsafe(MAIN_USER_TRIGGERS);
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
