// The rule-order preview (M3-08, UXD-06, R-003): which rule can never be the first match because an earlier rule
// of the same list catches every description it could match. Pure, no I/O; an informational computation that
// never changes how the engine classifies (FR-RUL-02).

import { normalizeDescription } from "../identity/normalize.js";
import type { ClassifyCategory, ClassifyRule } from "./classify.js";

const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

type RuleKeyword = Pick<ClassifyRule, "keyword" | "wholeWord">;

/**
 * True when every description the later rule matches is matched by the earlier rule too, so the earlier rule
 * always wins. A substring keyword shadows any keyword that contains it. A whole-word keyword shadows a
 * whole-word keyword it matches as a whole word, and a substring keyword only where it is bounded inside that
 * keyword: at the keyword's edge the text around it is unknown (rule "bit" whole word does not shadow
 * "bit x", which also matches "orbit x").
 */
export function shadows(earlier: RuleKeyword, later: RuleKeyword): boolean {
  const e = normalizeDescription(earlier.keyword);
  const l = normalizeDescription(later.keyword);
  if (e === "" || l === "") return false;
  if (!earlier.wholeWord) return l.includes(e);
  // At the later keyword's edge the neighbour is the text around it: a non letter-or-digit (or the text edge)
  // when the later rule is whole word, anything when it is a substring rule.
  const bounded = (c: string | undefined) =>
    c === undefined ? later.wholeWord : !LETTER_OR_DIGIT.test(c);
  for (let at = l.indexOf(e); at >= 0; at = l.indexOf(e, at + 1)) {
    const before = Array.from(l.slice(0, at)).at(-1);
    const after = Array.from(l.slice(at + e.length))[0];
    if (bounded(before) && bounded(after)) return true;
  }
  return false;
}

/**
 * For each rule shadowed by an earlier rule of its own list, the earliest such rule (the "shadowed by #N" tag).
 * Only the list's own order counts: a debit never reaches the income list, so an income rule never shadows an
 * expense rule. A rule whose target category is not active is skipped by the engine and shadows nothing.
 */
export function findShadowingRules(
  rules: readonly ClassifyRule[],
  categories: ReadonlyMap<string, ClassifyCategory>,
): Map<string, ClassifyRule> {
  const result = new Map<string, ClassifyRule>();
  for (const list of ["income", "expense"] as const) {
    const ordered = rules.filter((r) => r.list === list).sort((a, b) => a.position - b.position);
    ordered.forEach((later, i) => {
      const by = ordered
        .slice(0, i)
        .find((e) => categories.get(e.targetCategoryId)?.active === true && shadows(e, later));
      if (by !== undefined) result.set(later.id, by);
    });
  }
  return result;
}
