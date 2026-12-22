import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Sql } from "./client.js";

export const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), "migrations");

const MIGRATION_FILE = /^\d{4}_[a-z0-9_]+\.sql$/;

export interface MigrateOptions {
  dir?: string;
  /**
   * All pending migrations in ONE transaction: a failure anywhere leaves the database exactly as it was.
   * Used by the release step (ADR 0014); local development may apply each migration on its own.
   */
  atomic?: boolean;
  /** Database settings for the transaction that applies the migrations (0010 reads who owns the existing data). */
  settings?: Readonly<Record<string, string | undefined>>;
  /** With `atomic` only: both run inside the same transaction, so an error in either one undoes everything. */
  before?: (tx: Sql, pending: readonly string[]) => Promise<void>;
  after?: (tx: Sql, applied: readonly string[]) => Promise<void>;
}

/**
 * Applies the plain SQL migrations in file-name order, forward only. A migration that already ran (recorded in
 * schema_migrations) is skipped. Returns the ids applied now.
 */
export async function migrate(sql: Sql, options: MigrateOptions = {}): Promise<string[]> {
  const dir = options.dir ?? MIGRATIONS_DIR;
  const files = (await readdir(dir)).filter((name) => MIGRATION_FILE.test(name)).sort();
  await sql`CREATE TABLE IF NOT EXISTS schema_migrations (
    id text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`;
  const done = new Set(
    (await sql<{ id: string }[]>`SELECT id FROM schema_migrations`).map((r) => r.id),
  );
  const pending = files.filter((file) => !done.has(file.replace(/\.sql$/, "")));
  const pendingIds = pending.map((file) => file.replace(/\.sql$/, ""));
  const prepare = async (run: Sql) => {
    for (const [name, value] of Object.entries(options.settings ?? {}))
      if (value !== undefined) await run`SELECT set_config(${name}, ${value}, true)`;
  };
  const apply = async (run: Sql) => {
    await prepare(run);
    await options.before?.(run, pendingIds);
    const applied: string[] = [];
    for (const file of pending) {
      const id = file.replace(/\.sql$/, "");
      await run.unsafe(await readFile(join(dir, file), "utf8"));
      await run`INSERT INTO schema_migrations (id) VALUES (${id})`;
      applied.push(id);
    }
    await options.after?.(run, applied);
    return applied;
  };
  if (options.atomic === true)
    return (await sql.begin((tx) => apply(tx as unknown as Sql))) as string[];
  const applied: string[] = [];
  for (const file of pending) {
    const id = file.replace(/\.sql$/, "");
    const text = await readFile(join(dir, file), "utf8");
    await sql.begin(async (tx) => {
      await prepare(tx as unknown as Sql);
      await tx.unsafe(text);
      await tx`INSERT INTO schema_migrations (id) VALUES (${id})`;
    });
    applied.push(id);
  }
  return applied;
}
