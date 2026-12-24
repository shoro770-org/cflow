import type { ClassifyCategory, ClassifyRule, RuleList } from "@cflow/domain";
import { normalizeDescription } from "@cflow/domain/identity";
import type { RuleView } from "@cflow/contracts";
import type { Tx } from "../command/index.js";
import type { Sql } from "../db/client.js";

// Rule storage (M3-02): plain SQL over the `rule` table of migration 0005. The service owns the checks and the
// audit; the database guard repeats the invariants (target kind, cancelled target, D-118).

export type Q = Tx | Sql;

export interface RuleRow {
  id: string;
  list: RuleList;
  position: number;
  keyword: string;
  match_mode: "substring" | "whole_word";
  is_system: boolean;
  target_category_id: string;
  maaser_flag: boolean;
}

export interface TargetRow {
  id: string;
  kind: string;
  parent_id: string | null;
  status: string;
  /** The reserved charity sub or a sibling under the reserved charity parent (the charity query's test). */
  is_charity: boolean;
}

export interface RuleFilter {
  list?: RuleList;
  /** Matched against the normalized keyword. */
  text?: string;
  /** A sub category, or a parent and all its subs. */
  categoryId?: string;
}

const COLUMNS =
  "id, list, position, keyword, match_mode, is_system, target_category_id, maaser_flag";

export async function getRule(q: Q, id: string, lock = false): Promise<RuleRow | undefined> {
  if (!UUID.test(id)) return undefined;
  const rows = await q.unsafe<RuleRow[]>(
    `SELECT ${COLUMNS} FROM rule WHERE id = $1${lock ? " FOR UPDATE" : ""}`,
    [id],
  );
  return rows[0];
}

