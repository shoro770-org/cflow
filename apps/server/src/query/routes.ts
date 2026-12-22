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
import { readAs } from "../db/owner.js";
import { queryCategories, queryMatrix, querySummary } from "./dashboard.js";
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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
      const spec = readSpec(view, request.query.spec);
      return readAs(sql, request, (db) => queryRows(db, view, spec));
    },
  );

  app.get<{ Params: ViewParams; Querystring: SpecQuery }>(
    "/api/views/:view/totals",
    async (request) => {
      const view = resolveView(request.params.view);
      const spec = readSpec(view, request.query.spec);
      return readAs(sql, request, (db) => queryTotals(db, view, spec));
    },
  );

  app.get<{ Params: ViewParams; Querystring: SpecQuery }>(
    "/api/views/:view/groups",
    async (request) => {
      const view = resolveView(request.params.view);
      const spec = readSpec(view, request.query.spec);
      if (spec.groupBy === undefined) throw badRequest();
      return readAs(sql, request, (db) => queryGroups(db, view, spec));
    },
  );

  app.get<{ Params: ViewParams; Querystring: { column?: string } }>(
    "/api/views/:view/values",
    async (request) => {
      const view = resolveView(request.params.view);
      const col = view.columns.find((c) => c.id === request.query.column);
      if (col === undefined || !isGroupable(col)) throw badRequest();
      return readAs(sql, request, (db) => queryValues(db, view, col.id));
    },
  );

  // Dashboard aggregates (M1-05, FR-DASH-01..06): the same spec (period and filters) as the table endpoints.
  app.get<{ Querystring: SpecQuery }>("/api/dashboard/summary", async (request) => {
    const spec = readSpec(resolveView("ledger"), request.query.spec);
    return readAs(sql, request, (db) => querySummary(db, spec));
  });

  app.get<{ Querystring: SpecQuery & { parent?: string } }>(
    "/api/dashboard/categories",
    async (request) => {
      const { parent } = request.query;
      if (parent !== undefined && (typeof parent !== "string" || !UUID.test(parent))) {
        throw badRequest();
      }
      const spec = readSpec(resolveView("ledger"), request.query.spec);
      return readAs(sql, request, (db) => queryCategories(db, spec, parent));
    },
  );

  app.get<{ Querystring: SpecQuery }>("/api/dashboard/matrix", async (request) => {
    const spec = readSpec(resolveView("ledger"), request.query.spec);
    return readAs(sql, request, (db) => queryMatrix(db, spec));
  });
}
