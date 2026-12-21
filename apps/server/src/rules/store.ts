import { CategoryError, type RuleRef, type RuleStore } from "../categories/index.js";
import type { Tx } from "../command/index.js";
import type { Q } from "./repository.js";

// The category service's rule port (ADR 0018 section 4) over the `rule` table of migration 0005: a category
// cancel moves the rules of the cancelled category to its replacement, and "restore these rules" moves them
// back, inside the category's own transaction. The audit entries are the category service's.

export const dbRuleStore: RuleStore = {
  async listTargeting(q: Q, categoryId: string): Promise<RuleRef[]> {
    return q<RuleRef[]>`SELECT id FROM rule WHERE target_category_id = ${categoryId}
                        ORDER BY list, position`;
  },

  async retarget(tx: Tx, ruleIds: readonly string[], categoryId: string): Promise<void> {
    if (ruleIds.length === 0) return;
    // D-118: a rule with the ma'aser flag never targets the charity category. The database guard refuses it
    // too; this check turns the refusal into a category error instead of a failed request.
    const [flagged] = await tx<{ n: bigint }[]>`
      SELECT count(*) AS n FROM rule r, category c
      WHERE r.id = ANY(${ruleIds as string[]}) AND r.maaser_flag AND c.id = ${categoryId}
        AND (c.reserved_key IS NOT DISTINCT FROM 'charity'
          OR c.parent_id = (SELECT parent_id FROM category WHERE reserved_key = 'charity'))`;
    if ((flagged?.n ?? 0n) > 0n) {
      throw new CategoryError(
        "charity_flag",
        "A rule with the ma'aser flag cannot target the charity category",
      );
    }
    await tx`UPDATE rule SET target_category_id = ${categoryId} WHERE id = ANY(${ruleIds as string[]})`;
  },
};
