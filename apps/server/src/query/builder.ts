import {
  isGroupable,
  type ColumnDef,
  type Filter,
  type GroupsResult,
  type QuerySpec,
  type RowsResult,
  type TotalsResult,
  type ValuesResult,
  type ViewDef,
  type ViewRow,
} from "@cflow/contracts";
import type { Sql } from "../db/client.js";

// The one query builder (ADR 0016). Every column expression comes from the registry (trusted constants);
// every value from the request goes in as a bound parameter. Rows, totals, group subtotals and column values
// all use the SAME where clause, so a table, its totals and a chart agree by construction.
//
// Shape: WITH v AS (SELECT <every column expression AS id> FROM <view>) SELECT ... FROM v WHERE <filters>.
// Computed columns (signed effect, running balance) are therefore filterable and sortable, and a window
// function is evaluated over the whole view, not over the filtered rows.

const COLLATION = '"und-x-icu"';

const q = (id: string): string => `v."${id}"`;
const labelAlias = (col: ColumnDef): string => `v."${col.id}__label"`;

export interface Built {
  text: string;
  params: (string | boolean | string[])[];
}

export class Params {
  readonly values: (string | boolean | string[])[] = [];
  add(value: string | boolean | string[]): string {
    this.values.push(value);
    return `$${this.values.length}`;
  }
}

export function withClause(view: ViewDef): string {
  const parts: string[] = [];
  for (const col of view.columns) {
    parts.push(`${col.expr} AS "${col.id}"`);
    if (col.type === "enum") parts.push(`${col.labelExpr ?? col.expr} AS "${col.id}__label"`);
  }
  for (const [name, expr] of Object.entries(view.helpers ?? {})) parts.push(`${expr} AS "${name}"`);
  return `WITH v AS (SELECT ${parts.join(", ")} FROM ${view.from})`;
}

function filterSql(view: ViewDef, filter: Filter, params: Params): string | undefined {
  const col = view.columns.find((c) => c.id === filter.column);
  if (col === undefined) throw new Error(`unknown column ${filter.column}`);
  const ref = q(col.id);
  switch (filter.op) {
    case "contains": {
      // Documented rule: the typed text is trimmed; an empty text filters nothing. Case-insensitive.
      const text = filter.value.trim();
      if (text === "") return undefined;
      return `position(lower(${params.add(text)}) in lower(${ref})) > 0`;
    }
    case "range": {
      const cast = col.type === "date" ? "date" : "bigint";
      const parts: string[] = [];
      if (filter.min !== undefined) parts.push(`${ref} >= ${params.add(filter.min)}::${cast}`);
      if (filter.max !== undefined) parts.push(`${ref} <= ${params.add(filter.max)}::${cast}`);
      return parts.length === 0 ? undefined : parts.join(" AND ");
    }
    case "in": {
      const present = filter.values.filter((value): value is string => value !== null);
      const withEmpty = filter.values.includes(null);
      const clauses: string[] = [];
      if (present.length > 0) clauses.push(`${ref} = ANY(${params.add(present)}::text[])`);
      if (withEmpty) clauses.push(`${ref} IS NULL`);
      return clauses.length === 0 ? "FALSE" : `(${clauses.join(" OR ")})`;
    }
    case "is":
      return `${ref} = ${params.add(filter.value)}::boolean`;
    case "is_empty": {
      const empty = col.type === "text" ? `(${ref} IS NULL OR ${ref} = '')` : `${ref} IS NULL`;
      return filter.value ? empty : `NOT ${empty}`;
    }
  }
}

/** The filter conditions of a spec, bound into `params`; the one WHERE builder shared with the dashboard aggregates. */
export function filterClauses(view: ViewDef, spec: QuerySpec, params: Params): string[] {
  return spec.filters
    .map((filter) => filterSql(view, filter, params))
    .filter((clause): clause is string => clause !== undefined);
}

function whereSql(view: ViewDef, spec: QuerySpec, params: Params): string {
  const clauses = filterClauses(view, spec, params);
  return clauses.length === 0 ? "" : ` WHERE ${clauses.join(" AND ")}`;
}

// Empty values sort last in both directions; text and labels compare case-insensitively under the ICU root
// collation (Hebrew letters in alphabetical order, Latin mixed in); the tie-break is ascending and unique.
function orderTerms(col: ColumnDef, direction: "asc" | "desc"): string[] {
  const dir = direction === "asc" ? "ASC" : "DESC";
  if (col.type === "text") {
    return [
      `(${q(col.id)} IS NULL OR ${q(col.id)} = '') ASC`,
      `lower(${q(col.id)}) COLLATE ${COLLATION} ${dir}`,
    ];
  }
  if (col.type === "enum") {
    return [`(${q(col.id)} IS NULL) ASC`, `lower(${labelAlias(col)}) COLLATE ${COLLATION} ${dir}`];
  }
  return [`(${q(col.id)} IS NULL) ASC`, `${q(col.id)} ${dir}`];
}

