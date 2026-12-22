import { createHash } from "node:crypto";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { Sql } from "../../db/client.js";
import { setOwner } from "../../db/owner.js";
import { decodeCsv, encodeCsv } from "./csv.js";

// The full-copy format (ADR 0008): a ZIP of one CSV per table plus manifest.json. Built in memory, never stored
// by the app. It is a tested contract: the same code powers the in-app download, the encrypted off-site copy,
// the restore importer and the restore drill. Version 2 holds the whole ledger (version 1 held users and the
// audit trail only, and is not restored).
export const FORMAT_VERSION = 2;

export interface ExportTable {
  name: string;
  columns: readonly string[];
  /** Columns holding JSON; they travel as JSON text and are restored from that exact text. */
  json?: readonly string[];
  orderBy: string;
  /** Identity column to restart after a restore. */
  identity?: string;
  /** The migrations insert rows here (providers, reserved categories, system rules, default settings): a restore
   * replaces them with the copy's rows, so ids and edited labels come back as they were. */
  seeded?: boolean;
  /** Guard triggers that check a CHANGE (cancelled targets, replacement chains, batch status) are switched off
   * for the restore transaction only: they would refuse history that was valid when it was written (a row that
   * still points at a category cancelled later). Constraints and foreign keys stay on. */
  bypassGuards?: boolean;
}

// Every table that holds data, parents before children: this is the export order and the restore order. Not
// data to restore: sessions (`auth_session`), backup runs (`backup_run`) and the migration log
// (`schema_migrations`); the restore drill (TC-BAK-002) fails when a table or column is neither here nor there.
// Uploaded files are never stored, so no file content can be in a copy (TC-IMP-050).
export const NOT_EXPORTED = ["auth_session", "backup_run", "schema_migrations"] as const;

export const EXPORT_TABLES: readonly ExportTable[] = [
  {
    name: "app_user",
    columns: ["id", "email", "google_sub", "display_name", "role", "active", "created_at"],
    orderBy: "created_at, id",
  },
  {
    name: "provider",
    columns: ["code", "name_he", "kind", "history_only"],
    orderBy: "code",
    seeded: true,
  },
  {
    name: "account",
    columns: [
      "id",
      "key",
      "provider_code",
      "display_name",
      "source_identifiers",
      "opening_balance_minor",
      "active",
    ],
    orderBy: "key",
  },
  {
    name: "category",
    columns: [
      "id",
      "name",
      "kind",
      "parent_id",
      "reserved_key",
      "sort_order",
      "status",
      "replacement_id",
      "cancelled_at",
      "cancelled_by",
      "cancel_reason",
    ],
    orderBy: "id",
    seeded: true,
    bypassGuards: true,
  },
  {
    name: "import_batch",
    columns: [
      "id",
      "kind",
      "status",
      "provider_code",
      "file_name",
      "committed_at",
      "committed_by",
      "rows_added",
      "rows_duplicate",
      "rows_unparseable",
      "file_date_min",
      "file_date_max",
      "export_local_at",
      "first_row",
      "last_row",
      "report",
      "template_snapshot",
      "undone_at",
      "undone_by",
      "undo_reason",
    ],
    json: ["first_row", "last_row", "report", "template_snapshot"],
    orderBy: "committed_at, id",
  },
  {
    name: "rule",
    columns: [
      "id",
      "list",
      "position",
      "keyword",
      "keyword_norm",
      "match_mode",
      "is_system",
      "target_category_id",
      "maaser_flag",
      "created_at",
      "created_by",
      "updated_at",
      "updated_by",
    ],
    orderBy: "list, position, id",
    seeded: true,
    bypassGuards: true,
  },
  {
    name: "transaction",
    columns: [
      "id",
      "id_version",
      "content_key",
      "occurrence",
      "identity_status",
      "import_batch_id",
      "account_id",
      "original_date",
      "billing_date",
      "installment_no",
      "installment_total",
      "effective_date",
      "effective_date_source",
      "effective_date_reason",
      "direction",
      "amount_minor",
      "type",
      "is_refund",
      "description",
      "description_norm",
      "provider_ref",
      "id_extras",
      "category_id",
      "maaser_flag",
      "classification_source",
      "classified_rule_id",
      "notes",
      "approval_state",
      "approved_at",
      "approved_by",
      "created_at",
      "updated_at",
    ],
    orderBy: "id",
    bypassGuards: true,
  },
  {
    name: "migration_check",
    columns: ["id", "account_id", "passed", "counts", "checked_by", "checked_at"],
    json: ["counts"],
    orderBy: "checked_at, id",
  },
  {
    name: "migration_acceptance",
    columns: ["id", "batch_id", "accepted_by", "accepted_at", "skipped_accounts"],
    orderBy: "accepted_at, id",
  },
  {
    name: "setting",
    columns: ["key", "value"],
    json: ["value"],
    orderBy: "key",
    seeded: true,
  },
  {
    name: "gate_record",
    columns: ["name", "recorded_at", "passed", "detail"],
    json: ["detail"],
    orderBy: "name",
  },
  {
    name: "audit_entry",
    columns: [
      "id",
      "occurred_at",
      "actor_user_id",
      "action",
      "entity_type",
      "entity_id",
      "changes",
      "reason",
      "operation_id",
      "details",
    ],
    json: ["changes", "details"],
    orderBy: "id",
    identity: "id",
  },
];

