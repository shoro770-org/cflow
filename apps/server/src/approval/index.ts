import { randomUUID } from "node:crypto";
import {
  APPROVAL_SELECTION_MAX,
  type ActionName,
  type ApprovalAction,
  type ApprovalPreview,
  type ApprovalResult,
  type ApprovalScope,
  type ApprovalSkippedRow,
} from "@cflow/contracts";
import {
  NotPermittedError,
  ownerOf,
  run,
  type Actor,
  type AuditDraft,
  type CommandDeps,
  type Tx,
} from "../command/index.js";
import { readOwner } from "../db/owner.js";
import { ApprovalError } from "./errors.js";

// Approval (M3-07, FR-APR-01/02/05, D-027): approve or unapprove a single row, a selection, a period (by original
// date) or an import batch. Only the approval state changes; the category, flag, manual mark and dates stay. An
// approve skips unclassified rows (listed) and never fails because of them; a single unclassified row is refused.
// The database guard (migration 0006) keeps the category and flag of approved rows for every other path.

export { ApprovalError, type ApprovalErrorCode } from "./errors.js";

const ACTION_OF: Record<ApprovalAction, ActionName> = {
  approve: "transaction.approve",
  unapprove: "transaction.unapprove",
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validDate(text: string): boolean {
  if (!ISO_DATE.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

/** Shape checks of a scope that came over the wire; throws invalid_scope. */
export function parseScope(value: unknown): ApprovalScope {
  const bad = (): never => {
    throw new ApprovalError("invalid_scope", "Invalid scope");
  };
  if (typeof value !== "object" || value === null) return bad();
  const scope = value as Record<string, unknown>;
  switch (scope["kind"]) {
    case "single":
      if (typeof scope["id"] !== "string" || scope["id"] === "") return bad();
      return { kind: "single", id: scope["id"] };
    case "selection": {
      const ids = scope["ids"];
      if (!Array.isArray(ids) || ids.length === 0 || ids.length > APPROVAL_SELECTION_MAX)
        return bad();
      if (!ids.every((id): id is string => typeof id === "string" && id !== "")) return bad();
      return { kind: "selection", ids: [...new Set(ids)] };
    }
    case "period": {
      const { from, to } = scope as { from?: unknown; to?: unknown };
      if (typeof from !== "string" || typeof to !== "string") return bad();
      if (!validDate(from) || !validDate(to) || from > to) return bad();
      return { kind: "period", from, to };
    }
    case "batch":
      if (typeof scope["batchId"] !== "string" || !UUID.test(scope["batchId"])) return bad();
      return { kind: "batch", batchId: scope["batchId"] };
    default:
      return bad();
  }
}

interface ScopeRow {
  id: string;
  approval_state: "approved" | "unapproved";
  category_kind: string;
  original_date: string;
  description: string;
  amount_minor: string;
  direction: "debit" | "credit";
}

/** The rows of a scope, locked when inside a change; an unknown single row, selection id or batch is not_found. */
async function rowsOf(db: Tx, scope: ApprovalScope, lock: boolean): Promise<ScopeRow[]> {
  const where =
    scope.kind === "single"
      ? db`t.id = ${scope.id}`
      : scope.kind === "selection"
        ? db`t.id IN ${db(scope.ids)}`
        : scope.kind === "period"
          ? db`t.original_date BETWEEN ${scope.from}::date AND ${scope.to}::date`
          : db`t.import_batch_id = ${scope.batchId}::uuid`;
  const rows = await db<ScopeRow[]>`
    SELECT t.id, t.approval_state, c.kind AS category_kind, to_char(t.original_date, 'YYYY-MM-DD') AS original_date,
           t.description, t.amount_minor::text AS amount_minor, t.direction
    FROM transaction t JOIN category c ON c.id = t.category_id
    WHERE ${where}
    ORDER BY t.original_date, t.id
    ${lock ? db`FOR UPDATE OF t` : db``}`;
  if (scope.kind === "single" && rows.length === 0)
    throw new ApprovalError("not_found", "Transaction not found");
  if (scope.kind === "selection" && rows.length !== scope.ids.length)
    throw new ApprovalError("not_found", "A selected transaction was not found");
  if (scope.kind === "batch" && rows.length === 0) {
    const [batch] = await db`SELECT 1 FROM import_batch WHERE id = ${scope.batchId}::uuid`;
    if (batch === undefined) throw new ApprovalError("not_found", "Import batch not found");
  }
  return rows;
}

interface Split {
  change: ScopeRow[];
  already: ScopeRow[];
  unclassified: ScopeRow[];
}

function split(action: ApprovalAction, rows: readonly ScopeRow[]): Split {
  const target = action === "approve" ? "approved" : "unapproved";
  const out: Split = { change: [], already: [], unclassified: [] };
  for (const row of rows) {
    if (row.approval_state === target) out.already.push(row);
    else if (action === "approve" && row.category_kind === "unclassified")
      out.unclassified.push(row);
    else out.change.push(row);
  }
  return out;
}

const skippedView = (row: ScopeRow): ApprovalSkippedRow => ({
  id: row.id,
  originalDate: row.original_date,
  description: row.description,
  amountMinor: row.amount_minor,
  direction: row.direction,
});

/** The impact of an action on a scope; writes nothing and leaves no audit entry. */
export async function previewApproval(
  deps: CommandDeps,
  actor: Actor,
  action: ApprovalAction,
  scope: ApprovalScope,
): Promise<ApprovalPreview> {
  if (!(await deps.policy.authorize(actor, ACTION_OF[action])))
    throw new NotPermittedError(ACTION_OF[action]);
  const rows = await readOwner(deps.sql, ownerOf(actor), (db) =>
    rowsOf(db as unknown as Tx, scope, false),
  );
  const parts = split(action, rows);
  return {
    action,
    inScope: rows.length,
    willChange: parts.change.length,
    alreadyInState: parts.already.length,
    skippedUnclassified: parts.unclassified.map(skippedView),
    dateBasis: "original",
  };
}

export interface ApplyApprovalInput {
  action: ApprovalAction;
  scope: ApprovalScope;
  confirm?: boolean;
  expectedCount?: number;
}

/**
 * Approves or unapproves the rows of a scope in one database transaction with its audit: one entry per changed
 * row, plus one summary entry sharing an operation id for every scope except a single row (ADR 0009).
 */
export async function applyApproval(
  deps: CommandDeps,
  actor: Actor,
  input: ApplyApprovalInput,
): Promise<ApprovalResult> {
  const { action, scope } = input;
  const bulk = scope.kind !== "single";
  if (bulk && input.confirm !== true)
    throw new ApprovalError("confirmation_required", "A bulk approval needs explicit confirmation");
  return run<ApprovalResult>(deps, actor, ACTION_OF[action], async (tx) => {
    const parts = split(action, await rowsOf(tx, scope, true));
    if (!bulk && parts.unclassified.length > 0)
      throw new ApprovalError("unclassified", "An unclassified transaction cannot be approved");
    if (input.expectedCount !== undefined && input.expectedCount !== parts.change.length)
      throw new ApprovalError("preview_stale", "The scope changed since the preview");
    const ids = parts.change.map((r) => r.id);
    const result: ApprovalResult = {
      action,
      changed: ids.length,
      alreadyInState: parts.already.length,
      skippedUnclassified: parts.unclassified.length,
      changedIds: ids,
      operationId: null,
    };
    if (ids.length === 0) return { result, audit: [] };

    const now = deps.now();
    if (action === "approve")
      await tx`UPDATE transaction SET approval_state = 'approved', approved_at = ${now},
               approved_by = ${actor.userId}, updated_at = ${now} WHERE id IN ${tx(ids)}`;
    else
      await tx`UPDATE transaction SET approval_state = 'unapproved', approved_at = NULL,
               approved_by = NULL, updated_at = ${now} WHERE id IN ${tx(ids)}`;

    const operationId = bulk ? randomUUID() : null;
    const [oldState, newState] =
      action === "approve" ? ["unapproved", "approved"] : ["approved", "unapproved"];
    const audit: AuditDraft[] = ids.map((id) => ({
      entityType: "transaction",
      entityId: id,
      changes: [{ field: "approval_state", old: oldState, new: newState }],
      operationId,
    }));
    if (operationId !== null)
      audit.push({
        entityType: "approval",
        entityId: operationId,
        operationId,
        details: {
          action,
          scope: scope.kind,
          ...(scope.kind === "period" ? { from: scope.from, to: scope.to } : {}),
          ...(scope.kind === "batch" ? { importBatchId: scope.batchId } : {}),
          changed: ids.length,
          alreadyInState: parts.already.length,
          skippedUnclassified: parts.unclassified.length,
        },
      });
    return { result: { ...result, operationId }, audit };
  });
}

export { allowApprovedChange, previewApprovedChanges, resolveIncludeApproved } from "./explicit.js";
