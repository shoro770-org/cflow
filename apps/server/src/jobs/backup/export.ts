import { createHash } from "node:crypto";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { Sql } from "../../db/client.js";
import { setOwner } from "../../db/owner.js";
import { decodeCsv, encodeCsv } from "./csv.js";
import { OperatorError } from "./operator-command.js";

// The full-copy format (ADR 0008): a ZIP of one CSV per table plus manifest.json. Built in memory, never stored
// by the app. It is a tested contract: the same code powers the in-app download, the encrypted off-site copy,
// the restore importer and the restore drill. Version 3 says whose each ledger row is (ADR 0023); versions 1 and
// 2 are from before that and are not restored.
export const FORMAT_VERSION = 3;
const FORMAT_WITHOUT_OWNER = 2;

export interface ExportTable {
  name: string;
  columns: readonly string[];
  /** Columns holding JSON; they travel as JSON text and are restored from that exact text. */
  json?: readonly string[];
  orderBy: string;
  /** Identity column to restart after a restore. */
  identity?: string;
  /** The migrations insert rows here (providers): a restore replaces them with the copy's rows, so edited labels
   * come back as they were. */
  seeded?: boolean;
  /** Guard triggers that check a CHANGE (cancelled targets, replacement chains, batch status) are switched off
   * for the restore transaction only: they would refuse history that was valid when it was written (a row that
   * still points at a category cancelled later). Constraints and foreign keys stay on. */
  bypassGuards?: boolean;
  /** Columns that name a user (who owns the row, who acted). */
  userColumns?: readonly string[];
}

// Every table that holds data, parents before children: this is the export order and the restore order. Not
// data to restore: sessions (`auth_session`), backup runs (`backup_run`) and the migration log
// (`schema_migrations`); the restore drill (TC-BAK-002) fails when a table or column is neither here nor there.
// Uploaded files are never stored, so no file content can be in a copy (TC-IMP-050).
export const NOT_EXPORTED = ["auth_session", "backup_run", "schema_migrations"] as const;

