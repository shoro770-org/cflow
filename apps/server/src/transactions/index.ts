import { randomUUID } from "node:crypto";
import {
  classify as classifyByRules,
  deriveTypeAndRefund,
  flagAfterCategoryChange,
  isCountedIncome,
  type CategoryKind,
  type ProviderKind,
  type TransactionType,
} from "@cflow/domain";
import {
  BULK_CLASSIFY_MAX,
  type ActionName,
  type BulkClassifyResult,
  type HistoryEntry,
  type RestorableField,
} from "@cflow/contracts";
import { allowApprovedChange } from "../approval/explicit.js";
import { run, type Actor, type AuditDraft, type CommandDeps } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { loadClassifier, readIncomeCounts } from "../rules/repository.js";
import { entityHistory } from "../history/index.js";

// Transaction edit (M3-04): category, ma'aser flag and notes of one row, always through the command layer
// (authorize, change and audit in one database transaction). A change of category or flag stores the row as
// manual (FR-RUL-11, D-074); a note never does. Nothing that does not change is written or audited.

export type TransactionErrorCode =
  | "not_found"
  | "category_not_found"
  | "category_cancelled"
  | "unclassify_approved"
  | "kind_mismatch"
  | "empty_edit"
  | "notes_too_long"
  | "entry_not_found"
  | "not_restorable"
  | "invalid_selection"
  | "confirmation_required";

