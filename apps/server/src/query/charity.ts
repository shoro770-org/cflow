import type { CharityMonth, CharityYear, Minor } from "@cflow/domain";
import { toMicro, toMinor } from "@cflow/domain";
import type { CharityDrill, CharityDrillFigure } from "@cflow/contracts";
import type { Sql } from "../db/client.js";

// Monthly and yearly charity aggregates in SQL (M4-02, FR-CHR-01..05, FR-CHR-10, ADR 0015 section 2).
// Exact integers only: agorot in, `Micro` (1/10,000 agora) out, no division and no rounding anywhere. The
// result has the shape of the domain functions `charityMonths` and `charityYears` and a test proves them equal.
// Charity ignores every dashboard filter and always covers the whole ledger (FR-DASH-07). Dates: the original
// date decides the period (D-041). A row is a donation when its rolled-up category is the reserved charity
// sub category or one of its siblings under the reserved charity parent (the parent is never stored on a row).

export interface CharitySqlOptions {
  /** Extra percentage in hundredths of a percent (10 percent is 1000). */
  readonly extraHundredths: bigint;
  /** Opening charity balance in agorot, added once before the first tracked month; default 0. */
  readonly openingBalance?: Minor;
  /** Last month to report, `YYYY-MM`; default is the month of the latest row. */
  readonly throughMonth?: string;
}

/** The setting values the aggregates need (data-model section 2, table setting). */
export async function readCharitySettings(
  sql: Sql,
): Promise<{ extraHundredths: bigint; openingBalance: Minor }> {
  const rows = await sql<{ key: string; value: unknown }[]>`
    SELECT key, value FROM setting
    WHERE key IN ('extra_percentage_hundredths', 'opening_charity_balance_minor')`;
  const value = (key: string): bigint => {
    const found = rows.find((row) => row.key === key)?.value;
    if (found === undefined) throw new Error(`setting ${key} missing`);
    return BigInt(found as string | number);
  };
  return {
    extraHundredths: value("extra_percentage_hundredths"),
    openingBalance: toMinor(value("opening_charity_balance_minor")),
  };
}

/** One row per calendar month from the first tracked month (earliest row of any kind, D-073) to the last. */
function monthsCte(sql: Sql, options: CharitySqlOptions) {
  const opening = (options.openingBalance ?? toMinor(0n)).toString();
  const extra = options.extraHundredths.toString();
  const through = options.throughMonth ?? null;
  return sql`
    WITH charity_parent AS (SELECT parent_id AS id FROM category WHERE reserved_key = 'charity'),
    tx AS (
      SELECT to_char(t.original_date, 'YYYY-MM') AS month, t.amount_minor, t.type, t.is_refund,
        t.maaser_flag AS flag, r.kind,
        (COALESCE(r.reserved_key = 'charity', false)
          OR r.parent_id IN (SELECT id FROM charity_parent)) AS is_charity
      FROM transaction t
      JOIN category_resolved cr ON cr.category_id = t.category_id
      JOIN category r ON r.id = cr.active_category_id
    ),
    per_month AS (
      SELECT month,
        COALESCE(sum(CASE
          WHEN NOT flag OR is_charity OR kind = 'transfer' THEN 0
          WHEN type = 'income' OR is_refund THEN amount_minor
          ELSE -amount_minor END), 0) AS base,
        COALESCE(sum(CASE
          WHEN NOT is_charity OR type <> 'expense' THEN 0
          WHEN is_refund THEN -amount_minor
          ELSE amount_minor END), 0) AS donated
      FROM tx GROUP BY month
    ),
    span AS (
      SELECT (min(month) || '-01')::date AS first_month,
        (COALESCE(${through}::text, max(month)) || '-01')::date AS last_month
      FROM per_month
    ),
    months AS (
      SELECT to_char(g, 'YYYY-MM') AS month,
        COALESCE(p.base, 0)::numeric AS base,
        COALESCE(p.base, 0)::numeric * 1000 AS maaser,
        COALESCE(p.base, 0)::numeric * ${extra}::numeric AS extra,
        COALESCE(p.donated, 0)::numeric * 10000 AS donated
      FROM span, generate_series(span.first_month, span.last_month, interval '1 month') AS g
      LEFT JOIN per_month p ON p.month = to_char(g, 'YYYY-MM')
    ),
    running AS (
      SELECT month, base, maaser, extra, maaser + extra AS required, donated,
        ${opening}::numeric * 10000
          + COALESCE(sum(maaser + extra - donated) OVER (
              ORDER BY month ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0) AS carried_in
      FROM months
    )`;
}

interface MonthRow {
  month: string;
  base: string;
  maaser: string;
  extra: string;
  required: string;
  donated: string;
  remaining: string;
  carried_in: string;
  closing: string;
}

