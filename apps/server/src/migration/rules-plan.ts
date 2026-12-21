import { normalizeDescription } from "@cflow/domain/identity";
import type { LegacyMappingRow, LegacyRuleRow } from "./rules-reader.js";
import { SHEET_INTERNAL_TRANSFER, SHEET_UNCLASSIFIED } from "./vocabulary.js";

// M8-02 (FR-MIG-03, migration-spec sections 4 and 7): from the legacy rules and the sub-to-parent mapping to a
// plan of what to create, what the clean-up removes and what blocks the run. Pure: the database state comes in
// as data, so the same function plans the preview and the run under the lock.

export type RuleListName = "expense" | "income";
export type ReservedKey = "unclassified" | "internal_transfer";

export interface ExistingCategory {
  readonly id: string;
  readonly name: string;
  readonly kind: "income" | "expense" | "transfer" | "unclassified";
  readonly parentId: string | null;
  readonly reservedKey: string | null;
}

export interface ExistingState {
  /** Active categories only. */
  readonly categories: readonly ExistingCategory[];
  /** Seeded system rules (the payment-app rules): a legacy rule with the same keyword is replaced by them. */
  readonly systemRules: readonly { list: RuleListName; keywordNorm: string }[];
  /** Rules that are not system rules, with the name of their target: a re-run finds them again. */
  readonly rules: readonly {
    list: RuleListName;
    keywordNorm: string;
    targetName: string;
    maaserFlag: boolean;
  }[];
}

export interface SheetCategoryUse {
  readonly debit: number;
  readonly credit: number;
}

export interface RulesPlanInput {
  readonly expenseRules: readonly LegacyRuleRow[];
  readonly incomeRules: readonly LegacyRuleRow[];
  readonly mapping: readonly LegacyMappingRow[];
  /** Optional: how the data sheet uses each category name, to tell an income category from an expense one. */
  readonly sheetUse?: ReadonlyMap<string, SheetCategoryUse>;
  readonly existing: ExistingState;
}

export type CleanupCode = "empty_keyword" | "exact_duplicate" | "replaced_by_system_rule";

export interface CleanupLine {
  readonly list: RuleListName;
  /** The place in the legacy list. */
  readonly position: number;
  readonly code: CleanupCode;
  /** For an exact duplicate: the place of the rule it repeats. */
  readonly duplicateOf?: number;
}

export type PlanIssueCode =
  | "unknown_category"
  | "category_ambiguous"
  | "sub_in_two_parents"
  | "sub_kind_conflict"
  | "parent_kind_conflict"
  | "reserved_parent_full";

export interface PlanIssue {
  readonly code: PlanIssueCode;
  readonly name: string;
  readonly list?: RuleListName;
  readonly position?: number;
}

export interface PlannedRule {
  readonly list: RuleListName;
  readonly keyword: string;
  /** The sheet's name of the target sub category (resolved to an id when the plan runs). */
  readonly category: string;
  readonly maaserFlag: boolean;
  readonly sourcePosition: number;
}

export interface RulesPlan {
  readonly createParents: readonly { name: string; kind: "income" | "expense" }[];
  readonly createSubs: readonly { name: string; parent: string; kind: "income" | "expense" }[];
  /** Rules to add after the system rules, in the legacy order. */
  readonly rules: readonly PlannedRule[];
  readonly cleanup: readonly CleanupLine[];
  readonly issues: readonly PlanIssue[];
  readonly counts: {
    readonly rulesRead: { readonly expense: number; readonly income: number };
    readonly rulesAdded: number;
    readonly rulesAlreadyPresent: number;
    readonly parentsCreated: number;
    readonly subsCreated: number;
    readonly subsAlreadyPresent: number;
  };
}

const lower = (name: string): string => name.toLowerCase();

export function reservedKeyOfSheetName(name: string): ReservedKey | null {
  if (name === SHEET_UNCLASSIFIED) return "unclassified";
  if (name === SHEET_INTERNAL_TRANSFER) return "internal_transfer";
  return null;
}

/** The clean-up of one legacy list: removals with their reason, and the rules that stay, in order. */
function cleanList(
  list: RuleListName,
  rows: readonly LegacyRuleRow[],
  existing: ExistingState,
): { kept: LegacyRuleRow[]; cleanup: CleanupLine[] } {
  const system = new Set(
    existing.systemRules.filter((r) => r.list === list).map((r) => r.keywordNorm),
  );
  const kept: LegacyRuleRow[] = [];
  const cleanup: CleanupLine[] = [];
  const seen = new Map<string, number>();
  for (const row of rows) {
    const norm = normalizeDescription(row.keyword);
    if (norm === "") {
      cleanup.push({ list, position: row.position, code: "empty_keyword" });
      continue;
    }
    if (system.has(norm)) {
      cleanup.push({ list, position: row.position, code: "replaced_by_system_rule" });
      continue;
    }
    const key = [norm, lower(row.category), row.maaserFlag ? "1" : "0"].join("\u001f");
    const first = seen.get(key);
    if (first !== undefined) {
      cleanup.push({ list, position: row.position, code: "exact_duplicate", duplicateOf: first });
      continue;
    }
    seen.set(key, row.position);
    kept.push(row);
  }
  return { kept, cleanup };
}

