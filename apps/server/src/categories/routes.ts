import type { HistoryResponse } from "@cflow/contracts";
import type { FastifyInstance, FastifyReply } from "fastify";
import { actorOf, type CommandDeps } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { readAs } from "../db/owner.js";
import { entityHistory } from "../history/index.js";
import {
  CategoryError,
  cancel,
  createParent,
  createSub,
  noRules,
  previewCancel,
  previewReactivate,
  previewReparent,
  reactivate,
  remove,
  rename,
  reparent,
  restoreRules,
  type CategoryDeps,
  type Preview,
  type RuleStore,
} from "./index.js";

// HTTP surface of the category service (M6-01). Thin: validation of the shape, then the service, which owns
// every rule (ADR 0018) and the audit entry. Mutations carry the action `category.change`.

export interface CategoryRouteDeps extends CommandDeps {
  sql: Sql;
  rules?: RuleStore;
}

export interface CategoryListItem {
  id: string;
  name: string;
  kind: string;
  parentId: string | null;
  reserved: boolean;
  status: string;
  replacementId: string | null;
  replacementName: string | null;
  transactions: number;
  approved: number;
  rules: number;
  /** Never used: no transactions, no rules, no sub categories, not a replacement (D-056). */
  deletable: boolean;
}

const CONFLICT_CODES = new Set([
  "duplicate_name",
  "name_clash",
  "used",
  "already_cancelled",
  "not_cancelled",
]);

function statusOf(error: CategoryError): number {
  if (error.code === "not_found") return 404;
  if (CONFLICT_CODES.has(error.code)) return 409;
  return 400;
}

function fail(reply: FastifyReply, requestId: string, error: CategoryError) {
  return reply.status(statusOf(error)).send({
    error: { code: error.code, message: error.message, correlationId: requestId },
  });
}

const str = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined);

function bad(): Error {
  return Object.assign(new Error("invalid request"), { statusCode: 400 });
}

const serialize = (preview: Preview & { restorableRules?: { id: string }[] }) => ({
  ...preview,
  sides: preview.sides.map((side) => ({
    ...side,
    years: side.years.map((y) => ({
      year: y.year,
      before: y.before.toString(),
      after: y.after.toString(),
    })),
  })),
});

export async function listCategories(sql: Sql, rules: RuleStore): Promise<CategoryListItem[]> {
  const rows = await sql<
    {
      id: string;
      name: string;
      kind: string;
      parent_id: string | null;
      reserved_key: string | null;
      status: string;
      replacement_id: string | null;
      replacement_name: string | null;
      tx: bigint;
      approved: bigint;
      subs: bigint;
      repl: bigint;
    }[]
  >`
    SELECT c.id, c.name, c.kind, c.parent_id, c.reserved_key, c.status, c.replacement_id,
           r.name AS replacement_name,
           (SELECT count(*) FROM transaction t WHERE t.category_id = c.id) AS tx,
           (SELECT count(*) FROM transaction t WHERE t.category_id = c.id AND t.approval_state = 'approved') AS approved,
           (SELECT count(*) FROM category s WHERE s.parent_id = c.id) AS subs,
           (SELECT count(*) FROM category s WHERE s.replacement_id = c.id) AS repl
    FROM category c LEFT JOIN category r ON r.id = c.replacement_id
    ORDER BY c.kind, lower(c.name)`;
  const reservedParents = new Set(
    rows.filter((r) => r.reserved_key !== null && r.parent_id !== null).map((r) => r.parent_id),
  );
  const out: CategoryListItem[] = [];
  for (const r of rows) {
    const ruleCount = (await rules.listTargeting(sql, r.id)).length;
    const reserved = r.reserved_key !== null || reservedParents.has(r.id);
    out.push({
      id: r.id,
      name: r.name,
      kind: r.kind,
      parentId: r.parent_id,
      reserved,
      status: r.status,
      replacementId: r.replacement_id,
      replacementName: r.replacement_name,
      transactions: Number(r.tx),
      approved: Number(r.approved),
      rules: ruleCount,
      deletable: !reserved && Number(r.tx) + Number(r.subs) + Number(r.repl) + ruleCount === 0,
    });
  }
  return out;
}

