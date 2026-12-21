import { randomUUID } from "node:crypto";
import { run, type Actor, type AuditDraft, type CommandDeps, type Tx } from "../command/index.js";
import type { Sql } from "../db/client.js";

// Category service (M1-07, ADR 0018, FR-CAT-02..05, D-045, D-046). Every mutation is the action
// `category.change` through the command layer, so the change and its audit entry commit together.
// Reads (previews) never mutate. Money is bigint agorot; audit JSON carries amounts as strings.

export type CategoryErrorCode =
  | "confirmation_required"
  | "not_found"
  | "invalid_name"
  | "duplicate_name"
  | "reserved"
  | "invalid_parent"
  | "invalid_replacement"
  | "not_cancelled"
  | "already_cancelled"
  | "used"
  | "name_clash"
  | "charity_flag";

export class CategoryError extends Error {
  constructor(
    readonly code: CategoryErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export interface RuleRef {
  id: string;
}

/**
 * The rule table arrives with M3. Until then the service reaches rules through this port; cancel retargets
 * the rules of the cancelled category to its replacement in the same transaction (ADR 0018 section 4).
 */
export interface RuleStore {
  listTargeting(tx: Tx | Sql, categoryId: string): Promise<RuleRef[]>;
  retarget(tx: Tx, ruleIds: readonly string[], categoryId: string): Promise<void>;
}

export const noRules: RuleStore = {
  listTargeting: () => Promise.resolve([]),
  retarget: () => Promise.resolve(),
};

export interface CategoryDeps extends CommandDeps {
  rules: RuleStore;
}

interface CategoryRow {
  id: string;
  name: string;
  kind: string;
  parent_id: string | null;
  reserved_key: string | null;
  status: string;
  replacement_id: string | null;
}

export interface YearTotal {
  year: number;
  before: bigint;
  after: bigint;
}
export interface PreviewSide {
  categoryId: string;
  name: string;
  years: YearTotal[];
}
export interface Preview {
  rowsAffected: number;
  sides: PreviewSide[];
  rules: RuleRef[];
}

type Q = Tx | Sql;

const MAX_NAME = 300;

const get = async (q: Q, id: string, lock = false): Promise<CategoryRow> => {
  const rows = lock
    ? await q<CategoryRow[]>`SELECT id, name, kind, parent_id, reserved_key, status, replacement_id
        FROM category WHERE id = ${id} FOR UPDATE`
    : await q<CategoryRow[]>`SELECT id, name, kind, parent_id, reserved_key, status, replacement_id
        FROM category WHERE id = ${id}`;
  const row = rows[0];
  if (!row) throw new CategoryError("not_found", "Category not found");
  return row;
};

function cleanName(name: string): string {
  const trimmed = name.trim();
  if (trimmed === "") throw new CategoryError("invalid_name", "A category name cannot be empty");
  if (trimmed.length > MAX_NAME) {
    throw new CategoryError("invalid_name", `A category name is at most ${MAX_NAME} characters`);
  }
  return trimmed;
}

async function assertNameFree(
  q: Q,
  name: string,
  kind: string,
  parentId: string | null,
  exceptId: string | null,
): Promise<void> {
  const clash = await q<{ id: string }[]>`
    SELECT id FROM category
    WHERE status = 'active' AND kind = ${kind} AND parent_id IS NOT DISTINCT FROM ${parentId}
      AND lower(name) = lower(${name}) AND id <> ${exceptId ?? "00000000-0000-0000-0000-000000000000"}`;
  if (clash.length > 0) {
    throw new CategoryError(
      "duplicate_name",
      "An active category with this name already exists here",
    );
  }
}

function requireConfirm(confirm: boolean | undefined): void {
  if (confirm !== true) {
    throw new CategoryError("confirmation_required", "Explicit confirmation is required");
  }
}

// ---- Reads: previews ------------------------------------------------------------------------------

// Signed effect per year and PARENT of the rolled-up category (data-model section 3): income and expense add,
// refunds subtract, transfer-kind categories are excluded.
async function totalsByParentAndYear(
  q: Q,
  parentIds: readonly string[],
): Promise<Map<string, Map<number, bigint>>> {
  const rows = await q<{ parent_id: string; year: number; total: bigint }[]>`
    SELECT c.parent_id, extract(year FROM COALESCE(t.effective_date, t.original_date))::int AS year,
           COALESCE(sum(CASE WHEN t.is_refund THEN -t.amount_minor ELSE t.amount_minor END), 0)::bigint AS total
    FROM transaction t
    JOIN category_resolved r ON r.category_id = t.category_id
    JOIN category c ON c.id = r.active_category_id
    WHERE c.parent_id IN ${q(parentIds as string[])} AND c.kind <> 'transfer'
    GROUP BY 1, 2`;
  const out = new Map<string, Map<number, bigint>>();
  for (const id of parentIds) out.set(id, new Map());
  for (const r of rows) out.get(r.parent_id)?.set(r.year, r.total);
  return out;
}

async function totalsByCategoryAndYear(
  q: Q,
  categoryIds: readonly string[],
): Promise<Map<string, Map<number, bigint>>> {
  const rows = await q<{ id: string; year: number; total: bigint }[]>`
    SELECT r.active_category_id AS id, extract(year FROM COALESCE(t.effective_date, t.original_date))::int AS year,
           COALESCE(sum(CASE WHEN t.is_refund THEN -t.amount_minor ELSE t.amount_minor END), 0)::bigint AS total
    FROM transaction t JOIN category_resolved r ON r.category_id = t.category_id
    WHERE r.active_category_id IN ${q(categoryIds as string[])}
    GROUP BY 1, 2`;
  const out = new Map<string, Map<number, bigint>>();
  for (const id of categoryIds) out.set(id, new Map());
  for (const r of rows) out.get(r.id)?.set(r.year, r.total);
  return out;
}

async function rowsRolledInto(q: Q, categoryId: string): Promise<number> {
  const [r] = await q<{ n: bigint }[]>`
    SELECT count(*) AS n FROM transaction t JOIN category_resolved r ON r.category_id = t.category_id
    WHERE r.active_category_id = ${categoryId}`;
  return Number(r?.n ?? 0n);
}

function years(
  before: Map<number, bigint>,
  after: (y: number) => bigint,
  allYears: readonly number[],
): YearTotal[] {
  return allYears.map((year) => ({ year, before: before.get(year) ?? 0n, after: after(year) }));
}

const sortedYears = (...maps: Map<number, bigint>[]): number[] =>
  [...new Set(maps.flatMap((m) => [...m.keys()]))].sort((a, b) => a - b);

/** Re-parent preview: per year, old and new parent totals before and after, and the row count (FR-CAT-02). */
export async function previewReparent(
  q: Q,
  categoryId: string,
  newParentId: string,
): Promise<Preview> {
  const cat = await get(q, categoryId);
  const target = await get(q, newParentId);
  checkReparent(cat, target);
  const oldParentId = cat.parent_id ?? "";
  const parents = await totalsByParentAndYear(q, [oldParentId, newParentId]);
  const own =
    (await totalsByCategoryAndYear(q, [categoryId])).get(categoryId) ?? new Map<number, bigint>();
  const oldT = parents.get(oldParentId) ?? new Map<number, bigint>();
  const newT = parents.get(newParentId) ?? new Map<number, bigint>();
  const ys = sortedYears(oldT, newT, own);
  const oldParent = await get(q, oldParentId);
  return {
    rowsAffected: await rowsRolledInto(q, categoryId),
    sides: [
      {
        categoryId: oldParentId,
        name: oldParent.name,
        years: years(oldT, (y) => (oldT.get(y) ?? 0n) - (own.get(y) ?? 0n), ys),
      },
      {
        categoryId: newParentId,
        name: target.name,
        years: years(newT, (y) => (newT.get(y) ?? 0n) + (own.get(y) ?? 0n), ys),
      },
    ],
    rules: [],
  };
}

/** Cancel preview: per year the cancelled and the replacement category totals, plus the rules to retarget. */
export async function previewCancel(
  q: Q,
  rules: RuleStore,
  categoryId: string,
  replacementId: string,
): Promise<Preview> {
  const cat = await get(q, categoryId);
  const repl = await get(q, replacementId);
  checkCancel(cat, repl);
  const totals = await totalsByCategoryAndYear(q, [categoryId, replacementId]);
  const own = totals.get(categoryId) ?? new Map<number, bigint>();
  const other = totals.get(replacementId) ?? new Map<number, bigint>();
  const ys = sortedYears(own, other);
  return {
    rowsAffected: await rowsRolledInto(q, categoryId),
    sides: [
      { categoryId, name: cat.name, years: years(own, () => 0n, ys) },
      {
        categoryId: replacementId,
        name: repl.name,
        years: years(other, (y) => (other.get(y) ?? 0n) + (own.get(y) ?? 0n), ys),
      },
    ],
    rules: await rules.listTargeting(q, categoryId),
  };
}

/** Reactivate preview: the reverse of a cancel, plus the rules the cancel moved that can be restored. */
export async function previewReactivate(
  q: Q,
  rules: RuleStore,
  categoryId: string,
): Promise<Preview & { restorableRules: RuleRef[] }> {
  const cat = await get(q, categoryId);
  if (cat.status !== "cancelled" || cat.replacement_id === null) {
    throw new CategoryError("not_cancelled", "The category is not cancelled");
  }
  // Rows that store this category move from the active end of the chain back to the category itself.
  const stored = await q<{ year: number; total: bigint }[]>`
    SELECT extract(year FROM COALESCE(effective_date, original_date))::int AS year,
           COALESCE(sum(CASE WHEN is_refund THEN -amount_minor ELSE amount_minor END), 0)::bigint AS total
    FROM transaction WHERE category_id = ${categoryId} GROUP BY 1`;
  const own = new Map<number, bigint>(stored.map((r) => [r.year, r.total]));
  const [endRow] = await q<{ id: string }[]>`
    SELECT active_category_id AS id FROM category_resolved WHERE category_id = ${categoryId}`;
  const endId = endRow?.id ?? cat.replacement_id;
  const end = await get(q, endId);
  const endTotals =
    (await totalsByCategoryAndYear(q, [endId])).get(endId) ?? new Map<number, bigint>();
  const ys = sortedYears(own, endTotals);
  return {
    rowsAffected: await storedCount(q, categoryId),
    sides: [
      { categoryId, name: cat.name, years: years(new Map(), (y) => own.get(y) ?? 0n, ys) },
      {
        categoryId: end.id,
        name: end.name,
        years: years(endTotals, (y) => (endTotals.get(y) ?? 0n) - (own.get(y) ?? 0n), ys),
      },
    ],
    rules: [],
    restorableRules: (await lastCancelMoves(q, rules, categoryId)).ruleIds.map((id) => ({ id })),
  };
}

async function storedCount(q: Q, categoryId: string): Promise<number> {
  const [r] = await q<
    { n: bigint }[]
  >`SELECT count(*) AS n FROM transaction WHERE category_id = ${categoryId}`;
  return Number(r?.n ?? 0n);
}

// The rules the latest cancel of this category moved that still sit on the replacement it recorded, or on a
// category the replacement has since rolled up to (a later cancel retargets them along the chain).
async function lastCancelMoves(
  q: Q,
  rules: RuleStore,
  categoryId: string,
): Promise<{ replacementId: string | null; ruleIds: string[] }> {
  const [last] = await q<
    { details: { retargetedRuleIds?: string[] }; changes: { field: string; new: unknown }[] }[]
  >`
    SELECT details, changes FROM audit_entry
    WHERE entity_type = 'category' AND entity_id = ${categoryId} AND details ? 'retargetedRuleIds'
    ORDER BY id DESC LIMIT 1`;
  const replacementId = last?.changes.find((c) => c.field === "replacement_id")?.new;
  const moved = last?.details.retargetedRuleIds ?? [];
  if (typeof replacementId !== "string" || moved.length === 0)
    return { replacementId: null, ruleIds: [] };
  const chain = await q<{ id: string }[]>`
    WITH RECURSIVE walk(id, replacement_id, depth) AS (
      SELECT id, replacement_id, 0 FROM category WHERE id = ${replacementId}
      UNION ALL
      SELECT c.id, c.replacement_id, w.depth + 1 FROM walk w JOIN category c ON c.id = w.replacement_id
      WHERE w.depth < 10)
    SELECT id FROM walk`;
  const here = new Set<string>();
  for (const { id } of chain) for (const r of await rules.listTargeting(q, id)) here.add(r.id);
  return { replacementId, ruleIds: moved.filter((id) => here.has(id)) };
}

// ---- Validation shared by preview and command ----------------------------------------------------

function checkReparent(cat: CategoryRow, target: CategoryRow): void {
  if (cat.parent_id === null)
    throw new CategoryError("invalid_parent", "Only a sub category has a parent");
  if (cat.reserved_key !== null)
    throw new CategoryError("reserved", "A reserved category stays under its parent");
  if (target.parent_id !== null)
    throw new CategoryError("invalid_parent", "The new parent must be a parent category");
  if (target.kind !== cat.kind)
    throw new CategoryError("invalid_parent", "The new parent has another kind");
  if (target.id === cat.parent_id)
    throw new CategoryError("invalid_parent", "The category is already under this parent");
}

function checkCancel(cat: CategoryRow, repl: CategoryRow): void {
  if (cat.reserved_key !== null)
    throw new CategoryError("reserved", "A reserved category cannot be cancelled");
  if (cat.parent_id === null)
    throw new CategoryError("invalid_replacement", "Only a sub category is cancelled");
  if (cat.status === "cancelled")
    throw new CategoryError("already_cancelled", "The category is already cancelled");
  checkReplacement(cat, repl);
}

function checkReplacement(cat: CategoryRow, repl: CategoryRow): void {
  if (repl.id === cat.id)
    throw new CategoryError("invalid_replacement", "A category cannot replace itself");
  if (repl.reserved_key !== null)
    throw new CategoryError("reserved", "A reserved category cannot be a replacement");
  if (repl.parent_id === null)
    throw new CategoryError("invalid_replacement", "The replacement must be a sub category");
  if (repl.status !== "active")
    throw new CategoryError("invalid_replacement", "The replacement must be active");
  if (repl.kind !== cat.kind)
    throw new CategoryError("invalid_replacement", "The replacement must have the same kind");
}

// ---- Commands -------------------------------------------------------------------------------------

const change = <T>(
  deps: CategoryDeps,
  actor: Actor,
  body: (tx: Tx) => Promise<{ result: T; audit: readonly AuditDraft[] }>,
): Promise<T> => run(deps, actor, "category.change", body);

export function createParent(
  deps: CategoryDeps,
  actor: Actor,
  input: { name: string; kind: "income" | "expense"; reason?: string },
) {
  return change(deps, actor, async (tx) => {
    const name = cleanName(input.name);
    await assertNameFree(tx, name, input.kind, null, null);
    const [row] = await tx<
      { id: string }[]
    >`INSERT INTO category (name, kind) VALUES (${name}, ${input.kind}) RETURNING id`;
    const id = row?.id ?? "";
    return {
      result: id,
      audit: [
        {
          entityType: "category",
          entityId: id,
          changes: [{ field: "created", old: null, new: { name, kind: input.kind } }],
          reason: input.reason ?? null,
        },
      ],
    };
  });
}

export function createSub(
  deps: CategoryDeps,
  actor: Actor,
  input: { name: string; parentId: string; reason?: string },
) {
  return change(deps, actor, async (tx) => {
    const name = cleanName(input.name);
    const parent = await get(tx, input.parentId, true);
    if (parent.parent_id !== null)
      throw new CategoryError("invalid_parent", "The parent must be a parent category");
    if (await isReservedParent(tx, parent.id))
      throw new CategoryError("reserved", "A reserved parent takes no other sub category");
    await assertNameFree(tx, name, parent.kind, parent.id, null);
    const [row] = await tx<{ id: string }[]>`
      INSERT INTO category (name, kind, parent_id) VALUES (${name}, ${parent.kind}, ${parent.id}) RETURNING id`;
    const id = row?.id ?? "";
    return {
      result: id,
      audit: [
        {
          entityType: "category",
          entityId: id,
          changes: [{ field: "created", old: null, new: { name, parentId: parent.id } }],
          reason: input.reason ?? null,
        },
      ],
    };
  });
}

async function isReservedParent(q: Q, id: string): Promise<boolean> {
  const rows =
    await q`SELECT 1 FROM category WHERE parent_id = ${id} AND reserved_key IS NOT NULL LIMIT 1`;
  return rows.length > 0;
}

/** Rename relabels everywhere; reserved categories may be renamed (their marker is internal). */
export function rename(
  deps: CategoryDeps,
  actor: Actor,
  input: { categoryId: string; name: string; reason?: string },
) {
  return change(deps, actor, async (tx) => {
    const name = cleanName(input.name);
    const cat = await get(tx, input.categoryId, true);
    if (cat.status === "active") await assertNameFree(tx, name, cat.kind, cat.parent_id, cat.id);
    if (name !== cat.name) await tx`UPDATE category SET name = ${name} WHERE id = ${cat.id}`;
    return {
      result: undefined,
      audit: [
        {
          entityType: "category",
          entityId: cat.id,
          changes: [{ field: "name", old: cat.name, new: name }],
          reason: input.reason ?? null,
        },
      ],
    };
  });
}

/** Re-parent applies to all transactions of the sub, approved ones included; no transaction row changes. */
export function reparent(
  deps: CategoryDeps,
  actor: Actor,
  input: { categoryId: string; newParentId: string; confirm?: boolean; reason?: string },
) {
  return change(deps, actor, async (tx) => {
    requireConfirm(input.confirm);
    const cat = await get(tx, input.categoryId, true);
    const target = await get(tx, input.newParentId, true);
    checkReparent(cat, target);
    if (await isReservedParent(tx, target.id))
      throw new CategoryError("reserved", "A reserved parent takes no other sub category");
    await assertNameFree(tx, cat.name, cat.kind, target.id, cat.id);
    const rows = await rowsRolledInto(tx, cat.id);
    await tx`UPDATE category SET parent_id = ${target.id} WHERE id = ${cat.id}`;
    return {
      result: { rowsAffected: rows },
      audit: [
        {
          entityType: "category",
          entityId: cat.id,
          changes: [{ field: "parent_id", old: cat.parent_id, new: target.id }],
          reason: input.reason ?? null,
          details: { rowsAffected: rows },
        },
      ],
    };
  });
}

/** Cancel with replacement (D-046): history keeps the stored category; rules are retargeted in the same operation. */
export function cancel(
  deps: CategoryDeps,
  actor: Actor,
  input: { categoryId: string; replacementId: string; confirm?: boolean; reason?: string },
) {
  return change(deps, actor, async (tx) => {
    requireConfirm(input.confirm);
    const cat = await get(tx, input.categoryId, true);
    const repl = await get(tx, input.replacementId, true);
    checkCancel(cat, repl);
    const rules = await deps.rules.listTargeting(tx, cat.id);
    const rows = await rowsRolledInto(tx, cat.id);
    const op = randomUUID();
    await tx`UPDATE category SET status = 'cancelled', replacement_id = ${repl.id}, cancelled_at = ${deps.now()},
             cancelled_by = ${actor.userId}, cancel_reason = ${input.reason ?? null} WHERE id = ${cat.id}`;
    const ruleIds = rules.map((r) => r.id);
    if (ruleIds.length > 0) await deps.rules.retarget(tx, ruleIds, repl.id);
    return {
      result: { rowsAffected: rows, rulesRetargeted: ruleIds.length },
      audit: [
        {
          entityType: "category",
          entityId: cat.id,
          changes: [
            { field: "status", old: "active", new: "cancelled" },
            { field: "replacement_id", old: null, new: repl.id },
          ],
          reason: input.reason ?? null,
          operationId: op,
          details: {
            rowsAffected: rows,
            rulesRetargeted: ruleIds.length,
            retargetedRuleIds: ruleIds,
          },
        },
        ...ruleIds.map((id) => ({
          entityType: "rule",
          entityId: id,
          changes: [{ field: "target_category_id", old: cat.id, new: repl.id }],
          operationId: op,
        })),
      ],
    };
  });
}

/** Re-point a cancelled category to another replacement; the same rules as cancel apply. */
export function repoint(
  deps: CategoryDeps,
  actor: Actor,
  input: { categoryId: string; replacementId: string; confirm?: boolean; reason?: string },
) {
  return change(deps, actor, async (tx) => {
    requireConfirm(input.confirm);
    const cat = await get(tx, input.categoryId, true);
    if (cat.status !== "cancelled")
      throw new CategoryError("not_cancelled", "The category is not cancelled");
    const repl = await get(tx, input.replacementId, true);
    checkReplacement(cat, repl);
    await tx`UPDATE category SET replacement_id = ${repl.id} WHERE id = ${cat.id}`;
    return {
      result: undefined,
      audit: [
        {
          entityType: "category",
          entityId: cat.id,
          changes: [{ field: "replacement_id", old: cat.replacement_id, new: repl.id }],
          reason: input.reason ?? null,
          details: { rowsAffected: await rowsRolledInto(tx, cat.id) },
        },
      ],
    };
  });
}

/** Reactivate clears the replacement; a same-name active sibling blocks it. Rules are not moved back. */
export function reactivate(
  deps: CategoryDeps,
  actor: Actor,
  input: { categoryId: string; confirm?: boolean; reason?: string },
) {
  return change(deps, actor, async (tx) => {
    requireConfirm(input.confirm);
    const cat = await get(tx, input.categoryId, true);
    if (cat.status !== "cancelled")
      throw new CategoryError("not_cancelled", "The category is not cancelled");
    try {
      await assertNameFree(tx, cat.name, cat.kind, cat.parent_id, cat.id);
    } catch {
      throw new CategoryError("name_clash", "An active sibling already has this name");
    }
    const rows = await storedCount(tx, cat.id);
    await tx`UPDATE category SET status = 'active', replacement_id = NULL, cancelled_at = NULL, cancelled_by = NULL,
             cancel_reason = NULL WHERE id = ${cat.id}`;
    return {
      result: { rowsAffected: rows },
      audit: [
        {
          entityType: "category",
          entityId: cat.id,
          changes: [
            { field: "status", old: "cancelled", new: "active" },
            { field: "replacement_id", old: cat.replacement_id, new: null },
          ],
          reason: input.reason ?? null,
          details: { rowsAffected: rows },
        },
      ],
    };
  });
}

/** "Restore these rules" after a reactivation: moves back the rules the cancel moved (ADR 0018 section 4). */
export function restoreRules(
  deps: CategoryDeps,
  actor: Actor,
  input: { categoryId: string; confirm?: boolean },
) {
  return change(deps, actor, async (tx) => {
    requireConfirm(input.confirm);
    const cat = await get(tx, input.categoryId, true);
    if (cat.status !== "active")
      throw new CategoryError("not_cancelled", "Reactivate the category first");
    const { replacementId: replId, ruleIds: move } = await lastCancelMoves(tx, deps.rules, cat.id);
    const op = randomUUID();
    if (move.length > 0) await deps.rules.retarget(tx, move, cat.id);
    return {
      result: { rulesRestored: move.length },
      audit: move.map((id) => ({
        entityType: "rule",
        entityId: id,
        changes: [{ field: "target_category_id", old: replId, new: cat.id }],
        operationId: op,
      })),
    };
  });
}

/** Hard delete of a never-used category; anything used is cancelled instead (ADR 0018 section 6). */
export function remove(
  deps: CategoryDeps,
  actor: Actor,
  input: { categoryId: string; confirm?: boolean; reason?: string },
) {
  return change(deps, actor, async (tx) => {
    requireConfirm(input.confirm);
    const cat = await get(tx, input.categoryId, true);
    if (cat.reserved_key !== null || (await isReservedParent(tx, cat.id))) {
      throw new CategoryError("reserved", "A reserved category cannot be deleted");
    }
    const [use] = await tx<{ tx: bigint; subs: bigint; repl: bigint }[]>`
      SELECT (SELECT count(*) FROM transaction WHERE category_id = ${cat.id}) AS tx,
             (SELECT count(*) FROM category WHERE parent_id = ${cat.id}) AS subs,
             (SELECT count(*) FROM category WHERE replacement_id = ${cat.id}) AS repl`;
    const ruleCount = (await deps.rules.listTargeting(tx, cat.id)).length;
    if (Number(use?.tx ?? 0n) + Number(use?.subs ?? 0n) + Number(use?.repl ?? 0n) + ruleCount > 0) {
      throw new CategoryError("used", "The category is used: cancel it instead");
    }
    await tx`DELETE FROM category WHERE id = ${cat.id}`;
    return {
      result: undefined,
      audit: [
        {
          entityType: "category",
          entityId: cat.id,
          changes: [
            { field: "deleted", old: { name: cat.name, parentId: cat.parent_id }, new: null },
          ],
          reason: input.reason ?? null,
        },
      ],
    };
  });
}