export function planRulesMigration(input: RulesPlanInput): RulesPlan {
  const { existing } = input;
  const issues: PlanIssue[] = [];

  const expense = cleanList("expense", input.expenseRules, existing);
  const income = cleanList("income", input.incomeRules, existing);

  // ---- the mapping: one parent per sub ----
  const parentOfSub = new Map<string, string>();
  for (const row of input.mapping) {
    if (reservedKeyOfSheetName(row.sub) !== null) continue;
    const known = parentOfSub.get(lower(row.sub));
    if (known !== undefined && known !== row.parent) {
      issues.push({ code: "sub_in_two_parents", name: row.sub });
    } else {
      parentOfSub.set(lower(row.sub), row.parent);
    }
  }

  // ---- the kind of each sub of the mapping ----
  const incomeTargets = new Set(income.kept.map((r) => lower(r.category)));
  const expenseTargets = new Set(expense.kept.map((r) => lower(r.category)));
  const kindOfSub = (name: string): "income" | "expense" | "conflict" => {
    const asIncome = incomeTargets.has(lower(name));
    if (asIncome && expenseTargets.has(lower(name))) return "conflict";
    if (asIncome) return "income";
    const use = input.sheetUse?.get(name);
    return use !== undefined && use.debit === 0 && use.credit > 0 ? "income" : "expense";
  };

  const activeSubs = existing.categories.filter((c) => c.parentId !== null);
  const activeParents = existing.categories.filter((c) => c.parentId === null);
  const createSubs: { name: string; parent: string; kind: "income" | "expense" }[] = [];
  const parentKinds = new Map<string, Set<"income" | "expense">>();
  let subsAlreadyPresent = 0;
  const reportedSubs = new Set<string>();
  for (const row of input.mapping) {
    if (reservedKeyOfSheetName(row.sub) !== null) continue;
    if (reportedSubs.has(lower(row.sub))) continue;
    reportedSubs.add(lower(row.sub));
    if (parentOfSub.get(lower(row.sub)) !== row.parent) continue;
    const found = activeSubs.filter((c) => lower(c.name) === lower(row.sub));
    if (found.length > 1) {
      issues.push({ code: "category_ambiguous", name: row.sub });
      continue;
    }
    if (found.length === 1) {
      subsAlreadyPresent += 1;
      continue;
    }
    const kind = kindOfSub(row.sub);
    if (kind === "conflict") {
      issues.push({ code: "sub_kind_conflict", name: row.sub });
      continue;
    }
    // A reserved parent (for example the charity parent) takes no further sub categories.
    const reservedParent = activeParents.find(
      (p) =>
        lower(p.name) === lower(row.parent) &&
        activeSubs.some((s) => s.parentId === p.id && s.reservedKey !== null),
    );
    if (reservedParent !== undefined) {
      issues.push({ code: "reserved_parent_full", name: row.sub });
      continue;
    }
    createSubs.push({ name: row.sub, parent: row.parent, kind });
    const kinds = parentKinds.get(row.parent) ?? new Set();
    kinds.add(kind);
    parentKinds.set(row.parent, kinds);
  }

  const createParents: { name: string; kind: "income" | "expense" }[] = [];
  const usable = createSubs.filter((s) => {
    if ((parentKinds.get(s.parent)?.size ?? 0) > 1) return false;
    return true;
  });
  for (const [parent, kinds] of parentKinds) {
    if (kinds.size > 1) {
      issues.push({ code: "parent_kind_conflict", name: parent });
      continue;
    }
    const kind = [...kinds][0] as "income" | "expense";
    if (!activeParents.some((p) => lower(p.name) === lower(parent) && p.kind === kind)) {
      createParents.push({ name: parent, kind });
    }
  }

  // ---- the rules: every target must be a reserved category, an existing sub or a sub the plan creates ----
  const planned = new Set(createSubs.map((s) => lower(s.name)));
  const resolvable = (name: string): boolean => {
    if (reservedKeyOfSheetName(name) !== null) return true;
    if (planned.has(lower(name))) return true;
    const found = activeSubs.filter((c) => lower(c.name) === lower(name));
    return found.length === 1;
  };
  const rules: PlannedRule[] = [];
  let alreadyPresent = 0;
  for (const [list, kept] of [
    ["expense", expense.kept],
    ["income", income.kept],
  ] as const) {
    for (const row of kept) {
      if (!resolvable(row.category)) {
        const ambiguous =
          activeSubs.filter((c) => lower(c.name) === lower(row.category)).length > 1;
        issues.push({
          code: ambiguous ? "category_ambiguous" : "unknown_category",
          name: row.category,
          list,
          position: row.position,
        });
        continue;
      }
      const norm = normalizeDescription(row.keyword);
      const present = existing.rules.some(
        (r) =>
          r.list === list &&
          r.keywordNorm === norm &&
          lower(r.targetName) === lower(row.category) &&
          r.maaserFlag === row.maaserFlag,
      );
      if (present) {
        alreadyPresent += 1;
        continue;
      }
      rules.push({
        list,
        keyword: row.keyword,
        category: row.category,
        maaserFlag: row.maaserFlag,
        sourcePosition: row.position,
      });
    }
  }

  return {
    createParents,
    createSubs: usable,
    rules,
    cleanup: [...expense.cleanup, ...income.cleanup],
    issues,
    counts: {
      rulesRead: { expense: input.expenseRules.length, income: input.incomeRules.length },
      rulesAdded: rules.length,
      rulesAlreadyPresent: alreadyPresent,
      parentsCreated: createParents.length,
      subsCreated: usable.length,
      subsAlreadyPresent,
    },
  };
}