/** Locks every rule of one list, in position order, so concurrent reorders of that list serialize. */
export async function lockList(tx: Tx, list: RuleList): Promise<RuleRow[]> {
  return tx.unsafe<RuleRow[]>(
    `SELECT ${COLUMNS} FROM rule WHERE list = $1 ORDER BY position FOR UPDATE`,
    [list],
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getTarget(q: Q, id: string): Promise<TargetRow | undefined> {
  if (!UUID.test(id)) return undefined;
  const [row] = await q<TargetRow[]>`
    SELECT c.id, c.kind, c.parent_id, c.status,
      (c.reserved_key IS NOT DISTINCT FROM 'charity'
        OR c.parent_id = (SELECT parent_id FROM category WHERE reserved_key = 'charity')) AS is_charity
    FROM category c WHERE c.id = ${id}`;
  return row;
}

/** Moves the rules of a list whose position is in [from, to] by `by` (one statement; the key is deferred). */
export async function shift(tx: Tx, list: RuleList, from: number, to: number, by: 1 | -1) {
  if (from > to) return;
  await tx`UPDATE rule SET position = position + ${by}
           WHERE list = ${list} AND position BETWEEN ${from} AND ${to}`;
}

export interface NewRule {
  list: RuleList;
  position: number;
  keyword: string;
  wholeWord: boolean;
  targetCategoryId: string;
  maaserFlag: boolean;
  at: Date;
  by: string;
}

export async function insertRule(tx: Tx, rule: NewRule): Promise<RuleRow> {
  const [row] = await tx.unsafe<RuleRow[]>(
    `INSERT INTO rule (list, position, keyword, keyword_norm, match_mode, target_category_id, maaser_flag,
       created_at, created_by, updated_at, updated_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $8, $9) RETURNING ${COLUMNS}`,
    [
      rule.list,
      rule.position,
      rule.keyword,
      normalizeDescription(rule.keyword),
      rule.wholeWord ? "whole_word" : "substring",
      rule.targetCategoryId,
      rule.maaserFlag,
      rule.at,
      rule.by,
    ],
  );
  if (row === undefined) throw new Error("rule insert returned nothing");
  return row;
}

export interface RuleFields {
  keyword: string;
  wholeWord: boolean;
  targetCategoryId: string;
  maaserFlag: boolean;
}

export async function updateRule(tx: Tx, id: string, f: RuleFields, at: Date, by: string) {
  await tx`UPDATE rule SET keyword = ${f.keyword}, keyword_norm = ${normalizeDescription(f.keyword)},
             match_mode = ${f.wholeWord ? "whole_word" : "substring"},
             target_category_id = ${f.targetCategoryId}, maaser_flag = ${f.maaserFlag},
             updated_at = ${at}, updated_by = ${by}
           WHERE id = ${id}`;
}

export async function setPosition(tx: Tx, id: string, position: number, at: Date, by: string) {
  await tx`UPDATE rule SET position = ${position}, updated_at = ${at}, updated_by = ${by} WHERE id = ${id}`;
}

export async function deleteRule(tx: Tx, id: string) {
  await tx`DELETE FROM rule WHERE id = ${id}`;
}

interface ViewRow extends RuleRow {
  target_name: string;
  parent_name: string;
}

/** The rules lists for the screen, each in position order, optionally filtered (FR-MGT-02). */
export async function listRules(q: Q, filter: RuleFilter = {}): Promise<RuleView[]> {
  const text = filter.text === undefined ? "" : normalizeDescription(filter.text);
  const category = filter.categoryId !== undefined && UUID.test(filter.categoryId);
  if (filter.categoryId !== undefined && !category) return [];
  const rows = await q<ViewRow[]>`
    SELECT r.id, r.list, r.position, r.keyword, r.match_mode, r.is_system, r.target_category_id,
           r.maaser_flag, c.name AS target_name, p.name AS parent_name
    FROM rule r
    JOIN category c ON c.id = r.target_category_id
    JOIN category p ON p.id = c.parent_id
    WHERE (${filter.list ?? null}::text IS NULL OR r.list = ${filter.list ?? null})
      AND (${text} = '' OR strpos(r.keyword_norm, ${text}) > 0)
      AND (${category ? (filter.categoryId ?? null) : null}::uuid IS NULL
           OR r.target_category_id = ${category ? (filter.categoryId ?? null) : null}
           OR c.parent_id = ${category ? (filter.categoryId ?? null) : null})
    ORDER BY r.list, r.position`;
  return rows.map(toView);
}

export function toView(row: ViewRow): RuleView {
  return {
    id: row.id,
    list: row.list,
    position: row.position,
    keyword: row.keyword,
    wholeWord: row.match_mode === "whole_word",
    system: row.is_system,
    targetCategoryId: row.target_category_id,
    targetCategoryName: row.target_name,
    targetParentName: row.parent_name,
    maaserFlag: row.maaser_flag,
  };
}

export async function viewOf(q: Q, id: string): Promise<RuleView> {
  const [row] = await q<ViewRow[]>`
    SELECT r.id, r.list, r.position, r.keyword, r.match_mode, r.is_system, r.target_category_id,
           r.maaser_flag, c.name AS target_name, p.name AS parent_name
    FROM rule r
    JOIN category c ON c.id = r.target_category_id
    JOIN category p ON p.id = c.parent_id
    WHERE r.id = ${id}`;
  if (row === undefined) throw new Error("rule vanished");
  return toView(row);
}

/**
 * True when all income of the open data set counts for ma'aser unless marked otherwise (FR-SET-07#4): every user
 * who starts with migration 0012. False for the user of before, whose own marks alone decide.
 */
export async function readIncomeCounts(q: Q): Promise<boolean> {
  const [row] = await q<{ value: boolean }[]>`
    SELECT value FROM setting WHERE key = 'income_counts_for_maaser'`;
  return row?.value === true;
}

/**
 * The stored rules and the category states in the engine's shape (packages/domain `classify`): what the next
 * classification run uses (FR-RUL-03#1). Import classification (M3-03) and re-apply (M3-06) read through it.
 */
export async function loadClassifier(q: Q): Promise<{
  rules: ClassifyRule[];
  categories: Map<string, ClassifyCategory>;
  incomeCounts: boolean;
}> {
  const rules = await q<RuleRow[]>`
    SELECT id, list, position, keyword, match_mode, is_system, target_category_id, maaser_flag
    FROM rule ORDER BY list, position`;
  const cats = await q<{ id: string; kind: ClassifyCategory["kind"]; status: string }[]>`
    SELECT id, kind, status FROM category`;
  return {
    incomeCounts: await readIncomeCounts(q),
    rules: rules.map((r) => ({
      id: r.id,
      list: r.list,
      position: r.position,
      keyword: r.keyword,
      wholeWord: r.match_mode === "whole_word",
      targetCategoryId: r.target_category_id,
      maaserFlag: r.maaser_flag,
    })),
    categories: new Map(cats.map((c) => [c.id, { kind: c.kind, active: c.status === "active" }])),
  };
}
