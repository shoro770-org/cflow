import {
  getView,
  type DashboardCategories,
  type DashboardMatrix,
  type DashboardSummary,
  type MatrixParent,
  type MatrixRow,
  type MatrixSide,
  type QuerySpec,
  type ViewDef,
} from "@cflow/contracts";
import type { Sql } from "../db/client.js";
import { Params, filterClauses, run, withClause } from "./builder.js";

// Dashboard aggregates (M1-05, FR-DASH-01..06). Every figure is a SQL sum over integer agorot (ADR 0015); the
// server adds nothing in JavaScript. All queries use the one WHERE builder of the query layer (ADR 0016), so a
// dashboard figure, the table behind it and a chart agree by construction. Internal transfers are excluded
// everywhere (FR-CAT-04); refunds are netted through the signed effect (BR-19).
//
// Dates: the period is an inclusive range filter on the `date` column (original date until M5 adds the basis).
// An end before the start matches nothing: an empty period, never the whole ledger.

const COLLATION = '"und-x-icu"';
const NOT_TRANSFER = "v.category_kind <> 'transfer'";

function ledger(): ViewDef {
  const view = getView("ledger");
  if (view === undefined) throw new Error("ledger view missing");
  return view;
}

interface Scope {
  with: string;
  where: string;
  params: Params;
}

/** `WITH v AS (...)` plus the shared WHERE of the spec and the extra conditions. */
function scope(spec: QuerySpec, extra: string[], only?: (column: string) => boolean): Scope {
  const view = ledger();
  const params = new Params();
  const filtered =
    only === undefined ? spec : { ...spec, filters: spec.filters.filter((f) => only(f.column)) };
  const clauses = [...filterClauses(view, filtered, params), ...extra];
  return {
    with: withClause(view),
    where: clauses.length === 0 ? "" : ` WHERE ${clauses.join(" AND ")}`,
    params,
  };
}

/** `SELECT <select> FROM v<where><tail>` over a scope. */
function select(
  built: Scope,
  list: string,
  tail = "",
): { text: string; params: (string | boolean | string[])[] } {
  return {
    text: `${built.with} SELECT ${list} FROM v${built.where}${tail}`,
    params: built.params.values,
  };
}

function totalsExprs(view: ViewDef): { income: string; expense: string } {
  const totals = view.totals;
  if (totals === undefined) throw new Error("ledger view has no totals");
  return { income: totals.incomeExpr, expense: totals.expenseExpr };
}

interface SummaryRow {
  count: string;
  income: string;
  expense: string;
  net: string;
  transfer_count: string;
  transfer_total: string;
}

export async function querySummary(sql: Sql, spec: QuerySpec): Promise<DashboardSummary> {
  const { income, expense } = totalsExprs(ledger());
  const main = scope(spec, []);
  const list = `count(*) FILTER (WHERE ${NOT_TRANSFER})::text AS count,
    COALESCE(sum(${income}), 0)::text AS income, COALESCE(sum(${expense}), 0)::text AS expense,
    (COALESCE(sum(${income}), 0) - COALESCE(sum(${expense}), 0))::text AS net,
    count(*) FILTER (WHERE NOT (${NOT_TRANSFER}))::text AS transfer_count,
    COALESCE(sum(v.amount) FILTER (WHERE NOT (${NOT_TRANSFER})), 0)::text AS transfer_total`;
  const [row] = await run<SummaryRow>(sql, select(main, list));

  // The unclassified indicator follows the period only (FR-DASH-06): it must equal the work queue count.
  const unclassified = scope(spec, ["v.category_kind = 'unclassified'"], (c) => c === "date");
  const [open] = await run<{ count: string; total: string }>(
    sql,
    select(unclassified, "count(*)::text AS count, COALESCE(sum(v.amount), 0)::text AS total"),
  );

  return {
    incomeMinor: row?.income ?? "0",
    expenseMinor: row?.expense ?? "0",
    netMinor: row?.net ?? "0",
    count: Number(row?.count ?? 0),
    unclassified: { count: Number(open?.count ?? 0), totalMinor: open?.total ?? "0" },
    transfers: {
      count: Number(row?.transfer_count ?? 0),
      totalMinor: row?.transfer_total ?? "0",
    },
  };
}