export function registerCategoryRoutes(app: FastifyInstance, options: CategoryRouteDeps): void {
  const { sql } = options;
  const deps: CategoryDeps = { ...options, rules: options.rules ?? noRules };

  // Run a service call and turn its category error into the standard error format.
  const guarded = async <T>(
    request: { id: string },
    reply: FastifyReply,
    call: () => Promise<T>,
  ) => {
    try {
      return await call();
    } catch (error) {
      if (error instanceof CategoryError) return fail(reply, request.id, error);
      throw error;
    }
  };

  app.get("/api/categories", async (request) => ({
    categories: await readAs(sql, request, (db) => listCategories(db, deps.rules)),
  }));

  app.get<{ Querystring: { op?: string; id?: string; target?: string } }>(
    "/api/categories/preview",
    async (request, reply) => {
      const { op, id, target } = request.query;
      if (id === undefined) throw bad();
      return guarded(request, reply, async () => {
        if (op === "reparent" && target !== undefined)
          return serialize(await readAs(sql, request, (db) => previewReparent(db, id, target)));
        if (op === "cancel" && target !== undefined)
          return serialize(
            await readAs(sql, request, (db) => previewCancel(db, deps.rules, id, target)),
          );
        if (op === "reactivate")
          return serialize(
            await readAs(sql, request, (db) => previewReactivate(db, deps.rules, id)),
          );
        throw bad();
      });
    },
  );

  // FR-HIS-01: the change history of one category, oldest first; it stays readable after the category is deleted.
  app.get<{ Params: { id: string } }>(
    "/api/categories/:id/history",
    async (request): Promise<HistoryResponse> => ({
      entries: await readAs(sql, request, (db) => entityHistory(db, "category", request.params.id)),
    }),
  );

  app.post<{ Body: { name?: unknown; kind?: unknown; parentId?: unknown; reason?: unknown } }>(
    "/api/categories",
    { config: { action: "category.change" } },
    async (request, reply) => {
      const { name, kind, parentId, reason } = request.body ?? {};
      if (typeof name !== "string") throw bad();
      const extra = str(reason) === undefined ? {} : { reason: str(reason) as string };
      return guarded(request, reply, async () => {
        if (typeof parentId === "string") {
          const id = await createSub(deps, actorOf(request), { name, parentId, ...extra });
          return reply.status(201).send({ id });
        }
        if (kind !== "income" && kind !== "expense") throw bad();
        const id = await createParent(deps, actorOf(request), { name, kind, ...extra });
        return reply.status(201).send({ id });
      });
    },
  );

  app.patch<{ Params: { id: string }; Body: { name?: unknown; reason?: unknown } }>(
    "/api/categories/:id",
    { config: { action: "category.change" } },
    async (request, reply) => {
      const { name, reason } = request.body ?? {};
      if (typeof name !== "string") throw bad();
      const extra = str(reason) === undefined ? {} : { reason: str(reason) as string };
      return guarded(request, reply, async () => {
        await rename(deps, actorOf(request), { categoryId: request.params.id, name, ...extra });
        return { ok: true };
      });
    },
  );

  app.post<{
    Params: { id: string };
    Body: { newParentId?: unknown; confirm?: unknown; reason?: unknown };
  }>(
    "/api/categories/:id/reparent",
    { config: { action: "category.change" } },
    async (request, reply) => {
      const { newParentId, confirm, reason } = request.body ?? {};
      if (typeof newParentId !== "string") throw bad();
      const extra = str(reason) === undefined ? {} : { reason: str(reason) as string };
      return guarded(request, reply, () =>
        reparent(deps, actorOf(request), {
          categoryId: request.params.id,
          newParentId,
          confirm: confirm === true,
          ...extra,
        }),
      );
    },
  );

  app.post<{
    Params: { id: string };
    Body: { replacementId?: unknown; confirm?: unknown; reason?: unknown };
  }>(
    "/api/categories/:id/cancel",
    { config: { action: "category.change" } },
    async (request, reply) => {
      const { replacementId, confirm, reason } = request.body ?? {};
      if (typeof replacementId !== "string") throw bad();
      const extra = str(reason) === undefined ? {} : { reason: str(reason) as string };
      return guarded(request, reply, () =>
        cancel(deps, actorOf(request), {
          categoryId: request.params.id,
          replacementId,
          confirm: confirm === true,
          ...extra,
        }),
      );
    },
  );

  app.post<{
    Params: { id: string };
    Body: { confirm?: unknown; restoreRules?: unknown; reason?: unknown };
  }>(
    "/api/categories/:id/reactivate",
    { config: { action: "category.change" } },
    async (request, reply) => {
      const { confirm, restoreRules: restore, reason } = request.body ?? {};
      const extra = str(reason) === undefined ? {} : { reason: str(reason) as string };
      return guarded(request, reply, async () => {
        const input = { categoryId: request.params.id, confirm: confirm === true };
        const result = await reactivate(deps, actorOf(request), { ...input, ...extra });
        const restored =
          restore === true
            ? await restoreRules(deps, actorOf(request), input)
            : { rulesRestored: 0 };
        return { ...result, ...restored };
      });
    },
  );

  app.delete<{ Params: { id: string }; Body: { confirm?: unknown; reason?: unknown } }>(
    "/api/categories/:id",
    { config: { action: "category.change" } },
    async (request, reply) => {
      const { confirm, reason } = request.body ?? {};
      const extra = str(reason) === undefined ? {} : { reason: str(reason) as string };
      return guarded(request, reply, async () => {
        await remove(deps, actorOf(request), {
          categoryId: request.params.id,
          confirm: confirm === true,
          ...extra,
        });
        return { ok: true };
      });
    },
  );
}
