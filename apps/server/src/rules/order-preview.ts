import type { RuleOrderInfo } from "@cflow/contracts";
import { findShadowingRules, keywordMatches, type RuleList } from "@cflow/domain";
import { normalizeDescription } from "@cflow/domain/identity";
import type { Sql } from "../db/client.js";
import { loadClassifier } from "./repository.js";

// The rule-order preview of the rules list (M3-08, UXD-06, R-003, rules screen section 2): per rule, the earlier
// rule that shadows it, how many stored rows it classified, and how many stored rows its keyword matches. It reads
// only and never changes how a row is classified. The tags are computed over the whole list, whatever the screen
// filters, because shadowing depends on every earlier rule.

export async function orderPreview(sql: Sql, list?: RuleList): Promise<RuleOrderInfo[]> {
  const { rules, categories } = await loadClassifier(sql);
  const shadowed = findShadowingRules(rules, categories);
  const affected = await sql<{ rule_id: string; n: string }[]>`
    SELECT classified_rule_id AS rule_id, count(*)::text AS n FROM transaction
    WHERE classification_source = 'rule' AND classified_rule_id IS NOT NULL
    GROUP BY classified_rule_id`;
  const affects = new Map(affected.map((a) => [a.rule_id, Number(a.n)]));
  // One pass per distinct description: an income rule is searched by credits only (FR-RUL-01).
  const groups = await sql<{ description: string; direction: string; n: string }[]>`
    SELECT description, direction, count(*)::text AS n FROM transaction GROUP BY description, direction`;
  const texts = groups.map((g) => ({
    text: normalizeDescription(g.description),
    credit: g.direction === "credit",
    n: Number(g.n),
  }));
  const ordered = rules
    .filter((r) => list === undefined || r.list === list)
    .sort((a, b) => (a.list === b.list ? a.position - b.position : a.list === "income" ? -1 : 1));
  return ordered.map((r) => {
    const keyword = normalizeDescription(r.keyword);
    let matching = 0;
    for (const t of texts) {
      if (r.list === "income" && !t.credit) continue;
      if (keywordMatches(t.text, keyword, r.wholeWord)) matching += t.n;
    }
    const by = shadowed.get(r.id);
    return {
      ruleId: r.id,
      shadowedBy:
        by === undefined ? null : { ruleId: by.id, position: by.position, keyword: by.keyword },
      affects: affects.get(r.id) ?? 0,
      matching,
    };
  });
}