export class TransactionError extends Error {
  constructor(
    readonly code: TransactionErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export const NOTES_MAX = 10_000;

export interface ClassifyInput {
  transactionId: string;
  categoryId?: string;
  maaserFlag?: boolean;
  reason?: string;
}

interface Row {
  id: string;
  direction: string;
  category_id: string;
  category_kind: string;
  maaser_flag: boolean;
  type: string;
  notes: string | null;
  classification_source: string;
  approval_state: string;
  provider_kind: string;
  description: string;
}

type Tx = Parameters<Parameters<Sql["begin"]>[1]>[0];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Target {
  id: string;
  kind: string;
}

/** The target category of a change: it must exist and be active (FR-CAT-05). */
async function targetOf(tx: Tx, categoryId: string): Promise<Target> {
  if (!UUID.test(categoryId))
    throw new TransactionError("category_not_found", "Category not found");
  const [cat] = await tx<{ id: string; kind: string; status: string }[]>`
    SELECT id, kind, status FROM category WHERE id = ${categoryId}`;
  if (cat === undefined) throw new TransactionError("category_not_found", "Category not found");
  if (cat.status !== "active")
    throw new TransactionError("category_cancelled", "The category is cancelled");
  return { id: cat.id, kind: cat.kind };
}

/** The checks every category change passes (FR-CAT-05, FR-APR-06, D-074) and the columns it sets. */
function columnsFor(
  row: Row,
  cat: Target,
): { category_id: string; type: string; is_refund: boolean } {
  // FR-APR-06, D-074: an approved row is never edited into "unclassified".
  if (cat.kind === "unclassified" && row.approval_state === "approved")
    throw new TransactionError("unclassify_approved", "Unapprove the transaction first");
  if (cat.kind === "income" && row.direction !== "credit")
    throw new TransactionError("kind_mismatch", "An income category takes credits only");
  const derived = deriveTypeAndRefund({
    direction: row.direction as "debit" | "credit",
    providerKind: row.provider_kind as ProviderKind,
    categoryKind: cat.kind as CategoryKind,
    description: row.description,
  });
  return { category_id: cat.id, type: derived.type, is_refund: derived.isRefund };
}

/**
 * What a category change without a word on the flag does to it: nothing, unless all income counts for this user
 * (FR-SET-07#4). Then the flag follows the change from or to income, and the history shows it.
 */
function flagFollows(
  row: Row,
  type: string,
  kind: string,
  incomeCounts: boolean,
): { set: { maaser_flag?: boolean }; changes: { field: string; old: unknown; new: unknown }[] } {
  const isIncome = (t: string, k: string) =>
    isCountedIncome(t as TransactionType, k as CategoryKind);
  const next = incomeCounts
    ? flagAfterCategoryChange(
        row.maaser_flag,
        isIncome(row.type, row.category_kind),
        isIncome(type, kind),
      )
    : row.maaser_flag;
  if (next === row.maaser_flag) return { set: {}, changes: [] };
  return {
    set: { maaser_flag: next },
    changes: [{ field: "maaser_flag", old: row.maaser_flag, new: next }],
  };
}

async function lockRow(tx: Tx, id: string): Promise<Row> {
  const [row] = await tx<Row[]>`
    SELECT t.id, t.direction, t.category_id, c.kind AS category_kind, t.maaser_flag, t.type, t.notes,
           t.classification_source, t.approval_state, p.kind AS provider_kind, t.description
    FROM transaction t
    JOIN category c ON c.id = t.category_id
    JOIN account a ON a.id = t.account_id
    JOIN provider p ON p.code = a.provider_code
    WHERE t.id = ${id} FOR UPDATE OF t`;
  if (row === undefined) throw new TransactionError("not_found", "Transaction not found");
  return row;
}

/** Category and/or flag: the row becomes manual; the reason is kept only when the old category was automatic. */
export async function classify(
  deps: CommandDeps,
  actor: Actor,
  input: ClassifyInput,
): Promise<{ changed: boolean }> {
  if (input.categoryId === undefined && input.maaserFlag === undefined)
    throw new TransactionError("empty_edit", "Nothing to change");
  // A flag-only edit is the flag action; anything with a category is the classify action.
  const action: ActionName =
    input.categoryId === undefined ? "transaction.flag" : "transaction.classify";
  return run<{ changed: boolean }>(deps, actor, action, async (tx) => {
    const row = await lockRow(tx, input.transactionId);
    const changes: { field: string; old: unknown; new: unknown }[] = [];
    const set: { category_id?: string; type?: string; is_refund?: boolean; maaser_flag?: boolean } =
      {};
    let categoryChanged = false;

    if (input.categoryId !== undefined && input.categoryId !== row.category_id) {
      const target = await targetOf(tx, input.categoryId);
      const columns = columnsFor(row, target);
      Object.assign(set, columns);
      changes.push({ field: "category", old: row.category_id, new: input.categoryId });
      categoryChanged = true;
      if (input.maaserFlag === undefined) {
        const flag = flagFollows(row, columns.type, target.kind, await readIncomeCounts(tx));
        Object.assign(set, flag.set);
        changes.push(...flag.changes);
      }
    }
    if (input.maaserFlag !== undefined && input.maaserFlag !== row.maaser_flag) {
      set.maaser_flag = input.maaserFlag;
      changes.push({ field: "maaser_flag", old: row.maaser_flag, new: input.maaserFlag });
    }
    if (changes.length === 0) return { result: { changed: false }, audit: [] };

    if (row.classification_source !== "manual")
      changes.push({
        field: "classification_source",
        old: row.classification_source,
        new: "manual",
      });
    // FR-APR-06, D-035: a direct edit of one approved row is an explicit choice; it stays approved.
    if (row.approval_state === "approved") await allowApprovedChange(tx);
    await tx`UPDATE transaction SET ${tx(set)}, classification_source = 'manual',
             classified_rule_id = NULL, updated_at = ${deps.now()} WHERE id = ${row.id}`;
    // D-039: no reason is asked when the old category was "unclassified".
    const reason =
      categoryChanged && row.category_kind !== "unclassified" ? input.reason?.trim() || null : null;
    const entry: AuditDraft = { entityType: "transaction", entityId: row.id, changes, reason };
    return { result: { changed: true }, audit: [entry] };
  });
}

/**
 * Clears the manual mark of one row (FR-RUL-11#3, D-074): the current rules classify it at once, so it is no
 * longer protected from rules. An approved row stays approved (a direct edit, D-035) but is refused when the
 * rules would make it Unclassified (FR-APR-06). A row that is not manual changes nothing.
 */
export async function clearManualMark(
  deps: CommandDeps,
  actor: Actor,
  input: { transactionId: string },
): Promise<{ changed: boolean }> {
  return run<{ changed: boolean }>(deps, actor, "transaction.clear_manual_mark", async (tx) => {
    const row = await lockRow(tx, input.transactionId);
    if (row.classification_source !== "manual") return { result: { changed: false }, audit: [] };
    const { rules, categories, incomeCounts } = await loadClassifier(tx);
    const c = classifyByRules({
      direction: row.direction as "debit" | "credit",
      providerKind: row.provider_kind as ProviderKind,
      description: row.description,
      rules,
      categories,
      incomeCounts,
    });
    const becomesUnclassified =
      c.categoryId === null || categories.get(c.categoryId)?.kind === "unclassified";
    if (row.approval_state === "approved" && becomesUnclassified)
      throw new TransactionError("unclassify_approved", "Unapprove the transaction first");
    const [unclassified] = await tx<{ id: string }[]>`
      SELECT id FROM category WHERE reserved_key = 'unclassified'`;
    const categoryId = c.categoryId ?? unclassified?.id ?? "";
    const changes: { field: string; old: unknown; new: unknown }[] = [
      { field: "classification_source", old: "manual", new: c.source },
    ];
    if (categoryId !== row.category_id)
      changes.push({ field: "category", old: row.category_id, new: categoryId });
    if (c.maaserFlag !== row.maaser_flag)
      changes.push({ field: "maaser_flag", old: row.maaser_flag, new: c.maaserFlag });
    if (row.approval_state === "approved") await allowApprovedChange(tx);
    await tx`UPDATE transaction SET category_id = ${categoryId}, maaser_flag = ${c.maaserFlag},
             type = ${c.type}, is_refund = ${c.isRefund}, classification_source = ${c.source},
             classified_rule_id = ${c.ruleId}, updated_at = ${deps.now()} WHERE id = ${row.id}`;
    const entry: AuditDraft = {
      entityType: "transaction",
      entityId: row.id,
      changes,
      reason: null,
      details: { ruleId: c.ruleId },
    };
    return { result: { changed: true }, audit: [entry] };
  });
}

export interface ClassifyBulkInput {
  ids: readonly string[];
  categoryId: string;
  maaserFlag?: boolean;
  reason?: string;
  confirm?: boolean;
}

/**
 * Bulk category assignment (M3-05, FR-RUL-06): one category, and optionally one flag, for selected rows, all in
 * one database transaction. Each changed row becomes manual, as a single edit does (FR-RUL-05/11). Approved rows
 * are skipped and listed, never changed (FR-APR-06: changing approved rows is an explicit path of its own). A row
 * that would break a check (an income category on a debit) refuses the whole assignment, so nothing is half
 * done. Audit: one entry per changed row plus one summary entry sharing an operation id (ADR 0009); a reason is
 * kept only for rows whose previous category was not "unclassified" (D-039).
 */
export async function classifyBulk(
  deps: CommandDeps,
  actor: Actor,
  input: ClassifyBulkInput,
): Promise<BulkClassifyResult> {
  const ids = [...new Set(input.ids)];
  if (ids.length === 0 || ids.length > BULK_CLASSIFY_MAX || ids.some((id) => id === ""))
    throw new TransactionError("invalid_selection", "Invalid selection");
  if (ids.length > 1 && input.confirm !== true)
    throw new TransactionError(
      "confirmation_required",
      "A bulk assignment needs explicit confirmation",
    );
  return run<BulkClassifyResult>(deps, actor, "transaction.classify", async (tx) => {
    const rows = await tx<Row[]>`
      SELECT t.id, t.direction, t.category_id, c.kind AS category_kind, t.maaser_flag, t.type, t.notes,
             t.classification_source, t.approval_state, p.kind AS provider_kind, t.description
      FROM transaction t
      JOIN category c ON c.id = t.category_id
      JOIN account a ON a.id = t.account_id
      JOIN provider p ON p.code = a.provider_code
      WHERE t.id IN ${tx(ids)} ORDER BY t.id FOR UPDATE OF t`;
    if (rows.length !== ids.length)
      throw new TransactionError("not_found", "Transaction not found");
    const target = await targetOf(tx, input.categoryId);
    const incomeCounts = await readIncomeCounts(tx);
    const reason = input.reason?.trim() || null;
    const now = deps.now();
    const operationId = randomUUID();
    const audit: AuditDraft[] = [];
    const changedIds: string[] = [];
    const skippedApprovedIds: string[] = [];
    let unchanged = 0;

    for (const row of rows) {
      if (row.approval_state === "approved") {
        skippedApprovedIds.push(row.id);
        continue;
      }
      const changes: { field: string; old: unknown; new: unknown }[] = [];
      const set: Record<string, unknown> = {};
      const categoryChanged = target.id !== row.category_id;
      if (categoryChanged) {
        const columns = columnsFor(row, target);
        Object.assign(set, columns);
        changes.push({ field: "category", old: row.category_id, new: target.id });
        if (input.maaserFlag === undefined) {
          const flag = flagFollows(row, columns.type, target.kind, incomeCounts);
          Object.assign(set, flag.set);
          changes.push(...flag.changes);
        }
      }
      if (input.maaserFlag !== undefined && input.maaserFlag !== row.maaser_flag) {
        set["maaser_flag"] = input.maaserFlag;
        changes.push({ field: "maaser_flag", old: row.maaser_flag, new: input.maaserFlag });
      }
      if (changes.length === 0) {
        unchanged += 1;
        continue;
      }
      if (row.classification_source !== "manual")
        changes.push({
          field: "classification_source",
          old: row.classification_source,
          new: "manual",
        });
      await tx`UPDATE transaction SET ${tx(set)}, classification_source = 'manual',
               classified_rule_id = NULL, updated_at = ${now} WHERE id = ${row.id}`;
      changedIds.push(row.id);
      audit.push({
        entityType: "transaction",
        entityId: row.id,
        changes,
        reason: categoryChanged && row.category_kind !== "unclassified" ? reason : null,
        operationId,
      });
    }
    const result: BulkClassifyResult = {
      changed: changedIds.length,
      unchanged,
      skippedApproved: skippedApprovedIds.length,
      changedIds,
      skippedApprovedIds,
      operationId: changedIds.length === 0 ? null : operationId,
    };
    if (changedIds.length === 0) return { result, audit: [] };
    audit.push({
      entityType: "classification",
      entityId: operationId,
      operationId,
      details: {
        categoryId: target.id,
        ...(input.maaserFlag === undefined ? {} : { maaserFlag: input.maaserFlag }),
        selected: ids.length,
        changed: changedIds.length,
        unchanged,
        skippedApproved: skippedApprovedIds.length,
      },
    });
    return { result, audit };
  });
}

export async function setNotes(
  deps: CommandDeps,
  actor: Actor,
  input: { transactionId: string; notes: string },
): Promise<{ changed: boolean }> {
  if (input.notes.length > NOTES_MAX)
    throw new TransactionError("notes_too_long", "The note is too long");
  const next = input.notes.trim() === "" ? null : input.notes;
  return run<{ changed: boolean }>(deps, actor, "transaction.note", async (tx) => {
    const row = await lockRow(tx, input.transactionId);
    if (next === row.notes) return { result: { changed: false }, audit: [] };
    await tx`UPDATE transaction SET notes = ${next}, updated_at = ${deps.now()} WHERE id = ${row.id}`;
    return {
      result: { changed: true },
      audit: [
        {
          entityType: "transaction",
          entityId: row.id,
          changes: [{ field: "notes", old: row.notes, new: next }],
        },
      ],
    };
  });
}

/**
 * Restore the previous value of one field from one history entry of this row (FR-HIS-02, D-077). The restore is
 * a new audited change that passes the same checks as a direct edit: a cancelled category or "unclassified" on an
 * approved row is refused. A category or flag restore makes the row manual, as a direct edit does; a restore to
 * the current value changes and writes nothing.
 */
export async function restore(
  deps: CommandDeps,
  actor: Actor,
  input: { transactionId: string; entryId: string; field: RestorableField },
): Promise<{ changed: boolean }> {
  if (!/^[0-9]{1,18}$/.test(input.entryId))
    throw new TransactionError("entry_not_found", "History entry not found");
  return run<{ changed: boolean }>(deps, actor, "transaction.restore", async (tx) => {
    const row = await lockRow(tx, input.transactionId);
    const [entry] = await tx<{ changes: { field: string; old: unknown; new: unknown }[] | null }[]>`
      SELECT changes FROM audit_entry
      WHERE id = ${input.entryId} AND entity_type = 'transaction' AND entity_id = ${row.id}`;
    if (entry === undefined)
      throw new TransactionError("entry_not_found", "History entry not found");
    const change = (entry.changes ?? []).find((c) => c.field === input.field);
    if (change === undefined)
      throw new TransactionError("not_restorable", "The entry has no such field");
    const value = change.old;
    const changes: { field: string; old: unknown; new: unknown }[] = [];
    const now = deps.now();

    if (input.field === "notes") {
      if (value !== null && typeof value !== "string")
        throw new TransactionError("not_restorable", "The entry has no such field");
      if (value === row.notes) return { result: { changed: false }, audit: [] };
      await tx`UPDATE transaction SET notes = ${value}, updated_at = ${now} WHERE id = ${row.id}`;
      changes.push({ field: "notes", old: row.notes, new: value });
    } else {
      let set: Record<string, unknown>;
      if (input.field === "category") {
        if (typeof value !== "string")
          throw new TransactionError("not_restorable", "The entry has no such field");
        if (value === row.category_id) return { result: { changed: false }, audit: [] };
        const target = await targetOf(tx, value);
        const columns = columnsFor(row, target);
        const flag = flagFollows(row, columns.type, target.kind, await readIncomeCounts(tx));
        set = { ...columns, ...flag.set };
        changes.push({ field: "category", old: row.category_id, new: value }, ...flag.changes);
      } else {
        if (typeof value !== "boolean")
          throw new TransactionError("not_restorable", "The entry has no such field");
        if (value === row.maaser_flag) return { result: { changed: false }, audit: [] };
        set = { maaser_flag: value };
        changes.push({ field: "maaser_flag", old: row.maaser_flag, new: value });
      }
      if (row.classification_source !== "manual")
        changes.push({
          field: "classification_source",
          old: row.classification_source,
          new: "manual",
        });
      // FR-HIS-02, FR-APR-06: a restore on one approved row is an explicit choice; it stays approved.
      if (row.approval_state === "approved") await allowApprovedChange(tx);
      await tx`UPDATE transaction SET ${tx(set)}, classification_source = 'manual',
               classified_rule_id = NULL, updated_at = ${now} WHERE id = ${row.id}`;
    }
    const draft: AuditDraft = {
      entityType: "transaction",
      entityId: row.id,
      changes,
      details: { restoredFrom: input.entryId },
    };
    return { result: { changed: true }, audit: [draft] };
  });
}

/** The audited changes of one row in time order (FR-HIS-01); category ids are shown by their current names. */
export function history(sql: Sql, transactionId: string): Promise<HistoryEntry[]> {
  return entityHistory(sql, "transaction", transactionId);
}
