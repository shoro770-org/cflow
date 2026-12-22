import {
  SEED_ACCOUNT_KEYS,
  SEED_INCOME_CATEGORY,
  SEED_TAXONOMY,
  generateSeedRows,
  type SeedRow,
} from "@cflow/domain";
import type { Sql } from "../client.js";

// Shared synthetic seed (NFR-PRIV-01, CONVENTIONS "Sensitive data rule"): invented data only, never a real
// export. The rows come from the pure LV1+ generator of @cflow/domain (docs/qa/fixtures/README.md section 8);
// this loader is the privileged test-setup load that bypasses import (docs/qa/test-data.md). It runs no
// classification and needs no import feature. It loads into the data set that is open on the given connection (ADR 0023).
export const SYNTHETIC_SEED_VERSION = 1;
export const DEFAULT_SEED_ROWS = 5000;

const CHUNK = 500;

export interface SeedSummary {
  readonly rows: number;
  readonly batchId: string;
}

export async function loadSyntheticSeed(
  sql: Sql,
  rowCount: number = DEFAULT_SEED_ROWS,
): Promise<SeedSummary> {
  const rows = generateSeedRows(rowCount);
  return sql.begin(async (tx) => {
    const categoryIds = new Map<string, string>();
    for (const entry of SEED_TAXONOMY) {
      const [parent] = await tx<{ id: string }[]>`
        INSERT INTO category (name, kind) VALUES (${entry.parent}, ${entry.kind}) RETURNING id`;
      for (const sub of entry.subs) {
        const [created] = await tx<{ id: string }[]>`
          INSERT INTO category (name, kind, parent_id)
          VALUES (${sub}, ${entry.kind}, ${parent?.id ?? ""}) RETURNING id`;
        categoryIds.set(sub, created?.id ?? "");
      }
    }
    const reserved = await tx<{ id: string; name: string }[]>`
      SELECT id, name FROM category WHERE owner_id = cflow_owner() AND reserved_key IS NOT NULL`;
    for (const row of reserved) categoryIds.set(row.name, row.id);

    const accountIds = new Map<string, string>();
    for (const key of SEED_ACCOUNT_KEYS) {
      const [account] = await tx<{ id: string }[]>`
        INSERT INTO account (key, provider_code, display_name)
        VALUES (${key}, 'cal', ${`Seed ${key}`}) RETURNING id`;
      accountIds.set(key, account?.id ?? "");
    }

    const [batch] = await tx<{ id: string }[]>`
      INSERT INTO import_batch (kind, rows_added) VALUES ('migration', ${rows.length}) RETURNING id`;
    const batchId = batch?.id ?? "";

    for (let start = 0; start < rows.length; start += CHUNK) {
      const values = rows
        .slice(start, start + CHUNK)
        .map((row) => toRecord(row, batchId, accountIds, categoryIds));
      await tx`INSERT INTO transaction ${tx(values)}`;
    }
    return { rows: rows.length, batchId };
  });
}

function toRecord(
  row: SeedRow,
  batchId: string,
  accountIds: ReadonlyMap<string, string>,
  categoryIds: ReadonlyMap<string, string>,
) {
  const income = row.category === SEED_INCOME_CATEGORY;
  const classified = row.group !== "unclassified";
  return {
    id: `seed-${row.index}`,
    content_key: `seed-${row.index}`,
    import_batch_id: batchId,
    account_id: accountIds.get(row.card) ?? "",
    original_date: row.date,
    direction: row.direction,
    amount_minor: row.amountMinor.toString(),
    type: income ? "income" : "expense",
    is_refund: row.group === "refund",
    description: row.merchant,
    description_norm: row.merchant.toLowerCase(),
    category_id: categoryIds.get(row.category) ?? "",
    classification_source: "default",
    approval_state: classified ? "approved" : "unapproved",
    approved_at: classified ? new Date(Date.UTC(2026, 0, 1)) : null,
  };
}