export interface Manifest {
  format: "cflow-full-copy";
  version: number;
  createdAt: string;
  tables: Record<string, { rows: number; sha256: string }>;
}

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
const ident = (name: string) => `"${name}"`;

/** The full copy as the caller's database role sees it; with an owner, that owner's data set is the open one. */
export async function exportFullCopy(sql: Sql, now: Date, ownerId?: string): Promise<Uint8Array> {
  const files: Record<string, Uint8Array> = {};
  const tables: Manifest["tables"] = {};
  // One snapshot for all tables, so a write during the export cannot leave a child row without its parent.
  await sql.begin("isolation level repeatable read read only", async (tx) => {
    if (ownerId !== undefined) await setOwner(tx, ownerId);
    for (const table of EXPORT_TABLES) {
      const select = table.columns
        .map((column) => `${ident(column)}::text AS ${ident(column)}`)
        .join(", ");
      const rows = await tx.unsafe<Record<string, string | null>[]>(
        `SELECT ${select} FROM ${ident(table.name)} ORDER BY ${table.orderBy}`,
      );
      const csv = encodeCsv(
        table.columns,
        rows.map((row) => table.columns.map((column) => row[column] ?? null)),
      );
      files[`${table.name}.csv`] = strToU8(csv);
      tables[table.name] = { rows: rows.length, sha256: sha256(csv) };
    }
  });
  const manifest: Manifest = {
    format: "cflow-full-copy",
    version: FORMAT_VERSION,
    createdAt: now.toISOString(),
    tables,
  };
  files["manifest.json"] = strToU8(JSON.stringify(manifest, null, 2));
  return zipSync(files);
}

export class RestoreError extends Error {}

/** One CSV row as a JSON object for jsonb_populate_recordset: JSON columns keep their exact text (no number is
 * re-parsed), every other value is the database's own text form. */
function recordJson(table: ExportTable, row: readonly (string | null)[]): string {
  const fields = table.columns.map((column, index) => {
    const value = row[index] ?? null;
    const json = value !== null && table.json?.includes(column) ? value : JSON.stringify(value);
    return `${JSON.stringify(column)}:${json}`;
  });
  return `{${fields.join(",")}}`;
}

const INSERT_CHUNK = 2000;

/**
 * Restores a full copy into a new, migrated database (runbook docs/runbooks/restore.md). Verifies the manifest,
 * checksums, columns and row counts first. Refuses a database that holds any data beyond what the migrations
 * seed; the seeded rows are replaced by the copy's. Everything happens in one database transaction: a failure
 * leaves the database as it was.
 */
