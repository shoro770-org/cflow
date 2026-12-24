import type { RuleErrorCode, RuleView } from "@cflow/contracts";
import { RULE_KEYWORD_MAX } from "@cflow/contracts";
import type { RuleList } from "@cflow/domain";
import { normalizeDescription } from "@cflow/domain/identity";
import { run, type Actor, type AuditDraft, type CommandDeps, type Tx } from "../command/index.js";
import {
  deleteRule,
  getRule,
  getTarget,
  insertRule,
  lockList,
  readIncomeCounts,
  setPosition,
  shift,
  updateRule,
  viewOf,
  type RuleFields,
  type RuleRow,
} from "./repository.js";

export { listRules, loadClassifier, type RuleFilter } from "./repository.js";

// Rules service (M3-02, FR-RUL-01..04, D-062, D-074, D-081, D-118). Every mutation is the action `rule.change`
// through the command layer, so the change and its audit entry commit together; a refused change writes
// nothing and leaves no entry. A rule edit never touches a stored transaction (FR-RUL-03#2): only a new
// import or an explicit re-apply uses the edited rules.

export class RuleError extends Error {
  constructor(
    readonly code: RuleErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export interface CreateRuleInput {
  list: RuleList;
  keyword: string;
  targetCategoryId: string;
  maaserFlag?: boolean;
  wholeWord?: boolean;
  position?: number;
  confirm?: boolean;
}

export interface UpdateRuleInput {
  ruleId: string;
  keyword?: string;
  targetCategoryId?: string;
  maaserFlag?: boolean;
  wholeWord?: boolean;
}

const ACTION = "rule.change";

function cleanKeyword(keyword: string): string {
  const trimmed = keyword.trim();
  if (normalizeDescription(trimmed) === "") {
    throw new RuleError("invalid_keyword", "A rule keyword cannot be empty");
  }
  if (trimmed.length > RULE_KEYWORD_MAX) {
    throw new RuleError(
      "invalid_keyword",
      `A rule keyword is at most ${RULE_KEYWORD_MAX} characters`,
    );
  }
  return trimmed;
}

/** Target checks with clear messages; the database guard repeats them. */
async function checkTarget(
  tx: Tx,
  list: RuleList,
  categoryId: string,
  maaserFlag: boolean,
  targetChanges: boolean,
): Promise<{ kind: string }> {
  const target = await getTarget(tx, categoryId);
  if (target === undefined) throw new RuleError("category_not_found", "Category not found");
  if (target.parent_id === null) {
    throw new RuleError("invalid_target", "A rule targets a sub category, not a parent");
  }
  const fits =
    list === "income"
      ? target.kind === "income" || target.kind === "transfer"
      : target.kind === "expense" || target.kind === "transfer" || target.kind === "unclassified";
  if (!fits) {
    throw new RuleError(
      "invalid_target",
      list === "income"
        ? "An income rule targets an income category or the internal transfer category"
        : "An expense rule targets an expense, internal transfer or unclassified category",
    );
  }
  if (targetChanges && target.status !== "active") {
    throw new RuleError(
      "category_cancelled",
      "A cancelled category cannot be the target of a rule",
    );
  }
  if (maaserFlag && target.is_charity) {
    throw new RuleError(
      "charity_flag",
      "A rule that targets the charity category cannot set the ma'aser flag: donations never count toward the ma'aser base",
    );
  }
  return target;
}

function requireConfirmFor(system: readonly RuleRow[], confirm: boolean | undefined): void {
  if (system.length > 0 && confirm !== true) {
    throw new RuleError(
      "confirmation_required",
      "This changes the place of a system rule: the payment-app rules sit first so payment-app rows stay unclassified. Confirm to continue",
    );
  }
}

const fieldsOf = (row: RuleRow): RuleFields => ({
  keyword: row.keyword,
  wholeWord: row.match_mode === "whole_word",
  targetCategoryId: row.target_category_id,
  maaserFlag: row.maaser_flag,
});

const AUDIT_FIELD: Record<keyof RuleFields, string> = {
  keyword: "keyword",
  wholeWord: "match_mode",
  targetCategoryId: "target_category_id",
  maaserFlag: "maaser_flag",
};

const auditValue = (field: keyof RuleFields, value: RuleFields[keyof RuleFields]) =>
  field === "wholeWord" ? (value === true ? "whole_word" : "substring") : value;

function snapshot(row: RuleRow) {
  return [
    { field: "list", value: row.list },
    { field: "position", value: row.position },
    { field: "keyword", value: row.keyword },
    { field: "match_mode", value: row.match_mode },
    { field: "target_category_id", value: row.target_category_id },
    { field: "maaser_flag", value: row.maaser_flag },
    { field: "is_system", value: row.is_system },
  ];
}

function ruleAt(rows: readonly RuleRow[], id: string): RuleRow {
  const row = rows.find((r) => r.id === id);
  if (row === undefined) throw new RuleError("not_found", "Rule not found");
  return row;
}

function checkPosition(position: number, max: number): void {
  if (!Number.isInteger(position) || position < 1 || position > max) {
    throw new RuleError("invalid_position", `The position must be a whole number from 1 to ${max}`);
  }
}

/** Adds a rule at a position (default: the end of its list); later rules move down by one. */
export function createRule(
  deps: CommandDeps,
  actor: Actor,
  input: CreateRuleInput,
): Promise<RuleView> {
  return run(deps, actor, ACTION, async (tx) => {
    const keyword = cleanKeyword(input.keyword);
    const target = await checkTarget(
      tx,
      input.list,
      input.targetCategoryId,
      input.maaserFlag ?? false,
      true,
    );
    // Nothing said about the flag: income counts where all income does (FR-SET-07#4).
    const maaserFlag =
      input.maaserFlag ?? (target.kind === "income" && (await readIncomeCounts(tx)));
    const rows = await lockList(tx, input.list);
    const position = input.position ?? rows.length + 1;
    checkPosition(position, rows.length + 1);
    requireConfirmFor(
      rows.filter((r) => r.is_system && r.position >= position),
      input.confirm,
    );
    await shift(tx, input.list, position, rows.length, 1);
    const row = await insertRule(tx, {
      list: input.list,
      position,
      keyword,
      wholeWord: input.wholeWord ?? false,
      targetCategoryId: input.targetCategoryId,
      maaserFlag,
      at: deps.now(),
      by: actor.userId,
    });
    const audit: AuditDraft[] = [
      {
        entityType: "rule",
        entityId: row.id,
        changes: snapshot(row).map(({ field, value }) => ({ field, old: null, new: value })),
        details: { shifted: rows.length + 1 - position },
      },
    ];
    return { result: await viewOf(tx, row.id), audit };
  });
}

/** Changes keyword, target, flag or whole-word switch; position, list and the system mark stay (FR-RUL-04#4). */
export function updateRuleFields(
  deps: CommandDeps,
  actor: Actor,
  input: UpdateRuleInput,
): Promise<RuleView> {
  return run(deps, actor, ACTION, async (tx) => {
    const row = await getRule(tx, input.ruleId, true);
    if (row === undefined) throw new RuleError("not_found", "Rule not found");
    const before = fieldsOf(row);
    const retargeted =
      input.targetCategoryId !== undefined && input.targetCategoryId !== before.targetCategoryId;
    // Nothing said about the flag: a rule that moves from the internal transfer to income counts, as a new one does.
    const becomesIncome =
      input.maaserFlag === undefined &&
      retargeted &&
      (await getTarget(tx, input.targetCategoryId ?? ""))?.kind === "income" &&
      (await getTarget(tx, before.targetCategoryId))?.kind !== "income" &&
      (await readIncomeCounts(tx));
    const after: RuleFields = {
      keyword: input.keyword === undefined ? before.keyword : cleanKeyword(input.keyword),
      wholeWord: input.wholeWord ?? before.wholeWord,
      targetCategoryId: input.targetCategoryId ?? before.targetCategoryId,
      maaserFlag: becomesIncome || (input.maaserFlag ?? before.maaserFlag),
    };
    const fields = (Object.keys(AUDIT_FIELD) as (keyof RuleFields)[]).filter(
      (f) => after[f] !== before[f],
    );
    // Nothing that does not change is written or audited.
    if (fields.length === 0) return { result: await viewOf(tx, row.id), audit: [] };
    await checkTarget(
      tx,
      row.list,
      after.targetCategoryId,
      after.maaserFlag,
      after.targetCategoryId !== before.targetCategoryId,
    );
    await updateRule(tx, row.id, after, deps.now(), actor.userId);
    const audit: AuditDraft[] = [
      {
        entityType: "rule",
        entityId: row.id,
        changes: fields.map((f) => ({
          field: AUDIT_FIELD[f],
          old: auditValue(f, before[f]),
          new: auditValue(f, after[f]),
        })),
      },
    ];
    return { result: await viewOf(tx, row.id), audit };
  });
}

/** Moves a rule to a position of its list; the rules in between shift by one, all in one transaction. */
export function moveRule(
  deps: CommandDeps,
  actor: Actor,
  input: { ruleId: string; position: number; confirm?: boolean },
): Promise<RuleView> {
  return run(deps, actor, ACTION, async (tx) => {
    const found = await getRule(tx, input.ruleId);
    if (found === undefined) throw new RuleError("not_found", "Rule not found");
    const rows = await lockList(tx, found.list);
    const row = ruleAt(rows, found.id);
    checkPosition(input.position, rows.length);
    const from = row.position;
    const to = input.position;
    if (from === to) return { result: await viewOf(tx, row.id), audit: [] };
    const low = Math.min(from, to);
    const high = Math.max(from, to);
    requireConfirmFor(
      rows.filter((r) => r.is_system && r.position >= low && r.position <= high),
      input.confirm,
    );
    if (to < from) await shift(tx, row.list, to, from - 1, 1);
    else await shift(tx, row.list, from + 1, to, -1);
    await setPosition(tx, row.id, to, deps.now(), actor.userId);
    const audit: AuditDraft[] = [
      {
        entityType: "rule",
        entityId: row.id,
        changes: [{ field: "position", old: from, new: to }],
        details: { list: row.list, shifted: high - low },
      },
    ];
    return { result: await viewOf(tx, row.id), audit };
  });
}

/** Deletes a rule; later rules move up by one. Rows it classified keep their category (FR-RUL-03#2). */
export function deleteRuleById(
  deps: CommandDeps,
  actor: Actor,
  input: { ruleId: string; confirm?: boolean },
): Promise<{ deleted: true }> {
  return run(deps, actor, ACTION, async (tx) => {
    const found = await getRule(tx, input.ruleId);
    if (found === undefined) throw new RuleError("not_found", "Rule not found");
    const rows = await lockList(tx, found.list);
    const row = ruleAt(rows, found.id);
    requireConfirmFor(
      rows.filter((r) => r.is_system && r.position >= row.position),
      input.confirm,
    );
    await deleteRule(tx, row.id);
    await shift(tx, row.list, row.position + 1, rows.length, -1);
    const audit: AuditDraft[] = [
      {
        entityType: "rule",
        entityId: row.id,
        changes: snapshot(row).map(({ field, value }) => ({ field, old: value, new: null })),
        details: { shifted: rows.length - row.position },
      },
    ];
    return { result: { deleted: true as const }, audit };
  });
}