function orderSql(view: ViewDef, spec: QuerySpec): string {
  const terms: string[] = [];
  for (const sort of spec.sort) {
    const col = view.columns.find((c) => c.id === sort.column);
    if (col === undefined) throw new Error(`unknown column ${sort.column}`);
    terms.push(...orderTerms(col, sort.direction));
  }
  for (const id of view.tieBreak) terms.push(`${q(id)} ASC`);
  return ` ORDER BY ${terms.join(", ")}`;
}

function selectList(view: ViewDef): string {
  const parts: string[] = [];
  for (const col of view.columns) {
    const ref = q(col.id);
    if (col.type === "money" || col.type === "number") parts.push(`${ref}::text AS "${col.id}"`);
    else if (col.type === "date") parts.push(`to_char(${ref}, 'YYYY-MM-DD') AS "${col.id}"`);
    else parts.push(`${ref} AS "${col.id}"`);
    if (col.type === "enum") parts.push(`${labelAlias(col)} AS "${col.id}__label"`);
  }
  return parts.join(", ");
}

function totalsList(view: ViewDef): string {
  const t = view.totals;
  if (t === undefined) return "count(*)::text AS count";
  return `count(*)::text AS count, COALESCE(sum(${t.incomeExpr}), 0)::text AS income, COALESCE(sum(${t.expenseExpr}), 0)::text AS expense`;
}

export function buildRows(view: ViewDef, spec: QuerySpec): Built {
  const params = new Params();
  const where = whereSql(view, spec, params);
  const order = orderSql(view, spec);
  const text = `${withClause(view)} SELECT ${selectList(view)} FROM v${where}${order} LIMIT ${spec.limit} OFFSET ${spec.offset}`;
  return { text, params: params.values };
}

export function buildTotals(view: ViewDef, spec: QuerySpec): Built {
  const params = new Params();
  const where = whereSql(view, spec, params);
  return {
    text: `${withClause(view)} SELECT ${totalsList(view)} FROM v${where}`,
    params: params.values,
  };
}

export function buildGroups(view: ViewDef, spec: QuerySpec): Built {
  const group = view.columns.find((c) => c.id === spec.groupBy);
  if (group === undefined || !isGroupable(group)) throw new Error("not a groupable column");
  const params = new Params();
  const where = whereSql(view, spec, params);
  const label = group.type === "enum" ? `max(${labelAlias(group)})` : `${q(group.id)}::text`;
  const text = `${withClause(view)} SELECT ${q(group.id)}::text AS key, ${label} AS label, ${totalsList(view)} FROM v${where} GROUP BY ${q(group.id)} ORDER BY (${q(group.id)} IS NULL) ASC, lower(${label}) COLLATE ${COLLATION} ASC, key ASC`;
  return { text, params: params.values };
}

export function buildValues(view: ViewDef, columnId: string): Built {
  const col = view.columns.find((c) => c.id === columnId);
  if (col === undefined || !isGroupable(col)) throw new Error("not a list column");
  const label = col.type === "enum" ? `max(${labelAlias(col)})` : `${q(col.id)}::text`;
  const text = `${withClause(view)} SELECT ${q(col.id)}::text AS value, ${label} AS label, count(*)::text AS count FROM v GROUP BY ${q(col.id)} ORDER BY (${q(col.id)} IS NULL) ASC, lower(${label}) COLLATE ${COLLATION} ASC, value ASC`;
  return { text, params: [] };
}

export async function run<T>(sql: Sql, built: Built): Promise<T[]> {
  return (await sql.unsafe(built.text, built.params as never[])) as unknown as T[];
}

export async function queryRows(sql: Sql, view: ViewDef, spec: QuerySpec): Promise<RowsResult> {
  const [rows, totals] = await Promise.all([
    run<ViewRow>(sql, buildRows(view, spec)),
    queryTotals(sql, view, spec),
  ]);
  return { rows, count: totals.count, offset: spec.offset, limit: spec.limit };
}

interface TotalsRow {
  count: string;
  income?: string;
  expense?: string;
}

function toTotals(row: TotalsRow | undefined): TotalsResult {
  const result: TotalsResult = { count: Number(row?.count ?? 0) };
  if (row?.income !== undefined) result.incomeMinor = row.income;
  if (row?.expense !== undefined) result.expenseMinor = row.expense;
  return result;
}

export async function queryTotals(sql: Sql, view: ViewDef, spec: QuerySpec): Promise<TotalsResult> {
  const [row] = await run<TotalsRow>(sql, buildTotals(view, spec));
  return toTotals(row);
}

export async function queryGroups(sql: Sql, view: ViewDef, spec: QuerySpec): Promise<GroupsResult> {
  const rows = await run<TotalsRow & { key: string | null; label: string | null }>(
    sql,
    buildGroups(view, spec),
  );
  return { groups: rows.map((row) => ({ key: row.key, label: row.label, ...toTotals(row) })) };
}

export async function queryValues(
  sql: Sql,
  view: ViewDef,
  columnId: string,
): Promise<ValuesResult> {
  const rows = await run<{ value: string | null; label: string | null; count: string }>(
    sql,
    buildValues(view, columnId),
  );
  return {
    values: rows.map((row) => ({ value: row.value, label: row.label, count: Number(row.count) })),
  };
}