export async function restoreFullCopy(sql: Sql, zip: Uint8Array): Promise<Record<string, number>> {
  const files = unzipSync(zip);
  const manifestFile = files["manifest.json"];
  if (manifestFile === undefined) throw new RestoreError("manifest.json is missing");
  const manifest = JSON.parse(strFromU8(manifestFile)) as Manifest;
  if (manifest.format !== "cflow-full-copy" || manifest.version !== FORMAT_VERSION) {
    throw new RestoreError("unsupported full-copy format");
  }
  const parsed = new Map<string, (string | null)[][]>();
  for (const table of EXPORT_TABLES) {
    const file = files[`${table.name}.csv`];
    const expected = manifest.tables[table.name];
    if (file === undefined || expected === undefined)
      throw new RestoreError(`${table.name}.csv is missing`);
    const text = strFromU8(file);
    if (sha256(text) !== expected.sha256)
      throw new RestoreError(`${table.name}.csv does not match its checksum`);
    const csv = decodeCsv(text);
    if (csv.columns.join(",") !== table.columns.join(","))
      throw new RestoreError(`${table.name}.csv does not have the expected columns`);
    if (csv.rows.length !== expected.rows)
      throw new RestoreError(`${table.name}.csv has the wrong row count`);
    parsed.set(table.name, csv.rows);
  }
  const counts: Record<string, number> = {};
  await sql.begin(async (tx) => {
    // A clean target: only the rows the migrations seed. Any user, ledger row or audit entry means live data.
    for (const table of EXPORT_TABLES.filter((t) => t.seeded !== true)) {
      const existing = await tx.unsafe<{ n: number }[]>(
        `SELECT count(*)::int AS n FROM ${ident(table.name)}`,
      );
      if ((existing[0]?.n ?? 0) > 0)
        throw new RestoreError(`${table.name} is not empty: restore needs a clean database`);
    }
    for (const table of EXPORT_TABLES.filter((t) => t.bypassGuards === true)) {
      await tx.unsafe(`ALTER TABLE ${ident(table.name)} DISABLE TRIGGER USER`);
    }
    // Children before parents when clearing the seed (rules point at categories).
    for (const table of [...EXPORT_TABLES].reverse().filter((t) => t.seeded === true)) {
      await tx.unsafe(`DELETE FROM ${ident(table.name)}`);
    }
    for (const table of EXPORT_TABLES) {
      const rows = parsed.get(table.name) ?? [];
      const columns = table.columns.map(ident).join(", ");
      // One statement per chunk; a table that refers to itself (category) fits one chunk, so its foreign keys
      // are checked once all of its rows are in.
      for (let start = 0; start < rows.length; start += INSERT_CHUNK) {
        const records = rows
          .slice(start, start + INSERT_CHUNK)
          .map((row) => recordJson(table, row));
        await tx.unsafe(
          `INSERT INTO ${ident(table.name)} (${columns}) ${table.identity === undefined ? "" : "OVERRIDING SYSTEM VALUE"}
           SELECT ${columns} FROM jsonb_populate_recordset(null::${ident(table.name)}, $1::text::jsonb)`,
          [`[${records.join(",")}]`],
        );
      }
      if (table.identity !== undefined) {
        await tx.unsafe(
          `SELECT setval(pg_get_serial_sequence('${table.name}', '${table.identity}'), greatest(coalesce(max(${ident(table.identity)}), 0), 1), max(${ident(table.identity)}) IS NOT NULL) FROM ${ident(table.name)}`,
        );
      }
      counts[table.name] = rows.length;
    }
    for (const table of EXPORT_TABLES.filter((t) => t.bypassGuards === true)) {
      await tx.unsafe(`ALTER TABLE ${ident(table.name)} ENABLE TRIGGER USER`);
    }
    // The app needs each reserved category exactly once (FR-CAT-03); a copy without them is not a ledger.
    const reserved = await tx<{ n: number }[]>`
      SELECT count(DISTINCT reserved_key)::int AS n FROM category WHERE reserved_key IS NOT NULL`;
    if (reserved[0]?.n !== 3) throw new RestoreError("the copy lacks a reserved category");
  });
  return counts;
}
