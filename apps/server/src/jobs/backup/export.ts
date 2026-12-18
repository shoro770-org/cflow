import { createHash } from "node:crypto";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { Sql } from "../../db/client.js";
import { decodeCsv, encodeCsv } from "./csv.js";

// The full-copy format (ADR 0008): a ZIP of one CSV per table plus manifest.json. Built in memory, never stored
// by the app. It is a tested contract: the same code powers the in-app download, the encrypted off-site copy,
// the restore importer and the restore drill.
export const FORMAT_VERSION = 1;

export interface ExportTable {
  name: string;
  columns: readonly string[];
  /** Columns holding JSON; they travel as JSON text. */
  json?: readonly string[];
  orderBy: string;
  /** Identity column to restart after a restore. */
  identity?: string;
}

// Parents before children. Sessions (`auth_session`), backup runs and the migration log are not data to restore.
export const EXPORT_TABLES: readonly ExportTable[] = [
  {
    name: "app_user",
    columns: ["id", "email", "google_sub", "display_name", "role", "active", "created_at"],
    orderBy: "created_at, id",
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

export async function exportFullCopy(sql: Sql, now: Date): Promise<Uint8Array> {
  const files: Record<string, Uint8Array> = {};
  const tables: Manifest["tables"] = {};
  for (const table of EXPORT_TABLES) {
    const select = table.columns.map((column) => `${column}::text AS ${column}`).join(", ");
    const rows = await sql.unsafe<Record<string, string | null>[]>(
      `SELECT ${select} FROM ${table.name} ORDER BY ${table.orderBy}`,
    );
    const csv = encodeCsv(
      table.columns,
      rows.map((row) => table.columns.map((column) => row[column] ?? null)),
    );
    files[`${table.name}.csv`] = strToU8(csv);
    tables[table.name] = { rows: rows.length, sha256: sha256(csv) };
  }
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

/** Restores a full copy into an empty, migrated database. Verifies the manifest hashes and row counts first. */
export async function restoreFullCopy(sql: Sql, zip: Uint8Array): Promise<Record<string, number>> {
  const files = unzipSync(zip);
  const manifestFile = files["manifest.json"];
  if (manifestFile === undefined) throw new RestoreError("manifest.json is missing");
  const manifest = JSON.parse(strFromU8(manifestFile)) as Manifest;
  if (manifest.format !== "cflow-full-copy" || manifest.version > FORMAT_VERSION) {
    throw new RestoreError("unsupported full-copy format");
  }
  const parsed = new Map<string, { columns: string[]; rows: (string | null)[][] }>();
  for (const table of EXPORT_TABLES) {
    const file = files[`${table.name}.csv`];
    const expected = manifest.tables[table.name];
    if (file === undefined || expected === undefined)
      throw new RestoreError(`${table.name}.csv is missing`);
    const text = strFromU8(file);
    if (sha256(text) !== expected.sha256)
      throw new RestoreError(`${table.name}.csv does not match its checksum`);
    const csv = decodeCsv(text);
    if (csv.rows.length !== expected.rows)
      throw new RestoreError(`${table.name}.csv has the wrong row count`);
    parsed.set(table.name, csv);
  }
  const counts: Record<string, number> = {};
  await sql.begin(async (tx) => {
    for (const table of EXPORT_TABLES) {
      const csv = parsed.get(table.name);
      if (csv === undefined) continue;
      const existing = await tx.unsafe<{ n: number }[]>(
        `SELECT count(*)::int AS n FROM ${table.name}`,
      );
      if ((existing[0]?.n ?? 0) > 0)
        throw new RestoreError(`${table.name} is not empty: restore needs a clean database`);
      const records = csv.rows.map((row) =>
        Object.fromEntries(
          csv.columns.map((column, index) => {
            const value = row[index] ?? null;
            return [
              column,
              value !== null && table.json?.includes(column) ? JSON.parse(value) : value,
            ];
          }),
        ),
      );
      if (records.length > 0) {
        await tx.unsafe(
          `INSERT INTO ${table.name} ${table.identity === undefined ? "" : "OVERRIDING SYSTEM VALUE"}
           SELECT * FROM jsonb_populate_recordset(null::${table.name}, $1::text::jsonb)`,
          [JSON.stringify(records)],
        );
      }
      if (table.identity !== undefined) {
        await tx.unsafe(
          `SELECT setval(pg_get_serial_sequence('${table.name}', '${table.identity}'), greatest(coalesce(max(${table.identity}), 0), 1), max(${table.identity}) IS NOT NULL) FROM ${table.name}`,
        );
      }
      counts[table.name] = records.length;
    }
  });
  return counts;
}
