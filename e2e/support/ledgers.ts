// Ledgers of the import journeys (TC-E2E-002 to TC-E2E-005), built from the synthetic fixtures with the server's
// own commands: the rule set, a real import commit, and the manual work of scenario U1 (written with SQL, as
// the server tests do, because the classification and approval screens arrive with M3). Invented data only.
import { readFileSync } from "node:fs";
import { allowEverything, type CommandDeps } from "../../apps/server/src/command/index.js";
import type { Sql } from "../../apps/server/src/db/client.js";
import { commitImport, parseCore } from "../../apps/server/src/import/index.js";
import { createRule } from "../../apps/server/src/rules/index.js";

const fixture = (name: string): string =>
  readFileSync(new URL(`../../docs/qa/fixtures/${name}`, import.meta.url), "utf8");

/** The Cal-style layout of the import fixtures (docs/qa/fixtures/README.md section 6), as in the server tests. */
export const CAL_TEMPLATE = {
  provider: "cal-style",
  kind: "card",
  header: { marker: "TxnDate" },
  dateFormat: "DD/MM/YYYY",
  columns: {
    date: "TxnDate",
    description: "Merchant",
    amount: "ChargeAmount",
    account: "CardLabel",
  },
};

const deps = (sql: Sql): CommandDeps => ({ sql, policy: allowEverything, now: () => new Date() });

async function ownerId(sql: Sql): Promise<string> {
  const [user] = await sql<{ id: string }[]>`
    SELECT id FROM app_user WHERE email = 'owner@example.test'`;
  return user?.id ?? "";
}

/** A Cal account for the journey to import into. */
export async function addCalAccount(sql: Sql, key: string): Promise<void> {
  await sql`INSERT INTO account (key, provider_code, display_name) VALUES (${key}, 'cal', ${key})`;
}

/** The leaf category parent/name of the given kind, created when missing (the fixture names). */
async function category(sql: Sql, parent: string, name: string, kind: string): Promise<string> {
  const [p] = await sql<{ id: string }[]>`
    SELECT id FROM category WHERE owner_id = cflow_owner() AND parent_id IS NULL AND name = ${parent} AND kind = ${kind}`;
  const parentId =
    p?.id ??
    (
      await sql<{ id: string }[]>`
      INSERT INTO category (name, kind) VALUES (${parent}, ${kind}) RETURNING id`
    )[0]?.id ??
    "";
  const [s] = await sql<{ id: string }[]>`
    SELECT id FROM category WHERE parent_id = ${parentId} AND name = ${name}`;
  return (
    s?.id ??
    (
      await sql<{ id: string }[]>`
      INSERT INTO category (name, kind, parent_id) VALUES (${name}, ${kind}, ${parentId}) RETURNING id`
    )[0]?.id ??
    ""
  );
}

/** The reference rule set ds-rules.csv in position order; the seeded positions 1 and 2 already exist. */
export async function loadRules(sql: Sql): Promise<void> {
  const actor = { userId: await ownerId(sql) };
  const lines = fixture("ds-rules.csv").trim().split("\n").slice(1);
  for (const line of lines) {
    const [list = "", position = "", keyword = "", parent = "", name = "", flag = "", , whole] =
      line.replace(/\r$/, "").split(",");
    if (list === "expense" && (position === "1" || position === "2")) continue;
    const kind =
      parent === "Transfers" ? "transfer" : parent === "Unclassified" ? "unclassified" : list;
    await createRule(deps(sql), actor, {
      list: list as "income" | "expense",
      keyword,
      targetCategoryId: await category(
        sql,
        parent === "Transfers" ? "Internal transfer" : parent,
        name,
        kind,
      ),
      maaserFlag: flag === "1",
      wholeWord: whole === "1",
    });
  }
}

/** Imports a Cal-style fixture into the account through the server's own parse and commit. */
export async function importFixture(
  sql: Sql,
  accountKey: string,
  file: string,
  fileName: string,
): Promise<string> {
  const parsed = await parseCore({
    bytes: new TextEncoder().encode(fixture(file)),
    extension: "csv",
    template: CAL_TEMPLATE,
  });
  const result = await commitImport(
    deps(sql),
    { userId: await ownerId(sql) },
    { provider: "cal", accountKey, parsed },
    { fileName, templateSnapshot: CAL_TEMPLATE },
  );
  return result.batchId;
}

/**
 * Scenario U1 of docs/qa/test-cases/import-history-undo.md: imp-cal-a as B1, then the manual work on its rows
 * (3 modified, 2 approved, 1 with an effective date), then imp-ovl-1 as B2 on the same account.
 */
export async function scenarioU1(sql: Sql, accountKey: string): Promise<void> {
  await addCalAccount(sql, accountKey);
  await importFixture(sql, accountKey, "imp-cal-a.csv", "cal-march.csv");
  const owner = await ownerId(sql);
  const groceries = await category(sql, "Food", "Groceries", "expense");
  const row = async (description: string, amountMinor: number): Promise<string> =>
    (
      await sql<{ id: string }[]>`
        SELECT t.id FROM transaction t JOIN account a ON a.id = t.account_id
        WHERE a.key = ${accountKey} AND t.description = ${description} AND t.amount_minor = ${amountMinor}`
    )[0]?.id ?? "";
  await sql`UPDATE transaction SET category_id = ${groceries}, classification_source = 'manual'
    WHERE id = ${await row("Mystery Kiosk Kappa", 7700)}`;
  await sql`UPDATE transaction SET notes = 'keep' WHERE id = ${await row("Zeta Tools", 12000)}`;
  await sql`UPDATE transaction SET maaser_flag = true, classification_source = 'manual'
    WHERE id = ${await row("Gamma Pharmacy", 8500)}`;
  for (const [description, amount] of [
    ["Alpha Market", 42050],
    ["Beta Fuel", 25000],
  ] as const) {
    await sql`UPDATE transaction SET category_id = ${groceries}, approval_state = 'approved',
      approved_at = now(), approved_by = ${owner} WHERE id = ${await row(description, amount)}`;
  }
  await sql`UPDATE transaction SET effective_date = '2026-04-01', effective_date_source = 'user'
    WHERE id = ${await row("Eta Restaurant", 18000)}`;
  await importFixture(sql, accountKey, "imp-ovl-1.csv", "ovl-1.csv");
}
