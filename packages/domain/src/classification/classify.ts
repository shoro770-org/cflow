// The classification engine (M3-01, FR-RUL-01/02/04, FR-IMP-14, D-043): pure, no I/O.
// First match in position order wins; a debit searches the expense list only; a credit searches the income
// list first and then the expense list; a rule whose target category is not active is skipped (ADR 0018);
// nothing matched means "default" (unclassified), never a guess (BR-05).

import { normalizeDescription } from "../identity/normalize.js";
import {
  deriveTypeAndRefund,
  type CategoryKind,
  type Direction,
  type ProviderKind,
  type TransactionType,
} from "./derive-type-and-refund.js";

export type RuleList = "income" | "expense";

export interface ClassifyRule {
  readonly id: string;
  readonly list: RuleList;
  readonly position: number;
  readonly keyword: string;
  /** Whole-word switch (D-081): the keyword must be delimited by a non letter-or-digit or the text edge. */
  readonly wholeWord: boolean;
  readonly targetCategoryId: string;
  readonly maaserFlag: boolean;
}

export interface ClassifyCategory {
  readonly kind: CategoryKind;
  readonly active: boolean;
}

export interface ClassifyInput {
  readonly direction: Direction;
  readonly providerKind: ProviderKind;
  readonly description: string;
  readonly rules: readonly ClassifyRule[];
  readonly categories: ReadonlyMap<string, ClassifyCategory>;
  /** All income counts for ma'aser unless marked otherwise (FR-SET-07#4); without it only a rule sets the flag. */
  readonly incomeCounts?: boolean;
}

/** Income in the sense of the ma'aser base: an internal transfer that comes in is not income. */
export function isCountedIncome(type: TransactionType, categoryKind: CategoryKind): boolean {
  return type === "income" && categoryKind !== "transfer";
}

/**
 * The flag of a row after a category change that says nothing about the flag. Where all income counts, a row that
 * becomes income gets it and a row that stops being income loses it (a flagged expense would reduce the base).
 */
export function flagAfterCategoryChange(
  flag: boolean,
  wasIncome: boolean,
  isIncome: boolean,
): boolean {
  return wasIncome === isIncome ? flag : isIncome;
}

export type ClassifyResult =
  | {
      readonly source: "rule";
      readonly ruleId: string;
      readonly categoryId: string;
      readonly maaserFlag: boolean;
      readonly type: TransactionType;
      readonly isRefund: boolean;
    }
  | {
      readonly source: "default";
      readonly ruleId: null;
      /** The caller assigns its reserved Unclassified category. */
      readonly categoryId: null;
      readonly maaserFlag: boolean;
      readonly type: TransactionType;
      readonly isRefund: boolean;
    };

const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

/** True when the already normalized keyword occurs in the already normalized text (plain characters, no regex). */
export function keywordMatches(normText: string, normKeyword: string, wholeWord: boolean): boolean {
  if (normKeyword === "") return false;
  let from = 0;
  for (;;) {
    const at = normText.indexOf(normKeyword, from);
    if (at < 0) return false;
    if (!wholeWord) return true;
    const before =
      at === 0 ? "" : (Array.from(normText.slice(Math.max(0, at - 2), at)).at(-1) ?? "");
    const after =
      Array.from(normText.slice(at + normKeyword.length, at + normKeyword.length + 2))[0] ?? "";
    const bounded = !LETTER_OR_DIGIT.test(before) && !LETTER_OR_DIGIT.test(after);
    if (bounded) return true;
    from = at + 1;
  }
}

function searchOrder(direction: Direction): readonly RuleList[] {
  return direction === "credit" ? ["income", "expense"] : ["expense"];
}

/** The winning rule for a description, or null. Rules may be passed in any order. */
export function findWinningRule(
  direction: Direction,
  description: string,
  rules: readonly ClassifyRule[],
  categories: ReadonlyMap<string, ClassifyCategory>,
): ClassifyRule | null {
  const text = normalizeDescription(description);
  for (const list of searchOrder(direction)) {
    const ordered = rules.filter((r) => r.list === list).sort((a, b) => a.position - b.position);
    for (const rule of ordered) {
      if (categories.get(rule.targetCategoryId)?.active !== true) continue;
      if (keywordMatches(text, normalizeDescription(rule.keyword), rule.wholeWord)) return rule;
    }
  }
  return null;
}

export function classify(input: ClassifyInput): ClassifyResult {
  const rule = findWinningRule(input.direction, input.description, input.rules, input.categories);
  if (rule === null) {
    const derived = deriveTypeAndRefund({
      direction: input.direction,
      providerKind: input.providerKind,
      categoryKind: "unclassified",
      description: input.description,
    });
    const maaserFlag = input.incomeCounts === true && isCountedIncome(derived.type, "unclassified");
    return { source: "default", ruleId: null, categoryId: null, maaserFlag, ...derived };
  }
  const kind = input.categories.get(rule.targetCategoryId)?.kind ?? "unclassified";
  const derived = deriveTypeAndRefund({
    direction: input.direction,
    providerKind: input.providerKind,
    categoryKind: kind,
    description: input.description,
  });
  // A rule of the expense list says nothing about income it happens to catch (a payment-app row that comes in).
  const caughtIncome =
    input.incomeCounts === true && rule.list === "expense" && isCountedIncome(derived.type, kind);
  return {
    source: "rule",
    ruleId: rule.id,
    categoryId: rule.targetCategoryId,
    maaserFlag: rule.maaserFlag || caughtIncome,
    ...derived,
  };
}