interface CategoryRow {
  key: string;
  label: string;
  count: string;
  income: string;
  expense: string;
  net: string;
}

/** Parent categories of the filtered set, or the sub categories of one parent (drill-down). */
export async function queryCategories(
  sql: Sql,
  spec: QuerySpec,
  parentId?: string,
): Promise<DashboardCategories> {
  const { income, expense } = totalsExprs(ledger());
  const money = `count(*)::text AS count, COALESCE(sum(${income}), 0)::text AS income,
    COALESCE(sum(${expense}), 0)::text AS expense,
    (COALESCE(sum(${income}), 0) - COALESCE(sum(${expense}), 0))::text AS net`;
  const level = parentId === undefined ? "parent_category" : "category_rollup";
  const build = (): Scope => {
    const extra = [NOT_TRANSFER];
    const built = scope(spec, []);
    if (parentId !== undefined)
      extra.push(`v."parent_category" = ${built.params.add(parentId)}::text`);
    const where = [...(built.where === "" ? [] : [built.where.slice(" WHERE ".length)]), ...extra];
    return { ...built, where: ` WHERE ${where.join(" AND ")}` };
  };
  const rows = await run<CategoryRow>(
    sql,
    select(
      build(),
      `v."${level}" AS key, max(v."${level}__label") AS label, ${money}`,
      ` GROUP BY v."${level}" ORDER BY lower(max(v."${level}__label")) COLLATE ${COLLATION} ASC, v."${level}" ASC`,
    ),
  );
  const [total] = await run<Omit<CategoryRow, "key" | "label">>(sql, select(build(), money));
  const result: DashboardCategories = {
    rows: rows.map((row) => ({
      categoryId: row.key,
      label: row.label,
      count: Number(row.count),
      incomeMinor: row.income,
      expenseMinor: row.expense,
      netMinor: row.net,
    })),
    totals: {
      count: Number(total?.count ?? 0),
      incomeMinor: total?.income ?? "0",
      expenseMinor: total?.expense ?? "0",
      netMinor: total?.net ?? "0",
    },
  };
  if (parentId !== undefined) result.parentId = parentId;
  return result;
}

interface MatrixSqlRow {
  g: number;
  pid: string | null;
  plabel: string | null;
  sid: string | null;
  slabel: string | null;
  kind: string | null;
  side: string | null;
  m: string | null;
  signed: string;
  net: string;
}

// GROUPING(pid, sid, side, m) bit masks of the grouping sets below.
const G_CELL = 2; // (parent, sub, month)
const G_ROW = 3; // (parent, sub)
const G_PARENT_CELL = 6; // (parent, month)
const G_PARENT = 7; // (parent)
const G_SIDE_CELL = 12; // (side, month)
const G_SIDE = 13; // (side)
const G_MONTH = 14; // (month)
const G_ALL = 15; // ()

