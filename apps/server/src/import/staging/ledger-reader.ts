import type { Sql } from "../../db/client.js";

/**
 * The read-only questions the preview asks the ledger. A preview writes nothing (FR-IMP-05): this
 * interface has no write method, and the SQL implementation only selects.
 */
export interface LedgerReader {
  /** The provider code of an account key, or null when no such account exists. */
  accountProvider(accountKey: string): Promise<string | null>;
  /** Which of these transaction IDs already exist. */
  existingIds(ids: readonly string[]): Promise<Set<string>>;
  /** How many stored rows hold each of these content keys (identical rows of one account). */
  contentCounts(contentKeys: readonly string[]): Promise<Map<string, number>>;
  /** Which of these dates (YYYY-MM-DD) already hold rows of the account. */
  datesWithRows(accountKey: string, dates: readonly string[]): Promise<Set<string>>;
  /** The latest original date held for the account, or null for an account with no rows. */
  latestDate(accountKey: string): Promise<string | null>;
  /** Months (YYYY-MM) of the account that hold at least one approved transaction. */
  approvedMonths(accountKey: string): Promise<Set<string>>;
}

export function sqlLedgerReader(sql: Sql): LedgerReader {
  return {
    async accountProvider(accountKey) {
      const rows = await sql<{ p: string }[]>`
        SELECT provider_code AS p FROM account WHERE key = ${accountKey}`;
      return rows[0]?.p ?? null;
    },
    async existingIds(ids) {
      if (ids.length === 0) return new Set();
      const rows = await sql<{ id: string }[]>`
        SELECT id FROM transaction WHERE id = ANY(${ids as string[]})`;
      return new Set(rows.map((r) => r.id));
    },
    async contentCounts(contentKeys) {
      if (contentKeys.length === 0) return new Map();
      const rows = await sql<{ k: string; n: string }[]>`
        SELECT content_key AS k, count(*) AS n FROM transaction
        WHERE content_key = ANY(${contentKeys as string[]}) GROUP BY content_key`;
      return new Map(rows.map((r) => [r.k, Number(r.n)]));
    },
    async datesWithRows(accountKey, dates) {
      if (dates.length === 0) return new Set();
      const rows = await sql<{ d: string }[]>`
        SELECT DISTINCT t.original_date::text AS d
        FROM transaction t JOIN account a ON a.id = t.account_id
        WHERE a.key = ${accountKey} AND t.original_date = ANY(${dates as string[]}::date[])`;
      return new Set(rows.map((r) => r.d));
    },
    async latestDate(accountKey) {
      const rows = await sql<{ d: string | null }[]>`
        SELECT max(t.original_date)::text AS d
        FROM transaction t JOIN account a ON a.id = t.account_id
        WHERE a.key = ${accountKey}`;
      return rows[0]?.d ?? null;
    },
    async approvedMonths(accountKey) {
      const rows = await sql<{ m: string }[]>`
        SELECT DISTINCT to_char(t.original_date, 'YYYY-MM') AS m
        FROM transaction t JOIN account a ON a.id = t.account_id
        WHERE a.key = ${accountKey} AND t.approval_state = 'approved'`;
      return new Set(rows.map((r) => r.m));
    },
  };
}
