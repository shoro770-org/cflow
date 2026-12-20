import type { FastifyInstance } from "fastify";
import {
  checkSpec,
  getView,
  isGroupable,
  querySpecSchema,
  SpecError,
  type QuerySpec,
  type ViewDef,
} from "@cflow/contracts";
import type { Sql } from "../db/client.js";
import { queryGroups, queryRows, queryTotals, queryValues } from "./builder.js";

// Read-only query endpoints of the generic query layer (ADR 0016, FR-XC-01/02). The spec travels as a JSON
// query parameter, so these are GET routes: they change nothing and need no action.
// A bad spec or an unknown view is a plain 400 or 404 in the standard error format.

function badRequest(): Error {
  return Object.assign(new Error("invalid request"), { statusCode: 400 });
}

function notFound(): Error {
  return Object.assign(new Error("not found"), { statusCode: 404 });
}

function resolveView(id: string): ViewDef {
  const view = getView(id);
  if (view === undefined) throw notFound();
  return view;
}

function readSpec(view: ViewDef, raw: unknown): QuerySpec {
  let json: unknown = {};
  if (typeof raw === "string" && raw !== "") {
    try {
      json = JSON.parse(raw);
    } catch {
      throw badRequest();
    }
  } else if (raw !== undefined && typeof raw !== "string") {
    throw badRequest();
  }
  const parsed = querySpecSchema.safeParse(json);
  if (!parsed.success) throw badRequest();
  try {
    checkSpec(view, parsed.data);
  } catch (error) {
    if (error instanceof SpecError) throw badRequest();
    throw error;
  }
  return parsed.data;
}

interface ViewParams {
  view: string;
}
interface SpecQuery {
  spec?: unknown;
}

export function registerQueryRoutes(app: FastifyInstance, options: { sql: Sql }): void {
  const { sql } = options;

  app.get<{ Params: ViewParams; Querystring: SpecQuery }>(
    "/api/views/:view/rows",
    async (request) => {
      const view = resolveView(request.params.view);
      return queryRows(sql, view, readSpec(view, request.query.spec));
    },
  );

  app.get<{ Params: ViewParams; Querystring: SpecQuery }>(
    "/api/views/:view/totals",
    async (request) => {
      const view = resolveView(request.params.view);
      return queryTotals(sql, view, readSpec(view, request.query.spec));
    },
  );

  app.get<{ Params: ViewParams; Querystring: SpecQuery }>(
    "/api/views/:view/groups",
    async (request) => {
      const view = resolveView(request.params.view);
      const spec = readSpec(view, request.query.spec);
      if (spec.groupBy === undefined) throw badRequest();
      return queryGroups(sql, view, spec);
    },
  );

  app.get<{ Params: ViewParams; Querystring: { column?: string } }>(
    "/api/views/:view/values",
    async (request) => {
      const view = resolveView(request.params.view);
      const col = view.columns.find((c) => c.id === request.query.column);
      if (col === undefined || !isGroupable(col)) throw badRequest();
      return queryValues(sql, view, col.id);
    },
  );
}
