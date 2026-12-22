import { readFileSync } from "node:fs";
import type { Sql } from "../../src/db/client.js";

// DS-CORE (docs/qa/fixtures/ds-core-ledger.csv): 33 invented rows, the oracle of the dashboard and registry cases.
const fixtureUrl = (file: string): URL =>
  new URL(`../../../../docs/qa/fixtures/${file}`, import.meta.url);

export interface CoreRow {
  key: string;
  date: string;
  provider: string;
  account: string;
  description: string;
  type: string;
  refund: boolean;
  amountMinor: bigint;
  parent: string;
  sub: string;
  flag: boolean;
  source: string;
  approved: boolean;
  effective: string;
  effectiveReason: string;
  notes: string;
}

/** "420.50" -> 42050n; the fixture amounts always have two decimals. */
export function minorOf(text: string): bigint {
  const [whole = "0", fraction = ""] = text.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

/** Reads a ledger fixture of the same column layout (default DS-CORE; DS-BOUND uses it too). */
export function readCore(file: string | readonly string[] = "ds-core-ledger.csv"): CoreRow[] {
  const lines = [file].flat().flatMap((name) => {
    const [, ...rows] = readFileSync(fixtureUrl(name), "utf8").trim().split("\n");
    return rows;
  });
  return lines.map((line) => {
    const [
      key,
      date,
      provider,
      account,
      description,
      type,
      refund,
      amount,
      parent,
      sub,
      flag,
      source,
      approved,
      effective,
      effectiveReason,
      notes,
    ] = line.split(",");
    return {
      key: key ?? "",
      date: date ?? "",
      provider: provider ?? "",
      account: account ?? "",
      description: description ?? "",
      type: type ?? "",
      refund: refund === "1",
      amountMinor: minorOf(amount ?? "0"),
      parent: parent ?? "",
      sub: sub ?? "",
      flag: flag === "1",
      source: source ?? "",
      approved: approved === "1",
      effective: effective ?? "",
      effectiveReason: effectiveReason ?? "",
      notes: notes ?? "",
    };
  });
}

const PROVIDER_CODE: Record<string, string> = {
  Discount: "discount",
  Cal: "cal",
  Poalei: "poalim_agudat",
};

/**
 * Loads DS-CORE into a migrated database; returns the transaction id of each fixture key (C01 ...). `keep` leaves
 * rows out (TC-E2E-002 seeds DS-CORE without the rows it then imports).
 */
export async function loadCore(
  sql: Sql,
  file: string | readonly string[] = "ds-core-ledger.csv",
  keep: (row: CoreRow) => boolean = () => true,
): Promise<Map<string, string>> {
  const [batch] = await sql<{ id: string }[]>`
    INSERT INTO import_batch (kind, file_name) VALUES ('migration', ${[file].flat().join("+")}) RETURNING id`;
  const accounts = new Map<string, string>();
  const categories = new Map<string, string>();
  const ids = new Map<string, string>();

  async function category(name: string, kind: string, parentId: string | null): Promise<string> {
    const cacheKey = `${kind}|${parentId ?? ""}|${name}`;
    const known = categories.get(cacheKey);
    if (known !== undefined) return known;
    const [found] = await sql<{ id: string }[]>`
      SELECT id FROM category WHERE owner_id = cflow_owner() AND kind = ${kind} AND name = ${name}
        AND parent_id IS NOT DISTINCT FROM ${parentId}::uuid AND status = 'active'`;
    const id =
      found?.id ??
      (
        await sql<{ id: string }[]>`
          INSERT INTO category (name, kind, parent_id) VALUES (${name}, ${kind}, ${parentId}) RETURNING id`
      )[0]?.id ??
      "";
    categories.set(cacheKey, id);
    return id;
  }

  for (const row of readCore(file).filter(keep)) {
    let accountId = accounts.get(row.account);
    if (accountId === undefined) {
      const [account] = await sql<{ id: string }[]>`
        INSERT INTO account (key, provider_code, display_name)
        VALUES (${row.account}, ${PROVIDER_CODE[row.provider] ?? ""}, ${row.account}) RETURNING id`;
      accountId = account?.id ?? "";
      accounts.set(row.account, accountId);
    }
    let kind = row.type;
    if (row.parent === "Transfers") kind = "transfer";
    if (row.parent === "Unclassified") kind = "unclassified";
    // The fixture calls the reserved parent "Transfers"; the seeded reserved parent is "Internal transfer".
    const parentId = await category(
      row.parent === "Transfers" ? "Internal transfer" : row.parent,
      kind,
      null,
    );
    const categoryId = await category(row.sub, kind, parentId);
    const direction = row.type === "income" || row.refund ? "credit" : "debit";
    const id = `${row.account}:${row.key}`;
    await sql`
      INSERT INTO transaction (id, content_key, import_batch_id, account_id, original_date, effective_date,
        effective_date_source, effective_date_reason, direction, amount_minor, type, is_refund, description,
        description_norm, category_id, maaser_flag, classification_source, notes)
      VALUES (${id}, ${row.key}, ${batch?.id ?? ""}, ${accountId}, ${row.date},
        ${row.effective === "" ? null : row.effective}, ${row.effective === "" ? null : "user"},
        ${row.effectiveReason === "" ? null : row.effectiveReason}, ${direction}, ${row.amountMinor.toString()},
        ${row.type}, ${row.refund}, ${row.description}, ${row.description.toLowerCase()}, ${categoryId},
        ${row.flag}, ${row.source}, ${row.notes === "" ? null : row.notes})`;
    ids.set(row.key, id);
  }
  return ids;
}
