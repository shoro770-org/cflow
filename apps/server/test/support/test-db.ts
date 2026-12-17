import { randomBytes } from "node:crypto";
import postgres from "postgres";
import { connect, type Sql } from "../../src/db/client.js";
import { migrate } from "../../src/db/migrate.js";

// Test harness (ADR 0011): one throwaway database per test file, real PostgreSQL, no mocks.
// TEST_DATABASE_URL points at an administrative connection (default: the docker compose database).
const ADMIN_URL =
  process.env["TEST_DATABASE_URL"] ?? "postgres://cflow:cflow@localhost:5432/postgres";

export interface ThrowawayDb {
  sql: Sql;
  url: string;
  drop(): Promise<void>;
}

export async function createThrowawayDb(options: { migrate?: boolean } = {}): Promise<ThrowawayDb> {
  const name = `cflow_test_${randomBytes(6).toString("hex")}`;
  const admin = postgres(ADMIN_URL, { max: 1, onnotice: () => undefined });
  await admin.unsafe(`CREATE DATABASE ${name}`);
  const url = new URL(ADMIN_URL);
  url.pathname = `/${name}`;
  const sql = connect(url.toString());
  if (options.migrate ?? true) await migrate(sql);
  return {
    sql,
    url: url.toString(),
    async drop() {
      await sql.end();
      await admin.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      await admin.end();
    },
  };
}
