import type { RuleMatchCount } from "@cflow/contracts";
import { keywordMatches, type RuleList } from "@cflow/domain";
import { normalizeDescription } from "@cflow/domain/identity";
import type { Sql } from "../db/client.js";

// The live hint of "create a rule from this fix" (M3-05, FR-RUL-07, UXD-06): how many stored rows a candidate
// keyword would match, with the same normalization and whole-word test as the engine (M3-01). It reads only;
// a new rule never changes a stored row (FR-RUL-03#2). Rows are grouped by description first, so the matcher
// runs once per distinct text.

export interface MatchCountInput {
  list: RuleList;
  keyword: string;
  wholeWord: boolean;
  /** The row being fixed; it is not counted. */
  exceptId?: string;
}

export async function matchCount(sql: Sql, input: MatchCountInput): Promise<RuleMatchCount> {
  const keyword = normalizeDescription(input.keyword.trim());
  const count: RuleMatchCount = { queue: 0, other: 0 };
  if (keyword === "") return count;
  // FR-RUL-01: a debit searches the expense list only; a credit searches both lists.
  const credits = input.list === "income" ? sql`AND t.direction = 'credit'` : sql``;
  const except = input.exceptId === undefined ? sql`` : sql`AND t.id <> ${input.exceptId}`;
  const groups = await sql<{ description: string; open: boolean; n: string }[]>`
    SELECT t.description, c.kind = 'unclassified' AS open, count(*)::text AS n
    FROM transaction t JOIN category c ON c.id = t.category_id
    WHERE true ${credits} ${except}
    GROUP BY t.description, c.kind = 'unclassified'`;
  for (const g of groups) {
    if (!keywordMatches(normalizeDescription(g.description), keyword, input.wholeWord)) continue;
    if (g.open) count.queue += Number(g.n);
    else count.other += Number(g.n);
  }
  return count;
}
