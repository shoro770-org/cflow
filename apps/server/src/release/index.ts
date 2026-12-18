import { createHash } from "node:crypto";
import type { Sql } from "../db/client.js";
import { migrate, type MigrateOptions } from "../db/migrate.js";

// The release step (ADR 0014): control totals before, pre-release backup, atomic migrations, control totals after.
// Control totals are counts only (never amounts or text) so they are safe to log; ledger sums join them with M1.
export interface ControlTotals {
  counts: Record<string, number>;
  hash: string;
}

const COUNTED_TABLES = ["app_user", "audit_entry"] as const;

export async function controlTotals(sql: Sql): Promise<ControlTotals> {
  const counts: Record<string, number> = {};
  for (const table of COUNTED_TABLES) {
    const exists = await sql<
      { present: boolean }[]
    >`SELECT to_regclass(${table}) IS NOT NULL AS present`;
    if (exists[0]?.present !== true) continue;
    const rows = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM ${sql(table)}`;
    counts[table] = rows[0]?.n ?? 0;
  }
  const hash = createHash("sha256").update(JSON.stringify(counts)).digest("hex").slice(0, 16);
  return { counts, hash };
}

export interface ReleaseOptions extends Omit<MigrateOptions, "atomic"> {
  /** The pre-release backup (F-08). The release stops if it fails: nothing is migrated without a backup. */
  backup: () => Promise<void>;
  /** Tables whose row count the release declares it will change (a data-rewriting release). */
  expectedChangedTables?: readonly string[];
}

export interface ReleaseResult {
  applied: string[];
  before: ControlTotals;
  after: ControlTotals;
  /** Tables whose counts changed without the release declaring it: the owner is told to roll back. */
  unexpectedChanges: string[];
}

export async function releaseStep(sql: Sql, options: ReleaseOptions): Promise<ReleaseResult> {
  const before = await controlTotals(sql);
  await options.backup();
  const applied = await migrate(sql, { ...options, atomic: true });
  const after = await controlTotals(sql);
  const declared = new Set(options.expectedChangedTables ?? []);
  const unexpectedChanges = Object.keys(before.counts).filter(
    (table) => before.counts[table] !== after.counts[table] && !declared.has(table),
  );
  return { applied, before, after, unexpectedChanges };
}