export const EXPORT_TABLES: readonly ExportTable[] = [
  {
    name: "app_user",
    columns: [
      "id",
      "email",
      "google_sub",
      "display_name",
      "role",
      "active",
      "created_at",
      "binding_open_until",
    ],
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
      "owner_id",
      "id",
      "key",
      "provider_code",
      "display_name",
      "source_identifiers",
      "opening_balance_minor",
      "active",
    ],
    orderBy: "owner_id, key",
  },
  {
    name: "category",
    columns: [
      "owner_id",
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
    userColumns: ["cancelled_by"],
    orderBy: "id",
    bypassGuards: true,
  },
  {
    name: "import_batch",
    columns: [
      "owner_id",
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
    userColumns: ["committed_by", "undone_by"],
    json: ["first_row", "last_row", "report", "template_snapshot"],
    orderBy: "committed_at, id",
  },
  {
    name: "rule",
    columns: [
      "owner_id",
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
    userColumns: ["created_by", "updated_by"],
    orderBy: "owner_id, list, position",
    bypassGuards: true,
  },
  {
    name: "transaction",
    columns: [
      "owner_id",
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
    userColumns: ["approved_by"],
    orderBy: "owner_id, id",
    bypassGuards: true,
  },
  {
    name: "migration_check",
    columns: ["owner_id", "id", "account_id", "passed", "counts", "checked_by", "checked_at"],
    userColumns: ["checked_by"],
    json: ["counts"],
    orderBy: "checked_at, id",
  },
  {
    name: "migration_acceptance",
    columns: ["owner_id", "id", "batch_id", "accepted_by", "accepted_at", "skipped_accounts"],
    userColumns: ["accepted_by"],
    orderBy: "accepted_at, id",
  },
  {
    name: "setting",
    columns: ["owner_id", "key", "value"],
    json: ["value"],
    orderBy: "owner_id, key",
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
      "owner_id",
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
    userColumns: ["actor_user_id"],
    json: ["changes", "details"],
    orderBy: "id",
    identity: "id",
  },
];

export interface Manifest {
  format: "cflow-full-copy";
  version: number;
  createdAt: string;
  /** One user's own copy, or everything (the backup job). */
  scope: "whole-database" | "one-user";
  tables: Record<string, { rows: number; sha256: string }>;
}

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
const ident = (name: string) => `"${name}"`;
const columnText = (columns: readonly string[]) =>
  columns.map((column) => `${ident(column)}::text AS ${ident(column)}`).join(", ");

/** The ledger tables: every row has an owner. */
export const OWNED_TABLES = EXPORT_TABLES.filter((table) => table.columns.includes("owner_id"));

/** The address that stands for a user who is only named as the author of a change. Nobody can sign in with it. */
export const placeholderEmail = (userId: string) => `user-${userId}@removed.invalid`;

/**
 * What a personal copy holds of the tables without an owner (NFR-PRIV-01#4): the user's own row; everyone else only
 * where the user's history names them as the author of a change, by the name that the history shows and without
 * e-mail or Google id; and no record of the whole system.
 */
function personalRows(table: ExportTable): string | undefined {
  if (table.name === "gate_record")
    return `SELECT ${columnText(table.columns)} FROM gate_record WHERE false`;
  if (table.name !== "app_user") return undefined;
  const authors = OWNED_TABLES.flatMap((owned) =>
    (owned.userColumns ?? []).map((column) => `SELECT ${ident(column)} FROM ${ident(owned.name)}`),
  ).join(" UNION ");
  return `SELECT ${columnText(table.columns)} FROM (
      SELECT * FROM app_user WHERE id = cflow_owner()
      UNION ALL
      SELECT u.id, 'user-' || u.id || '@removed.invalid', NULL, u.display_name, 'member', false, o.created_at, NULL::timestamptz
      FROM app_user u, app_user o WHERE o.id = cflow_owner() AND u.id <> o.id AND u.id IN (${authors})
    ) people ORDER BY created_at, id`;
}

/**
 * The registry as this database has it. The pre-release backup runs the new code on the schema of the previous
 * release: a column or table that a pending migration adds is not there yet, so the file is what the previous
 * release would have written, and that release restores it. Read from the catalog, not from the information schema:
 * a column that the role may not read has to fail, not to disappear from the backup.
 */
async function presentTables(tx: Sql): Promise<ExportTable[]> {
  const rows = await tx<{ name: string }[]>`
    SELECT c.relname || '.' || a.attname AS name FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE c.relnamespace = 'public'::regnamespace AND a.attnum > 0 AND NOT a.attisdropped`;
  const present = new Set(rows.map((row) => row.name));
  return EXPORT_TABLES.map((table) => {
    const has = (column: string) => present.has(`${table.name}.${column}`);
    return {
      ...table,
      columns: table.columns.filter(has),
      orderBy: table.orderBy.split(", ").filter(has).join(", "),
    };
  }).filter((table) => table.columns.length > 0);
}

/** Row-level security hides rows without an error, so a role that is limited to one user would back up nothing. */
async function assertSeesEveryRow(tx: Sql, tables: readonly ExportTable[]): Promise<void> {
  const hidden = await tx`
    SELECT 1 FROM unnest(${tables.map((table) => table.name)}::text[]) AS t (name)
    WHERE row_security_active(t.name) AND NOT EXISTS (
      SELECT 1 FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = t.name AND p.qual = 'true'
        AND p.permissive = 'PERMISSIVE' AND p.cmd IN ('SELECT', 'ALL') AND current_user = ANY (p.roles))`;
  if (hidden.length > 0)
    throw new OperatorError(
      "this database role does not see every user's rows: BACKUP_DATABASE_URL must sign in as cflow_backup",
      "role_is_limited",
    );
}

/**
 * The full copy. Without an owner: the whole database (the backup job, as the role that may read it). With an owner:
 * the copy of that one user, as the running server's role sees their data set.
 */
export async function exportFullCopy(sql: Sql, now: Date, ownerId?: string): Promise<Uint8Array> {
  const files: Record<string, Uint8Array> = {};
  const tables: Manifest["tables"] = {};
  let registry = EXPORT_TABLES;
  // One snapshot for all tables, so a write during the export cannot leave a child row without its parent.
  await sql.begin("isolation level repeatable read read only", async (tx) => {
    if (ownerId !== undefined) await setOwner(tx, ownerId);
    else {
      registry = await presentTables(tx as unknown as Sql);
      await assertSeesEveryRow(tx as unknown as Sql, registry);
    }
    for (const table of registry) {
      const rows = await tx.unsafe<Record<string, string | null>[]>(
        (ownerId === undefined ? undefined : personalRows(table)) ??
          `SELECT ${columnText(table.columns)} FROM ${ident(table.name)} ORDER BY ${table.orderBy}`,
      );
      const csv = encodeCsv(
        table.columns,
        rows.map((row) => table.columns.map((column) => row[column] ?? null)),
      );
      files[`${table.name}.csv`] = strToU8(csv);
      tables[table.name] = { rows: rows.length, sha256: sha256(csv) };
    }
  });
  // Every user has at least their reserved categories.
  if ((tables["app_user"]?.rows ?? 0) > 0 && (tables["category"]?.rows ?? 0) === 0)
    throw new OperatorError("the backup has users but no ledger", "empty_backup");
  const manifest: Manifest = {
    format: "cflow-full-copy",
    version: registry.some((table) => table.columns.includes("owner_id"))
      ? FORMAT_VERSION
      : FORMAT_WITHOUT_OWNER,
    createdAt: now.toISOString(),
    scope: ownerId === undefined ? "whole-database" : "one-user",
    tables,
  };
  files["manifest.json"] = strToU8(JSON.stringify(manifest, null, 2));
  return zipSync(files);
}

export class RestoreError extends OperatorError {}

/** A copy can be altered: only a complete JSON value may go in as it is, because a fragment could add fields to the
 * row around it, the owner included. */
function isJsonText(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

/** One CSV row as a JSON object for jsonb_populate_recordset: JSON columns keep their exact text (no number is
 * re-parsed), every other value is the database's own text form. */
function recordJson(table: ExportTable, row: readonly (string | null)[]): string {
  const fields = table.columns.map((column, index) => {
    const value = row[index] ?? null;
    const isJson = value !== null && table.json?.includes(column) === true;
    if (isJson && !isJsonText(value))
      throw new RestoreError(`${table.name}.csv holds a broken value in ${column}`);
    const json = isJson ? value : JSON.stringify(value);
    return `${JSON.stringify(column)}:${json}`;
  });
  return `{${fields.join(",")}}`;
}

const INSERT_CHUNK = 2000;

/** Inserts the rows of a copy as they are, ids and times included. */
export async function insertRows(
  sql: Sql,
  table: ExportTable,
  rows: readonly (readonly (string | null)[])[],
): Promise<void> {
  const columns = table.columns.map(ident).join(", ");
  // One statement per chunk; a table that refers to itself (category) fits one chunk, so its foreign keys are
  // checked once all of its rows are in.
  for (let start = 0; start < rows.length; start += INSERT_CHUNK) {
    const records = rows.slice(start, start + INSERT_CHUNK).map((row) => recordJson(table, row));
    await sql.unsafe(
      `INSERT INTO ${ident(table.name)} (${columns}) ${table.identity === undefined ? "" : "OVERRIDING SYSTEM VALUE"}
       SELECT ${columns} FROM jsonb_populate_recordset(null::${ident(table.name)}, $1::text::jsonb)`,
      [`[${records.join(",")}]`],
    );
  }
}

/**
 * Restores a full copy into a new, migrated database (runbook docs/runbooks/restore.md). Verifies the manifest,
 * checksums, columns and row counts first. Refuses a database that holds any data beyond what the migrations
 * seed; the seeded rows are replaced by the copy's. Everything happens in one database transaction: a failure
 * leaves the database as it was.
 */
export async function restoreFullCopy(
  sql: Sql,
  zip: Uint8Array,
  options: { oneUser?: boolean } = {},
): Promise<Record<string, number>> {
  const { rows: parsed, scope } = readFullCopy(zip);
  if (scope === "one-user" && options.oneUser !== true)
    throw new RestoreError(
      "this file holds ONE user, everyone else is missing from it: add --one-user to restore it as a whole database",
    );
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
      await insertRows(tx as unknown as Sql, table, rows);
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
    // Every data set needs each reserved category exactly once (FR-CAT-03); without them it is not a ledger. At
    // least one data set has to be there: an empty copy restores nothing.
    const [reserved] = await tx<{ owners: number; complete: number }[]>`
      SELECT count(*)::int AS owners, (count(*) FILTER (WHERE n = 3))::int AS complete FROM (
        SELECT o.owner_id, count(c.reserved_key) AS n
        FROM (SELECT owner_id FROM account UNION SELECT owner_id FROM category UNION SELECT owner_id FROM setting
              UNION SELECT owner_id FROM import_batch) o
        LEFT JOIN category c ON c.owner_id = o.owner_id
        GROUP BY o.owner_id) s`;
    if (reserved === undefined || reserved.owners === 0 || reserved.owners !== reserved.complete)
      throw new RestoreError("the copy lacks a reserved category");
  });
  return counts;
}

export interface FullCopy {
  createdAt: string;
  scope: Manifest["scope"];
  /** The rows per table, in the column order of the registry. */
  rows: Map<string, (string | null)[][]>;
}

function readManifest(files: Record<string, Uint8Array>): Manifest {
  const file = files["manifest.json"];
  if (file === undefined) throw new RestoreError("manifest.json is missing");
  try {
    return JSON.parse(strFromU8(file)) as Manifest;
  } catch {
    throw new RestoreError("manifest.json is broken");
  }
}

function unzip(zip: Uint8Array): Record<string, Uint8Array> {
  try {
    return unzipSync(zip);
  } catch {
    throw new RestoreError("the file is not a full copy (ZIP)");
  }
}

/**
 * Opens a copy and checks its manifest, checksums, columns and row counts. The checksums find damage, not intent:
 * whoever holds a copy can change it and correct them.
 */
export function readFullCopy(zip: Uint8Array): FullCopy {
  const files = unzip(zip);
  const manifest = readManifest(files);
  if (manifest.format === "cflow-full-copy" && manifest.version < FORMAT_VERSION)
    throw new RestoreError(
      `this copy has format ${manifest.version}, from before every row had an owner: docs/runbooks/restore.md, "A copy from before the owner"`,
    );
  if (manifest.format !== "cflow-full-copy" || manifest.version !== FORMAT_VERSION)
    throw new RestoreError("unsupported full-copy format");
  if (manifest.scope !== "one-user" && manifest.scope !== "whole-database")
    throw new RestoreError("the manifest does not say what the copy holds");
  const createdAt = new Date(manifest.createdAt);
  if (Number.isNaN(createdAt.getTime())) throw new RestoreError("the manifest has no date");
  const rows: FullCopy["rows"] = new Map();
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
    rows.set(table.name, csv.rows);
  }
  return { createdAt: createdAt.toISOString(), scope: manifest.scope, rows };
}