/** Monthly figures with the running balance; equals the domain function `charityMonths`. */
export async function queryCharityMonths(
  sql: Sql,
  options: CharitySqlOptions,
): Promise<CharityMonth[]> {
  const rows = await sql<MonthRow[]>`
    ${monthsCte(sql, options)}
    SELECT month, base::text, maaser::text, extra::text, required::text, donated::text,
      (required - donated)::text AS remaining, carried_in::text,
      (carried_in + required - donated)::text AS closing
    FROM running ORDER BY month`;
  return rows.map((row) => ({
    month: row.month,
    base: toMinor(BigInt(row.base)),
    maaser: toMicro(BigInt(row.maaser)),
    extra: toMicro(BigInt(row.extra)),
    required: toMicro(BigInt(row.required)),
    donated: toMicro(BigInt(row.donated)),
    remaining: toMicro(BigInt(row.remaining)),
    carriedIn: toMicro(BigInt(row.carried_in)),
    closing: toMicro(BigInt(row.closing)),
  }));
}

interface YearRow extends Omit<MonthRow, "month"> {
  year: string;
}

/** Calendar-year figures summed in SQL from the same months; equals the domain function `charityYears`. */
export async function queryCharityYears(
  sql: Sql,
  options: CharitySqlOptions,
): Promise<CharityYear[]> {
  const rows = await sql<YearRow[]>`
    ${monthsCte(sql, options)}
    SELECT left(month, 4) AS year, sum(base)::text AS base, sum(maaser)::text AS maaser,
      sum(extra)::text AS extra, sum(required)::text AS required, sum(donated)::text AS donated,
      (sum(required) - sum(donated))::text AS remaining,
      (array_agg(carried_in ORDER BY month))[1]::text AS carried_in,
      (array_agg(carried_in + required - donated ORDER BY month DESC))[1]::text AS closing
    FROM running GROUP BY left(month, 4) ORDER BY year`;
  return rows.map((row) => ({
    year: row.year,
    base: toMinor(BigInt(row.base)),
    maaser: toMicro(BigInt(row.maaser)),
    extra: toMicro(BigInt(row.extra)),
    required: toMicro(BigInt(row.required)),
    donated: toMicro(BigInt(row.donated)),
    remaining: toMicro(BigInt(row.remaining)),
    carriedIn: toMicro(BigInt(row.carried_in)),
    closing: toMicro(BigInt(row.closing)),
  }));
}

/** First day of the period and of the day after it, as `YYYY-MM-DD`; null for a malformed period. */
export function periodBounds(period: string): { from: string; to: string } | null {
  const match = /^(\d{4})(?:-(0[1-9]|1[0-2]))?$/.exec(period);
  if (match === null) return null;
  const year = Number(match[1]);
  const pad = (n: number) => String(n).padStart(4, "0");
  if (match[2] === undefined) return { from: `${pad(year)}-01-01`, to: `${pad(year + 1)}-01-01` };
  const month = Number(match[2]);
  const next =
    month === 12
      ? `${pad(year + 1)}-01-01`
      : `${pad(year)}-${String(month + 1).padStart(2, "0")}-01`;
  return { from: `${pad(year)}-${match[2]}-01`, to: next };
}

interface DrillRowRecord {
  id: string;
  date: string;
  description: string;
  amount_minor: string;
  is_refund: boolean;
  category: string;
  contribution: string;
}

/**
 * The rows behind one figure of a period (FR-CHR-09), by original date. The contributions follow the same
 * rules as the aggregates, so their sum is the displayed figure: flagged income, flagged expenses net of
 * refunds, or donated (a refund in the charity category reduces it).
 */
export async function queryCharityDrill(
  sql: Sql,
  period: string,
  figure: CharityDrillFigure,
): Promise<CharityDrill> {
  const bounds = periodBounds(period);
  if (bounds === null) throw new Error("invalid charity period");
  const rows = await sql<DrillRowRecord[]>`
    WITH charity_parent AS (SELECT parent_id AS id FROM category WHERE reserved_key = 'charity'),
    tx AS (
      SELECT t.id, t.original_date, t.description, t.amount_minor, t.type, t.is_refund,
        t.maaser_flag AS flag, r.kind, r.name AS category,
        (COALESCE(r.reserved_key = 'charity', false)
          OR r.parent_id IN (SELECT id FROM charity_parent)) AS is_charity
      FROM transaction t
      JOIN category_resolved cr ON cr.category_id = t.category_id
      JOIN category r ON r.id = cr.active_category_id
      WHERE t.original_date >= ${bounds.from}::date AND t.original_date < ${bounds.to}::date
    )
    SELECT id, to_char(original_date, 'YYYY-MM-DD') AS date, description, amount_minor::text,
      is_refund, category,
      (CASE WHEN is_refund AND type = 'expense' THEN -amount_minor ELSE amount_minor END)::text AS contribution
    FROM tx
    WHERE CASE ${figure}::text
      WHEN 'flagged_income' THEN flag AND NOT is_charity AND kind <> 'transfer' AND type = 'income'
      WHEN 'flagged_expenses' THEN flag AND NOT is_charity AND kind <> 'transfer' AND type = 'expense'
      ELSE is_charity AND type = 'expense' END
    ORDER BY original_date, id`;
  const total = rows.reduce((sum, row) => sum + BigInt(row.contribution), 0n);
  return {
    period,
    figure,
    rows: rows.map((row) => ({
      id: row.id,
      date: row.date,
      description: row.description,
      amountMinor: row.amount_minor,
      isRefund: row.is_refund,
      category: row.category,
      contributionMinor: row.contribution,
    })),
    totalMinor: total.toString(),
  };
}