/** Month-by-category matrix: sub-category cells, parent subtotals, income and expense totals and net, all summed in SQL. */
export async function queryMatrix(sql: Sql, spec: QuerySpec): Promise<DashboardMatrix> {
  const built = scope(spec, [NOT_TRANSFER]);
  const month = `to_char(w."date", 'YYYY-MM')`;
  const text = `${built.with}, w AS (
      SELECT v.*, CASE WHEN v.type_label = 'income' THEN 'income' ELSE 'expense' END AS type_side
      FROM v${built.where})
    SELECT GROUPING(w.parent_category, w.category_rollup, w.type_side, ${month})::int AS g,
      w.parent_category AS pid, max(w.parent_category__label) AS plabel,
      w.category_rollup AS sid, max(w.category_rollup__label) AS slabel, max(w.category_kind) AS kind,
      w.type_side AS side, ${month} AS m,
      COALESCE(sum(w.signed_effect), 0)::text AS signed,
      COALESCE(sum(CASE WHEN w.type_side = 'income' THEN w.signed_effect ELSE -w.signed_effect END), 0)::text AS net
    FROM w
    GROUP BY GROUPING SETS ((w.parent_category, w.category_rollup, ${month}), (w.parent_category, w.category_rollup),
      (w.parent_category, ${month}), (w.parent_category), (w.type_side, ${month}), (w.type_side), (${month}), ())`;
  const rows = await run<MatrixSqlRow>(sql, { text, params: built.params.values });

  const months = rows
    .filter((r) => r.g === G_MONTH && r.m !== null)
    .map((r) => r.m ?? "")
    .sort();
  const empty = (): MatrixSide => ({ cells: [], totalMinor: "0" });
  const sides: Record<string, MatrixSide> = { income: empty(), expense: empty() };
  const net = empty();
  const parents = new Map<string, MatrixParent>();
  const children = new Map<string, MatrixRow>();

  const parentOf = (r: MatrixSqlRow): MatrixParent => {
    const key = r.pid ?? "";
    let parent = parents.get(key);
    if (parent === undefined) {
      parent = {
        categoryId: key,
        label: r.plabel ?? "",
        kind: "",
        cells: [],
        totalMinor: "0",
        children: [],
      };
      parents.set(key, parent);
    }
    return parent;
  };
  const childOf = (r: MatrixSqlRow): MatrixRow => {
    const key = `${r.pid ?? ""}|${r.sid ?? ""}`;
    let child = children.get(key);
    if (child === undefined) {
      child = {
        categoryId: r.sid ?? "",
        label: r.slabel ?? "",
        kind: r.kind ?? "",
        cells: [],
        totalMinor: "0",
      };
      children.set(key, child);
      parentOf(r).children.push(child);
    }
    return child;
  };

  for (const r of rows) {
    switch (r.g) {
      case G_CELL:
        childOf(r).cells.push({ month: r.m ?? "", minor: r.signed });
        break;
      case G_ROW: {
        const child = childOf(r);
        child.totalMinor = r.signed;
        const parent = parentOf(r);
        if (parent.kind === "") parent.kind = child.kind;
        break;
      }
      case G_PARENT_CELL:
        parentOf(r).cells.push({ month: r.m ?? "", minor: r.signed });
        break;
      case G_PARENT:
        parentOf(r).totalMinor = r.signed;
        break;
      case G_SIDE_CELL:
        sides[r.side ?? "expense"]?.cells.push({ month: r.m ?? "", minor: r.signed });
        break;
      case G_SIDE: {
        const side = sides[r.side ?? "expense"];
        if (side !== undefined) side.totalMinor = r.signed;
        break;
      }
      case G_MONTH:
        net.cells.push({ month: r.m ?? "", minor: r.net });
        break;
      case G_ALL:
        net.totalMinor = r.net;
        break;
    }
  }

  const byLabel = (
    a: { label: string; categoryId: string },
    b: { label: string; categoryId: string },
  ): number =>
    a.label.toLowerCase().localeCompare(b.label.toLowerCase(), "und") ||
    a.categoryId.localeCompare(b.categoryId);
  const ordered = [...parents.values()].sort(byLabel);
  for (const parent of ordered) {
    parent.children.sort(byLabel);
    parent.cells.sort((a, b) => a.month.localeCompare(b.month));
    for (const child of parent.children) child.cells.sort((a, b) => a.month.localeCompare(b.month));
  }
  for (const side of [sides["income"], sides["expense"], net]) {
    side?.cells.sort((a, b) => a.month.localeCompare(b.month));
  }
  return {
    months,
    parents: ordered,
    income: sides["income"] ?? empty(),
    expense: sides["expense"] ?? empty(),
    net,
  };
}
