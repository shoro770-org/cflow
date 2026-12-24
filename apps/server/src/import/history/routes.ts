import type { FastifyInstance, FastifyReply } from "fastify";
import type { Sql } from "../../db/client.js";
import { readAs } from "../../db/owner.js";
import { actorOf, allowEverything, type Policy } from "../../command/index.js";
import type { MigrationLog } from "../../migration/log.js";
import { isConfirmation, previewUndo, undoImport, UndoError } from "../undo/index.js";

export interface HistoryRouteOptions {
  sql: Sql;
  now: () => Date;
  policy?: Policy;
  /** The undo of a migration is a step of its attempt. */
  log: MigrationLog;
  /** Writes the standard error body (ADR 0006). */
  fail: (reply: FastifyReply, status: number, code: string, requestId: string) => FastifyReply;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_REASON = 500;

interface DetailRow {
  id: string;
  kind: string;
  status: string;
  provider: string | null;
  file_name: string | null;
  committed_at: string;
  committed_by: string | null;
  rows_added: number;
  rows_duplicate: number;
  rows_unparseable: number;
  file_date_min: string | null;
  file_date_max: string | null;
  export_local_at: string | null;
  first_row: unknown;
  last_row: unknown;
  report: unknown;
  undone_at: string | null;
  undone_by: string | null;
  undo_reason: string | null;
}

const STATUS_FOR: Record<string, number> = {
  not_found: 404,
  already_undone: 409,
  confirmation_required: 400,
  confirmation_stale: 409,
};

/**
 * History routes (FR-IMP-10, FR-IMP-13). The list is the generic view `history` (/api/views/history/rows);
 * these routes add the batch details, the server-computed undo warning and the undo itself.
 */
export function registerHistoryRoutes(app: FastifyInstance, options: HistoryRouteOptions): void {
  const { sql, fail } = options;

  app.get<{ Params: { id: string } }>("/api/import/history/:id", async (request, reply) => {
    if (request.session === null) return fail(reply, 401, "unauthenticated", request.id);
    if (!UUID.test(request.params.id)) return fail(reply, 404, "not_found", request.id);
    const [b] = await readAs(
      sql,
      request,
      (db) => db<DetailRow[]>`
      SELECT id, kind, status, provider_code AS provider, file_name,
        to_char(committed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS committed_at,
        committed_by::text, rows_added, rows_duplicate, rows_unparseable,
        to_char(file_date_min, 'YYYY-MM-DD') AS file_date_min, to_char(file_date_max, 'YYYY-MM-DD') AS file_date_max,
        to_char(export_local_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS export_local_at,
        first_row, last_row, report,
        to_char(undone_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS undone_at,
        undone_by::text, undo_reason
      FROM import_batch WHERE id = ${request.params.id}`,
    );
    if (b === undefined) return fail(reply, 404, "not_found", request.id);
    return {
      batch: {
        id: b.id,
        kind: b.kind,
        status: b.status,
        provider: b.provider,
        fileName: b.file_name,
        committedAt: b.committed_at,
        committedBy: b.committed_by,
        rowsAdded: b.rows_added,
        rowsDuplicate: b.rows_duplicate,
        rowsUnparseable: b.rows_unparseable,
        dateMin: b.file_date_min,
        dateMax: b.file_date_max,
        exportLocalAt: b.export_local_at,
        firstRow: b.first_row,
        lastRow: b.last_row,
        report: b.report,
        undoneAt: b.undone_at,
        undoneBy: b.undone_by,
        undoReason: b.undo_reason,
      },
    };
  });

  app.get<{ Params: { id: string } }>(
    "/api/import/history/:id/undo-preview",
    async (request, reply) => {
      if (request.session === null) return fail(reply, 401, "unauthenticated", request.id);
      const preview = UUID.test(request.params.id)
        ? await readAs(sql, request, (db) => previewUndo(db, request.params.id))
        : undefined;
      if (preview === undefined) return fail(reply, 404, "not_found", request.id);
      return { preview };
    },
  );

  app.post<{ Params: { id: string }; Body: { reason?: unknown; confirm?: unknown } | null }>(
    "/api/import/history/:id/undo",
    { config: { action: "import.undo", migration: "undo" } },
    async (request, reply) => {
      const session = request.session;
      if (session === null) return fail(reply, 401, "unauthenticated", request.id);
      if (!UUID.test(request.params.id)) return fail(reply, 404, "not_found", request.id);
      const { reason, confirm } = request.body ?? {};
      if (
        reason !== undefined &&
        reason !== null &&
        (typeof reason !== "string" || reason.length > MAX_REASON)
      ) {
        return fail(reply, 400, "invalid_request", request.id);
      }
      const trace = options.log.of(request);
      const [migration] = await readAs(
        sql,
        request,
        (db) =>
          db`SELECT 1 FROM import_batch WHERE id = ${request.params.id} AND kind = 'migration'`,
      );
      if (migration !== undefined) trace.isMigration();
      trace.at("saving");
      try {
        const result = await undoImport(
          { sql, policy: options.policy ?? allowEverything, now: options.now },
          actorOf(request),
          request.params.id,
          {
            reason: typeof reason === "string" && reason.trim() !== "" ? reason.trim() : null,
            confirm: isConfirmation(confirm) ? confirm : undefined,
          },
        );
        trace.count({ count: result.removed });
        return result;
      } catch (error) {
        if (error instanceof UndoError) {
          return fail(reply, STATUS_FOR[error.code] ?? 400, error.code, request.id);
        }
        throw error;
      }
    },
  );
}
