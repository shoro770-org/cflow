import type { RuleEarlierMatch, RuleMatchCount } from "@cflow/contracts";
import { findWinningRule, keywordMatches, type Direction, type RuleList } from "@cflow/domain";
import { normalizeDescription } from "@cflow/domain/identity";
import type { Sql } from "../db/client.js";
import { loadClassifier } from "./repository.js";

// The live hint of "create a rule from this fix" (M3-05, FR-RUL-07, UXD-06): how many stored rows a candidate
// keyword would match, with the same normalization and whole-word test as the engine (M3-01). It reads only;
// a new rule never changes a stored row (FR-RUL-03#2). Rows are grouped by description first, so the matcher
// runs once per distinct text. With a position (M3-08) it also names the existing rules that would win first
// for some of those rows: the shadow warning of UXD-06.

export interface MatchCountInput {
  list: RuleList;
  keyword: string;
  wholeWord: boolean;
  /** The row being fixed; it is not counted. */
  exceptId?: string;
  /**
   * Where the candidate would sit in its list (1-based): rules of the list at a lower position are ahead of it,
   * and for a credit every income rule is ahead of an expense rule (FR-RUL-01). For a new rule this is its
   * insert position; for an edited rule its own position, so the rule itself is not ahead of itself.
   */
  position?: number;
}

export async function matchCount(sql: Sql, input: MatchCountInput): Promise<RuleMatchCount> {
  const keyword = normalizeDescription(input.keyword.trim());
  const count: RuleMatchCount = { queue: 0, other: 0 };
  if (input.position !== undefined) count.earlier = [];
  if (keyword === "") return count;
  // FR-RUL-01: a debit searches the expense list only; a credit searches both lists.
  const credits = input.list === "income" ? sql`AND t.direction = 'credit'` : sql``;
  const except = input.exceptId === undefined ? sql`` : sql`AND t.id <> ${input.exceptId}`;
  const groups = await sql<
    { description: string; direction: Direction; open: boolean; n: string }[]
  >`
    SELECT t.description, t.direction, c.kind = 'unclassified' AS open, count(*)::text AS n
    FROM transaction t JOIN category c ON c.id = t.category_id
    WHERE true ${credits} ${except}
    GROUP BY t.description, t.direction, c.kind = 'unclassified'`;
  const matched = groups.filter((g) =>
    keywordMatches(normalizeDescription(g.description), keyword, input.wholeWord),
  );
  for (const g of matched) {
    if (g.open) count.queue += Number(g.n);
    else count.other += Number(g.n);
  }
  if (input.position === undefined || matched.length === 0) return count;

  const position = input.position;
  const { rules, categories } = await loadClassifier(sql);
  const ofList = rules.filter((r) => r.list === input.list && r.position < position);
  // A credit on an expense candidate meets every income rule first; a debit never reaches the income list.
  const creditAhead =
    input.list === "expense" ? [...rules.filter((r) => r.list === "income"), ...ofList] : ofList;
  const byRule = new Map<string, RuleEarlierMatch>();
  for (const g of matched) {
    const candidates = g.direction === "credit" ? creditAhead : ofList;
    const winner = findWinningRule(g.direction, g.description, candidates, categories);
    if (winner === null) continue;
    const entry = byRule.get(winner.id) ?? {
      ruleId: winner.id,
      list: winner.list,
      position: winner.position,
      keyword: winner.keyword,
      rows: 0,
    };
    entry.rows += Number(g.n);
    byRule.set(winner.id, entry);
  }
  count.earlier = [...byRule.values()].sort((a, b) =>
    a.list === b.list ? a.position - b.position : a.list === "income" ? -1 : 1,
  );
  return count;
}
