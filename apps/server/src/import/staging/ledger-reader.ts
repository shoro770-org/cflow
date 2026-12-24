import type { Sql } from "../../db/client.js";

/**
 * The read-only questions the preview asks the ledger. A preview writes nothing (FR-IMP-05): this
 * interface has no write method, and the SQL implementation only selects.
 */
export interface LedgerReader {
  /** The provider code of an account key, or null when there is no such account in use. */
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
  /** The rows of this provider's other accounts on these dates with these amounts: date, direction, amount, description. */
  rowsOfOtherAccounts(
    provider: string,
    accountKey: string,
    dates: readonly string[],
    amountsMinor: readonly string[],
  ): Promise<
    { date: string; direction: "debit" | "credit"; amountMinor: string; description: string }[]
  >;
  /** The latest original date held for the account, or null for an account with no rows. */
  latestDate(accountKey: string): Promise<string | null>;
  /** Months (YYYY-MM) of the account that hold at least one approved transaction. */
  approvedMonths(accountKey: string): Promise<Set<string>>;
  /**
   * The `legacy` rows of the account with one of these amounts on one of these dates (ADR 0021 section 1), in
   * migration order (batch commit time, then ID). Rows of undone batches do not exist (invariant 8).
   */
  legacyCandidates(
    accountKey: string,
    amountsMinor: readonly string[],
    dates: readonly string[],
  ): Promise<LegacyRowView[]>;
  /** The IDs of the `legacy` rows of the account dated within [from, to] (the "left unmatched" counter). */
  legacyIdsInRange(accountKey: string, from: string, to: string): Promise<string[]>;
}

/** A migrated row that no provider row has matched or adopted yet (identity_status `legacy`), as the adoption step reads it. */
export interface LegacyRowView {
  readonly id: string;
  readonly originalDate: string;
  readonly direction: "debit" | "credit";
  readonly amountMinor: bigint;
  readonly description: string;
  readonly categoryName: string;
  readonly maaserFlag: boolean;
  readonly notes: string | null;
  readonly approved: boolean;
}

export function sqlLedgerReader(sql: Sql): LedgerReader {
  return {
    async accountProvider(accountKey) {
      const rows = await sql<{ p: string }[]>`
        SELECT provider_code AS p FROM account WHERE key = ${accountKey} AND active`;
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
    async rowsOfOtherAccounts(provider, accountKey, dates, amountsMinor) {
      if (dates.length === 0 || amountsMinor.length === 0) return [];
      return sql<
        { date: string; direction: "debit" | "credit"; amountMinor: string; description: string }[]
      >`
        SELECT DISTINCT t.original_date::text AS date, t.direction, t.amount_minor::text AS "amountMinor",
          t.description_norm AS description
        FROM transaction t JOIN account a ON a.id = t.account_id
        WHERE a.provider_code = ${provider} AND a.key <> ${accountKey}
          AND t.original_date = ANY(${dates as string[]}::date[])
          AND t.amount_minor = ANY(${amountsMinor as string[]}::bigint[])`;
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
    async legacyCandidates(accountKey, amountsMinor, dates) {
      if (amountsMinor.length === 0 || dates.length === 0) return [];
      const rows = await sql<
        {
          id: string;
          d: string;
          direction: "debit" | "credit";
          amount: string;
          description: string;
          category: string;
          flag: boolean;
          notes: string | null;
          approved: boolean;
        }[]
      >`
        SELECT t.id, t.original_date::text AS d, t.direction, t.amount_minor::text AS amount, t.description,
          c.name AS category, t.maaser_flag AS flag, t.notes, t.approval_state = 'approved' AS approved
        FROM transaction t
        JOIN account a ON a.id = t.account_id
        JOIN category c ON c.id = t.category_id
        JOIN import_batch b ON b.id = t.import_batch_id
        WHERE a.key = ${accountKey} AND t.identity_status = 'legacy'
          AND t.amount_minor = ANY(${amountsMinor as string[]}::bigint[])
          AND t.original_date = ANY(${dates as string[]}::date[])
        ORDER BY b.committed_at, t.created_at, t.id`;
      return rows.map((r) => ({
        id: r.id,
        originalDate: r.d,
        direction: r.direction,
        amountMinor: BigInt(r.amount),
        description: r.description,
        categoryName: r.category,
        maaserFlag: r.flag,
        notes: r.notes,
        approved: r.approved,
      }));
    },
    async legacyIdsInRange(accountKey, from, to) {
      const rows = await sql<{ id: string }[]>`
        SELECT t.id FROM transaction t JOIN account a ON a.id = t.account_id
        WHERE a.key = ${accountKey} AND t.identity_status = 'legacy'
          AND t.original_date BETWEEN ${from}::date AND ${to}::date
        ORDER BY t.id`;
      return rows.map((r) => r.id);
    },
  };
}
