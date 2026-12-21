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
  /** The provider references stored on rows holding each of these content keys (non-empty references only). */
  storedReferences(contentKeys: readonly string[]): Promise<Map<string, string[]>>;
  /** The rows of the account that hold each of these provider references: their ID and content key. */
  referenceHolders(
    accountKey: string,
    references: readonly string[],
  ): Promise<Map<string, { id: string; contentKey: string }[]>>;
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
    async storedReferences(contentKeys) {
      const out = new Map<string, string[]>();
      if (contentKeys.length === 0) return out;
      const rows = await sql<{ k: string; r: string }[]>`
        SELECT content_key AS k, provider_ref AS r FROM transaction
        WHERE content_key = ANY(${contentKeys as string[]}) AND provider_ref IS NOT NULL AND provider_ref <> ''`;
      for (const row of rows) out.set(row.k, [...(out.get(row.k) ?? []), row.r]);
      return out;
    },
    async referenceHolders(accountKey, references) {
      const out = new Map<string, { id: string; contentKey: string }[]>();
      if (references.length === 0) return out;
      const rows = await sql<{ r: string; id: string; k: string }[]>`
        SELECT t.provider_ref AS r, t.id, t.content_key AS k
        FROM transaction t JOIN account a ON a.id = t.account_id
        WHERE a.key = ${accountKey} AND t.provider_ref = ANY(${references as string[]})`;
      for (const row of rows) {
        out.set(row.r, [...(out.get(row.r) ?? []), { id: row.id, contentKey: row.k }]);
      }
      return out;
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
