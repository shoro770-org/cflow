import type { FastifyInstance, FastifyReply } from "fastify";
import { RULE_KEYWORD_MAX, type HistoryResponse } from "@cflow/contracts";
import type { RuleList } from "@cflow/domain";
import { actorOf, type CommandDeps } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { readAs } from "../db/owner.js";
import { entityHistory } from "../history/index.js";
import {
  createRule,
  deleteRuleById,
  listRules,
  moveRule,
  RuleError,
  updateRuleFields,
  type RuleFilter,
} from "./index.js";
import { matchCount } from "./match-count.js";
import { orderPreview } from "./order-preview.js";

// HTTP surface of the rules service (M3-02; the screen is M3-08). Thin: validate the shape, call the service,
// map its errors. Every mutation carries the action `rule.change`.

export interface RuleRouteDeps extends CommandDeps {
  sql: Sql;
}

const STATUS: Record<string, number> = {
  not_found: 404,
  category_not_found: 404,
  category_cancelled: 409,
};

function fail(reply: FastifyReply, requestId: string, error: RuleError) {
  return reply.status(STATUS[error.code] ?? 400).send({
    error: { code: error.code, message: error.message, correlationId: requestId },
  });
}

const bad = (): Error => Object.assign(new Error("invalid request"), { statusCode: 400 });

const isList = (value: unknown): value is RuleList => value === "income" || value === "expense";

const optional = <T>(value: unknown, check: (v: unknown) => v is T): T | undefined => {
  if (value === undefined) return undefined;
  if (!check(value)) throw bad();
  return value;
};
const isString = (v: unknown): v is string => typeof v === "string";
const isBoolean = (v: unknown): v is boolean => typeof v === "boolean";
const isNumber = (v: unknown): v is number => typeof v === "number";

export function registerRuleRoutes(app: FastifyInstance, options: RuleRouteDeps): void {
  const { sql } = options;
  const guarded = async <T>(
    request: { id: string },
    reply: FastifyReply,
    call: () => Promise<T>,
  ) => {
    try {
      return await call();
    } catch (error) {
      if (error instanceof RuleError) return fail(reply, request.id, error);
      throw error;
    }
  };

  app.get<{ Querystring: { list?: string; q?: string; categoryId?: string } }>(
    "/api/rules",
    async (request) => {
      const { list, q, categoryId } = request.query;
      if (list !== undefined && !isList(list)) throw bad();
      const filter: RuleFilter = {
        ...(list === undefined ? {} : { list }),
        ...(q === undefined ? {} : { text: q }),
        ...(categoryId === undefined || categoryId === "" ? {} : { categoryId }),
      };
      return { rules: await readAs(sql, request, (db) => listRules(db, filter)) };
    },
  );

  // M3-08, UXD-06: the rule-order preview of the list (shadowed-by, affects, matching); reads only.
  app.get<{ Querystring: { list?: string } }>("/api/rules/order", async (request) => {
    const { list } = request.query;
    if (list !== undefined && !isList(list)) throw bad();
    return { rules: await readAs(sql, request, (db) => orderPreview(db, list)) };
  });

  // FR-RUL-07, UXD-06: the live count of rows a candidate keyword would match (reads only); with a position, the
  // earlier rules that would catch some of them first (M3-08).
  app.get<{
    Querystring: {
      list?: string;
      keyword?: string;
      wholeWord?: string;
      exceptId?: string;
      position?: string;
    };
  }>("/api/rules/match-count", async (request) => {
    const { list, keyword, wholeWord, exceptId, position } = request.query;
    if (!isList(list) || typeof keyword !== "string" || keyword.length > RULE_KEYWORD_MAX)
      throw bad();
    if (wholeWord !== undefined && wholeWord !== "true" && wholeWord !== "false") throw bad();
    if (exceptId !== undefined && typeof exceptId !== "string") throw bad();
    if (position !== undefined && !/^[1-9][0-9]{0,5}$/.test(position)) throw bad();
    const candidate = {
      list,
      keyword,
      wholeWord: wholeWord === "true",
      ...(exceptId === undefined || exceptId === "" ? {} : { exceptId }),
      ...(position === undefined ? {} : { position: Number(position) }),
    };
    return readAs(sql, request, (db) => matchCount(db, candidate));
  });

  // FR-HIS-01: the change history of one rule, oldest first; it stays readable after the rule is deleted.
  app.get<{ Params: { id: string } }>(
    "/api/rules/:id/history",
    async (request): Promise<HistoryResponse> => ({
      entries: await readAs(sql, request, (db) => entityHistory(db, "rule", request.params.id)),
    }),
  );

  app.post<{ Body: Record<string, unknown> | undefined }>(
    "/api/rules",
    { config: { action: "rule.change" } },
    async (request, reply) => {
      const body = request.body ?? {};
      if (!isList(body["list"])) throw bad();
      const keyword = optional(body["keyword"], isString);
      const targetCategoryId = optional(body["targetCategoryId"], isString);
      if (keyword === undefined || targetCategoryId === undefined) throw bad();
      const maaserFlag = optional(body["maaserFlag"], isBoolean);
      const wholeWord = optional(body["wholeWord"], isBoolean);
      const position = optional(body["position"], isNumber);
      const confirm = optional(body["confirm"], isBoolean);
      const list = body["list"];
      return guarded(request, reply, () =>
        createRule(options, actorOf(request), {
          list,
          keyword,
          targetCategoryId,
          ...(maaserFlag === undefined ? {} : { maaserFlag }),
          ...(wholeWord === undefined ? {} : { wholeWord }),
          ...(position === undefined ? {} : { position }),
          ...(confirm === undefined ? {} : { confirm }),
        }),
      );
    },
  );

  app.patch<{ Params: { id: string }; Body: Record<string, unknown> | undefined }>(
    "/api/rules/:id",
    { config: { action: "rule.change" } },
    async (request, reply) => {
      const body = request.body ?? {};
      const keyword = optional(body["keyword"], isString);
      const targetCategoryId = optional(body["targetCategoryId"], isString);
      const maaserFlag = optional(body["maaserFlag"], isBoolean);
      const wholeWord = optional(body["wholeWord"], isBoolean);
      return guarded(request, reply, () =>
        updateRuleFields(options, actorOf(request), {
          ruleId: request.params.id,
          ...(keyword === undefined ? {} : { keyword }),
          ...(targetCategoryId === undefined ? {} : { targetCategoryId }),
          ...(maaserFlag === undefined ? {} : { maaserFlag }),
          ...(wholeWord === undefined ? {} : { wholeWord }),
        }),
      );
    },
  );

  app.post<{ Params: { id: string }; Body: Record<string, unknown> | undefined }>(
    "/api/rules/:id/move",
    { config: { action: "rule.change" } },
    async (request, reply) => {
      const body = request.body ?? {};
      const position = optional(body["position"], isNumber);
      if (position === undefined) throw bad();
      const confirm = optional(body["confirm"], isBoolean);
      return guarded(request, reply, () =>
        moveRule(options, actorOf(request), {
          ruleId: request.params.id,
          position,
          ...(confirm === undefined ? {} : { confirm }),
        }),
      );
    },
  );

  app.delete<{ Params: { id: string }; Body: Record<string, unknown> | undefined }>(
    "/api/rules/:id",
    { config: { action: "rule.change" } },
    async (request, reply) => {
      const confirm = optional((request.body ?? {})["confirm"], isBoolean);
      return guarded(request, reply, () =>
        deleteRuleById(options, actorOf(request), {
          ruleId: request.params.id,
          ...(confirm === undefined ? {} : { confirm }),
        }),
      );
    },
  );
}
