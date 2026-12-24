import { createHash } from "node:crypto";
import type { Sql } from "../db/client.js";
import { migrate, type MigrateOptions } from "../db/migrate.js";

// The release step (ADR 0014): pre-release backup, then ONE transaction with the control totals before, the pending
// migrations, the control totals after and the logins of the database roles. Whatever goes wrong in it leaves the
// database exactly as it was, so the previous version keeps working on the schema it knows.
// Control totals are counts only (never amounts or text) so they are safe to log.
export interface ControlTotals {
  counts: Record<string, number>;
  hash: string;
}

// No migration adds or removes a row here unless `declaredChanges` says so.
const FIXED_TABLES = [
  "app_user",
  "account",
  "import_batch",
  "transaction",
  "audit_entry",
  "migration_check",
  "migration_acceptance",
] as const;
// Migrations add starter rows here for each user, so these are counted and logged but not compared.
const SEEDED_TABLES = ["category", "rule", "setting"] as const;

export async function controlTotals(sql: Sql): Promise<ControlTotals> {
  const counts: Record<string, number> = {};
  for (const table of [...FIXED_TABLES, ...SEEDED_TABLES]) {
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

type Settings = NonNullable<MigrateOptions["settings"]>;

/** The row-count changes that a pending migration makes on purpose, exactly. */
async function declaredChanges(
  tx: Sql,
  pending: readonly string[],
  settings: Settings,
): Promise<Record<string, number>> {
  // 0010 writes one audit entry for each user it deactivates.
  if (!pending.includes("0010_owner") || settings["cflow.other_users"] !== "deactivate") return {};
  const [others] = await tx<{ n: number }[]>`
    SELECT count(*)::int AS n FROM app_user
    WHERE active AND lower(email) <> lower(btrim(${settings["cflow.main_user_email"] ?? ""}))`;
  return { audit_entry: others?.n ?? 0 };
}

export interface ReleaseOptions extends Pick<MigrateOptions, "dir" | "settings"> {
  /** The pre-release backup (F-08). The release stops if it fails: nothing is migrated without a backup. */
  backup: () => Promise<void>;
  /** Runs last inside the transaction: the logins and the limits of the database roles (`openRoles`). */
  beforeCommit?: (tx: Sql) => Promise<void>;
  /** Does everything except the backup, then undoes it: shows the counts that the real release would give. */
  dryRun?: boolean;
}

export interface ReleaseResult {
  applied: readonly string[];
  before: ControlTotals;
  after: ControlTotals;
}

class DryRunDone extends Error {}

export async function releaseStep(sql: Sql, options: ReleaseOptions): Promise<ReleaseResult> {
  const { dir, settings = {}, dryRun = false } = options;
  let before: ControlTotals = { counts: {}, hash: "" };
  let declared: Record<string, number> = {};
  let result: ReleaseResult | undefined;
  if (!dryRun) await options.backup();
  try {
    await migrate(sql, {
      ...(dir === undefined ? {} : { dir }),
      settings,
      atomic: true,
      before: async (tx, pending) => {
        // The previous version is still serving. The release waits a short time for its open work and then gives up,
        // instead of holding some tables while it waits for others.
        await tx`SET LOCAL lock_timeout = '10s'`;
        before = await controlTotals(tx);
        if (pending.length === 0) return;
        const present = FIXED_TABLES.filter((table) => table in before.counts);
        if (present.length > 0) {
          // Nobody writes from here on, so the two counts can differ only by what a migration did.
          await tx`LOCK TABLE ${tx(present)} IN SHARE ROW EXCLUSIVE MODE`;
          before = await controlTotals(tx);
          declared = await declaredChanges(tx, pending, settings);
        }
      },
      after: async (tx, applied) => {
        const after = applied.length === 0 ? before : await controlTotals(tx);
        const changed = FIXED_TABLES.filter(
          (table) =>
            table in before.counts &&
            after.counts[table] !== (before.counts[table] ?? 0) + (declared[table] ?? 0),
        );
        if (changed.length > 0)
          throw new Error(
            `The release changed the number of rows of ${changed.join(", ")}: nothing was saved`,
          );
        await options.beforeCommit?.(tx);
        result = { applied, before, after };
        if (dryRun) throw new DryRunDone();
      },
    });
  } catch (error) {
    if (!(error instanceof DryRunDone)) throw error;
  }
  if (result === undefined) throw new Error("The release did not run");
  return result;
}

export type BackupPolicy = "configured" | "skip" | "refuse";

/**
 * What the release does about the pre-release backup (ADR 0008 layer 4). With the off-site backup fully configured it
 * runs. Otherwise a production release refuses, unless the owner set ALLOW_RELEASE_WITHOUT_BACKUP=true (decision of
 * 2026-12-20: off-site backup deferred); outside production it is skipped.
 */
export function backupPolicy(config: {
  NODE_ENV: string;
  allowReleaseWithoutBackup: boolean;
  BACKUP_S3_ENDPOINT?: string | undefined;
  BACKUP_S3_BUCKET?: string | undefined;
  BACKUP_S3_ACCESS_KEY_ID?: string | undefined;
  BACKUP_S3_SECRET_ACCESS_KEY?: string | undefined;
  BACKUP_AGE_PUBLIC_KEY?: string | undefined;
}): BackupPolicy {
  const configured = [
    config.BACKUP_S3_ENDPOINT,
    config.BACKUP_S3_BUCKET,
    config.BACKUP_S3_ACCESS_KEY_ID,
    config.BACKUP_S3_SECRET_ACCESS_KEY,
    config.BACKUP_AGE_PUBLIC_KEY,
  ].every((value) => value !== undefined);
  if (configured) return "configured";
  return config.NODE_ENV !== "production" || config.allowReleaseWithoutBackup ? "skip" : "refuse";
}
