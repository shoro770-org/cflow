import type { Sql } from "../../db/client.js";
import { encryptBackup } from "./encrypt.js";
import { exportFullCopy } from "./export.js";
import { errorKind } from "./operator-command.js";
import type { ObjectStore } from "./storage.js";

export interface BackupDeps {
  sql: Sql;
  store: ObjectStore;
  /** The owner's PUBLIC age key. */
  publicKey: string;
  now: () => Date;
}

/** Key of the off-site object: one per run, named by UTC timestamp only (no data in names). */
export function objectKey(at: Date): string {
  return `cflow-${at.toISOString().replaceAll(":", "-").replace(/\..*$/, "")}Z.zip.age`;
}

/** Builds the full copy, encrypts it, uploads it, and records the run (times, size, result: no data). `failure` is
 * the kind of the error, one word that is safe to log. */
export async function runBackup(
  deps: BackupDeps,
): Promise<{ ok: boolean; sizeBytes: number | null; failure?: string }> {
  const startedAt = deps.now();
  let id: string | undefined;
  try {
    const run = await deps.sql<{ id: string }[]>`
      INSERT INTO backup_run (kind, started_at) VALUES ('scheduled', ${startedAt}) RETURNING id`;
    id = run[0]?.id;
    const encrypted = await encryptBackup(
      await exportFullCopy(deps.sql, startedAt),
      deps.publicKey,
    );
    await deps.store.put(objectKey(startedAt), encrypted);
    await deps.sql`UPDATE backup_run SET ok = true, finished_at = ${deps.now()}, size_bytes = ${encrypted.length} WHERE id = ${id ?? ""}`;
    return { ok: true, sizeBytes: encrypted.length };
  } catch (error) {
    const kind = errorKind(error);
    // A role that may not even record a run (42501), such as the server's own, is not the role of the backup.
    if (id === undefined)
      return { ok: false, sizeBytes: null, failure: kind === "42501" ? "role_is_limited" : kind };
    await deps.sql`UPDATE backup_run SET ok = false, finished_at = ${deps.now()} WHERE id = ${id}`;
    return { ok: false, sizeBytes: null, failure: kind };
  }
}

export const BANNER_AFTER_MS = 36 * 60 * 60 * 1000;

export interface BackupStatus {
  lastBackupAt: string | null;
  lastDownloadAt: string | null;
  /** True after 36 hours without a successful backup, or when the latest run failed (ADR 0022). */
  banner: boolean;
}

/** The state of the off-site backup (the whole system) and the last copy that the signed-in user downloaded. */
export async function backupStatus(sql: Sql, now: Date): Promise<BackupStatus> {
  const last = await sql<{ started_at: Date; ok: boolean }[]>`
    SELECT started_at, ok FROM backup_run WHERE kind = 'scheduled' ORDER BY id DESC LIMIT 1`;
  const okRun = await sql<{ started_at: Date }[]>`
    SELECT started_at FROM backup_run WHERE kind = 'scheduled' AND ok ORDER BY id DESC LIMIT 1`;
  const download = await sql<{ started_at: Date }[]>`
    SELECT occurred_at AS started_at FROM audit_entry WHERE action = 'backup.download' ORDER BY id DESC LIMIT 1`;
  const lastOk = okRun[0]?.started_at;
  const stale = lastOk === undefined || now.getTime() - lastOk.getTime() > BANNER_AFTER_MS;
  return {
    lastBackupAt: lastOk?.toISOString() ?? null,
    lastDownloadAt: download[0]?.started_at.toISOString() ?? null,
    banner: last[0]?.ok === false || (last[0] !== undefined && stale),
  };
}
