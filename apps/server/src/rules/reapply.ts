import { randomUUID } from "node:crypto";
import {
  REAPPLY_SELECTION_MAX,
  type ApprovedChangePreview,
  type ReapplyChangeRow,
  type ReapplyPreview,
  type ReapplyResult,
  type ReapplyScope,
} from "@cflow/contracts";
import { classify, type ProviderKind } from "@cflow/domain";
import {
  ApprovalError,
  previewApprovedChanges,
  resolveIncludeApproved,
  type ApprovalErrorCode,
} from "../approval/index.js";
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
import { loadClassifier } from "./repository.js";

// Re-apply of the current rules to existing rows (M3-06, FR-RUL-09/10, FR-APR-03/04, D-074). The preview and the
// confirm run the same plan: a manual row is always skipped (FR-RUL-05), an approved row is skipped unless the
// user takes the explicit "include approved" option, and only rows whose category or flag would really change
// are written, so the preview count equals the rows changed (FR-RUL-10#1). An approved row is never made
// Unclassified, even with the option (FR-APR-01). The database guard (migration 0006) stays the last line.

const ACTION = "rule.reapply";

export type ReapplyErrorCode = ApprovalErrorCode;

export class ReapplyError extends Error {
  constructor(
    readonly code: ReapplyErrorCode,
    message: string,
  ) {
    super(message);
  }
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(text: string): boolean {
  if (!ISO_DATE.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

/** Shape checks of a scope that came over the wire; throws invalid_scope. */
export function parseReapplyScope(value: unknown): ReapplyScope {
  const bad = (): never => {
    throw new ReapplyError("invalid_scope", "Invalid scope");
  };
  if (typeof value !== "object" || value === null) return bad();
  const scope = value as Record<string, unknown>;
  switch (scope["kind"]) {
    case "selection": {
      const ids = scope["ids"];
      if (!Array.isArray(ids) || ids.length === 0 || ids.length > REAPPLY_SELECTION_MAX)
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
    case "unclassified":
      return { kind: "unclassified" };
    case "all":
      return { kind: "all" };
    default:
      return bad();
  }
}

interface ScopeRow {
  id: string;
  original_date: string;
  description: string;
  amount_minor: string;
  direction: "debit" | "credit";
  provider_kind: ProviderKind;
  category_id: string;
  maaser_flag: boolean;
  classification_source: string;
  approval_state: "approved" | "unapproved";
}

async function rowsOf(tx: Tx, scope: ReapplyScope, lock: boolean): Promise<ScopeRow[]> {
  const where =
    scope.kind === "selection"
      ? tx`t.id IN ${tx(scope.ids)}`
      : scope.kind === "period"
        ? tx`t.original_date BETWEEN ${scope.from}::date AND ${scope.to}::date`
        : scope.kind === "unclassified"
          ? tx`c.kind = 'unclassified'`
          : tx`TRUE`;
  const rows = await tx<ScopeRow[]>`
    SELECT t.id, to_char(t.original_date, 'YYYY-MM-DD') AS original_date, t.description,
           t.amount_minor::text AS amount_minor, t.direction, p.kind AS provider_kind, t.category_id,
           t.maaser_flag, t.classification_source, t.approval_state
    FROM transaction t
    JOIN category c ON c.id = t.category_id
    JOIN account a ON a.id = t.account_id
    JOIN provider p ON p.code = a.provider_code
    WHERE ${where}
    ORDER BY t.original_date, t.id
    ${lock ? tx`FOR UPDATE OF t` : tx``}`;
  if (scope.kind === "selection" && rows.length !== scope.ids.length)
    throw new ReapplyError("not_found", "A selected transaction was not found");
  return rows;
}

interface Next {
  categoryId: string;
  maaserFlag: boolean;
  source: "rule" | "default";
  ruleId: string | null;
  type: string;
  isRefund: boolean;
}

interface Planned {
  row: ScopeRow;
  next: Next;
}

interface Plan {
  inScope: number;
  /** Unapproved, non-manual rows whose category or flag changes. */
  change: Planned[];
  /** Approved, non-manual rows the option would change (never into Unclassified). */
  approvedChange: Planned[];
  /** Approved, non-manual rows the rules leave as they are. */
  approvedSame: number;
  /** Approved, non-manual rows the rules would make Unclassified: never changed. */
  approvedBlocked: number;
  unchanged: number;
  manual: number;
}

/** Classifies every row of the scope with one rule snapshot and sorts it by the precedence of D-074. */
async function plan(tx: Tx, rows: readonly ScopeRow[]): Promise<Plan> {
  const { rules, categories, incomeCounts } = await loadClassifier(tx);
  const [unclassified] = await tx<{ id: string }[]>`
    SELECT id FROM category WHERE reserved_key = 'unclassified'`;
  const out: Plan = {
    inScope: rows.length,
    change: [],
    approvedChange: [],
    approvedSame: 0,
    approvedBlocked: 0,
    unchanged: 0,
    manual: 0,
  };
  for (const row of rows) {
    // Manual first: a row that is both manual and approved counts once, as manual (D-074).
    if (row.classification_source === "manual") {
      out.manual += 1;
      continue;
    }
    const c = classify({
      direction: row.direction,
      providerKind: row.provider_kind,
      description: row.description,
      rules,
      categories,
      incomeCounts,
    });
    const next: Next = {
      categoryId: c.categoryId ?? unclassified?.id ?? "",
      maaserFlag: c.maaserFlag,
      source: c.source,
      ruleId: c.ruleId,
      type: c.type,
      isRefund: c.isRefund,
    };
    const same = next.categoryId === row.category_id && next.maaserFlag === row.maaser_flag;
    if (row.approval_state === "approved") {
      if (same) out.approvedSame += 1;
      else if (c.categoryId === null || categories.get(c.categoryId)?.kind === "unclassified")
        out.approvedBlocked += 1;
      else out.approvedChange.push({ row, next });
    } else if (same) out.unchanged += 1;
    else out.change.push({ row, next });
  }
  return out;
}

const view = ({ row, next }: Planned): ReapplyChangeRow => ({
  id: row.id,
  originalDate: row.original_date,
  description: row.description,
  amountMinor: row.amount_minor,
  direction: row.direction,
  approved: row.approval_state === "approved",
  before: { categoryId: row.category_id, maaserFlag: row.maaser_flag },
  after: { categoryId: next.categoryId, maaserFlag: next.maaserFlag },
});

function approvedPreviewOf(tx: Tx, p: Plan): Promise<ApprovedChangePreview> {
  return previewApprovedChanges(
    tx,
    p.approvedChange.map(({ row, next }) => ({
      id: row.id,
      categoryId: next.categoryId,
      maaserFlag: next.maaserFlag,
    })),
  );
}

interface Counts {
  willChange: Planned[];
  unchanged: number;
  skippedManual: number;
  skippedApproved: number;
}

function counts(p: Plan, includeApproved: boolean): Counts {
  const approved = p.approvedChange.length + p.approvedSame + p.approvedBlocked;
  const willChange = includeApproved ? [...p.change, ...p.approvedChange] : p.change;
  willChange.sort((a, b) =>
    a.row.original_date === b.row.original_date
      ? a.row.id < b.row.id
        ? -1
        : 1
      : a.row.original_date < b.row.original_date
        ? -1
        : 1,
  );
  return {
    willChange,
    unchanged: p.unchanged + (includeApproved ? p.approvedSame : 0),
    skippedManual: p.manual,
    skippedApproved: includeApproved ? p.approvedBlocked : approved,
  };
}

/** The impact of a re-apply on a scope; writes nothing and leaves no audit entry. */
export async function previewReapply(
  deps: CommandDeps,
  actor: Actor,
  scope: ReapplyScope,
  includeApproved = false,
): Promise<ReapplyPreview> {
  if (!(await deps.policy.authorize(actor, ACTION))) throw new NotPermittedError(ACTION);
  return readOwner(deps.sql, ownerOf(actor), async (db) => {
    const tx = db as unknown as Tx;
    const p = await plan(tx, await rowsOf(tx, scope, false));
    const c = counts(p, includeApproved);
    return {
      inScope: p.inScope,
      willChange: c.willChange.length,
      unchanged: c.unchanged,
      skippedManual: c.skippedManual,
      skippedApproved: c.skippedApproved,
      includeApproved,
      rows: c.willChange.map(view),
      approved: await approvedPreviewOf(tx, p),
    };
  });
}

export interface ApplyReapplyInput {
  scope: ReapplyScope;
  includeApproved?: boolean;
  confirm?: boolean;
  expectedCount?: number;
  expectedApprovedCount?: number;
}

/**
 * Re-applies the current rules to a scope in one database transaction with its audit: one entry per changed row
 * (category, flag and source before and after, the rule that matched) plus one summary entry sharing an
 * operation id. The previewed count must still hold; with "include approved" the previewed approved count too.
 */
export async function applyReapply(
  deps: CommandDeps,
  actor: Actor,
  input: ApplyReapplyInput,
): Promise<ReapplyResult> {
  if (input.confirm !== true)
    throw new ReapplyError("confirmation_required", "A re-apply needs explicit confirmation");
  if (input.expectedCount === undefined)
    throw new ReapplyError("preview_stale", "A re-apply needs the count of its preview");
  return run<ReapplyResult>(deps, actor, ACTION, async (tx) => {
    const p = await plan(tx, await rowsOf(tx, input.scope, true));
    let includeApproved: boolean;
    try {
      includeApproved = await resolveIncludeApproved(tx, await approvedPreviewOf(tx, p), {
        includeApproved: input.includeApproved === true,
        confirm: true,
        ...(input.expectedApprovedCount === undefined
          ? {}
          : { expectedCount: input.expectedApprovedCount }),
      });
    } catch (error) {
      if (error instanceof ApprovalError) throw new ReapplyError(error.code, error.message);
      throw error;
    }
    const c = counts(p, includeApproved);
    if (c.willChange.length !== input.expectedCount)
      throw new ReapplyError("preview_stale", "The rows to change differ from the preview");
    const result: ReapplyResult = {
      changed: c.willChange.length,
      unchanged: c.unchanged,
      skippedManual: c.skippedManual,
      skippedApproved: c.skippedApproved,
      includeApproved,
      changedIds: c.willChange.map((x) => x.row.id),
      operationId: null,
    };
    if (c.willChange.length === 0) return { result, audit: [] };

    // One UPDATE per distinct outcome (a handful: one per matching rule, plus Unclassified).
    const now = deps.now();
    const groups = new Map<string, { next: Next; ids: string[] }>();
    for (const { row, next } of c.willChange) {
      const key = JSON.stringify(next);
      const group = groups.get(key) ?? { next, ids: [] };
      group.ids.push(row.id);
      groups.set(key, group);
    }
    for (const { next, ids } of groups.values())
      await tx`UPDATE transaction SET category_id = ${next.categoryId}, maaser_flag = ${next.maaserFlag},
               type = ${next.type}, is_refund = ${next.isRefund}, classification_source = ${next.source},
               classified_rule_id = ${next.ruleId}, updated_at = ${now}
               WHERE id IN ${tx(ids)}`;

    const operationId = randomUUID();
    const audit: AuditDraft[] = c.willChange.map(({ row, next }) => {
      const changes: { field: string; old: unknown; new: unknown }[] = [];
      if (next.categoryId !== row.category_id)
        changes.push({ field: "category", old: row.category_id, new: next.categoryId });
      if (next.maaserFlag !== row.maaser_flag)
        changes.push({ field: "maaser_flag", old: row.maaser_flag, new: next.maaserFlag });
      if (next.source !== row.classification_source)
        changes.push({
          field: "classification_source",
          old: row.classification_source,
          new: next.source,
        });
      return {
        entityType: "transaction",
        entityId: row.id,
        changes,
        operationId,
        details: { ruleId: next.ruleId, approved: row.approval_state === "approved" },
      };
    });
    const { scope } = input;
    audit.push({
      entityType: "rule_reapply",
      entityId: operationId,
      operationId,
      details: {
        scope: scope.kind,
        ...(scope.kind === "period" ? { from: scope.from, to: scope.to } : {}),
        includeApproved,
        changed: result.changed,
        unchanged: result.unchanged,
        skippedManual: result.skippedManual,
        skippedApproved: result.skippedApproved,
      },
    });
    return { result: { ...result, operationId }, audit };
  });
}
