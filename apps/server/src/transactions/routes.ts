import { isRestorableField, type HistoryResponse } from "@cflow/contracts";
import type { FastifyInstance, FastifyReply } from "fastify";
import type { CommandDeps } from "../command/index.js";
import type { Sql } from "../db/client.js";
import {
  classify,
  classifyBulk,
  clearManualMark,
  history,
  restore,
  setNotes,
  TransactionError,
} from "./index.js";

// HTTP surface of the transaction edit (M3-04), the bulk assignment of the work queue (M3-05) and the history
// restore (M3-09). Thin: validate the shape, call the service, map its errors.
export interface TransactionRouteDeps extends CommandDeps {
  sql: Sql;
}

const STATUS: Record<string, number> = {
  not_found: 404,
  entry_not_found: 404,
  category_not_found: 404,
  category_cancelled: 409,
  unclassify_approved: 409,
  kind_mismatch: 409,
  confirmation_required: 409,
};

function fail(reply: FastifyReply, requestId: string, error: TransactionError) {
  return reply.status(STATUS[error.code] ?? 400).send({
    error: { code: error.code, message: error.message, correlationId: requestId },
  });
}

const bad = (): Error => Object.assign(new Error("invalid request"), { statusCode: 400 });

export function registerTransactionRoutes(
  app: FastifyInstance,
  options: TransactionRouteDeps,
): void {
  const { sql } = options;
  const actor = (request: { session: { userId: string } | null }) => ({
    userId: request.session?.userId ?? "",
  });
  const guarded = async <T>(
    request: { id: string },
    reply: FastifyReply,
    call: () => Promise<T>,
  ) => {
    try {
      return await call();
    } catch (error) {
      if (error instanceof TransactionError) return fail(reply, request.id, error);
      throw error;
    }
  };

  app.patch<{
    Params: { id: string };
    Body: { categoryId?: unknown; maaserFlag?: unknown; reason?: unknown };
  }>(
    "/api/transactions/:id/classification",
    { config: { action: "transaction.classify" } },
    async (request, reply) => {
      const { categoryId, maaserFlag, reason } = request.body ?? {};
      if (categoryId !== undefined && typeof categoryId !== "string") throw bad();
      if (maaserFlag !== undefined && typeof maaserFlag !== "boolean") throw bad();
      if (reason !== undefined && typeof reason !== "string") throw bad();
      return guarded(request, reply, () =>
        classify(options, actor(request), {
          transactionId: request.params.id,
          ...(categoryId === undefined ? {} : { categoryId }),
          ...(maaserFlag === undefined ? {} : { maaserFlag }),
          ...(reason === undefined ? {} : { reason }),
        }),
      );
    },
  );

  // FR-RUL-06: one category (and optionally one flag) for selected rows; approved rows are skipped and listed.
  app.post<{
    Body: {
      ids?: unknown;
      categoryId?: unknown;
      maaserFlag?: unknown;
      reason?: unknown;
      confirm?: unknown;
    };
  }>(
    "/api/transactions/classification",
    { config: { action: "transaction.classify" } },
    async (request, reply) => {
      const { ids, categoryId, maaserFlag, reason, confirm } = request.body ?? {};
      if (!Array.isArray(ids) || !ids.every((id): id is string => typeof id === "string"))
        throw bad();
      if (typeof categoryId !== "string") throw bad();
      if (maaserFlag !== undefined && typeof maaserFlag !== "boolean") throw bad();
      if (reason !== undefined && typeof reason !== "string") throw bad();
      if (confirm !== undefined && typeof confirm !== "boolean") throw bad();
      return guarded(request, reply, () =>
        classifyBulk(options, actor(request), {
          ids,
          categoryId,
          ...(maaserFlag === undefined ? {} : { maaserFlag }),
          ...(reason === undefined ? {} : { reason }),
          ...(confirm === undefined ? {} : { confirm }),
        }),
      );
    },
  );

  app.patch<{ Params: { id: string }; Body: { notes?: unknown } }>(
    "/api/transactions/:id/notes",
    { config: { action: "transaction.note" } },
    async (request, reply) => {
      const { notes } = request.body ?? {};
      if (typeof notes !== "string") throw bad();
      return guarded(request, reply, () =>
        setNotes(options, actor(request), { transactionId: request.params.id, notes }),
      );
    },
  );

  // FR-RUL-11#3: the current rules classify the row at once; refused for an approved row that would become unclassified.
  app.post<{ Params: { id: string } }>(
    "/api/transactions/:id/clear-manual-mark",
    { config: { action: "transaction.clear_manual_mark" } },
    async (request, reply) =>
      guarded(request, reply, () =>
        clearManualMark(options, actor(request), { transactionId: request.params.id }),
      ),
  );

  app.get<{ Params: { id: string } }>(
    "/api/transactions/:id/history",
    async (request): Promise<HistoryResponse> => ({
      entries: await history(sql, request.params.id),
    }),
  );

  // FR-HIS-02: restore the previous value of one field of one history entry; a new audited change.
  app.post<{ Params: { id: string }; Body: { entryId?: unknown; field?: unknown } }>(
    "/api/transactions/:id/restore",
    { config: { action: "transaction.restore" } },
    async (request, reply) => {
      const { entryId, field } = request.body ?? {};
      if (typeof entryId !== "string" || !isRestorableField(field)) throw bad();
      return guarded(request, reply, () =>
        restore(options, actor(request), { transactionId: request.params.id, entryId, field }),
      );
    },
  );
}
