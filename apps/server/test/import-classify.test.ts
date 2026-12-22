import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { normalizeDescription } from "@cflow/domain/identity";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { CommitResult } from "../src/import/index.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// Classification on import (M3-03, FR-IMP-07, FR-IMP-14, FR-RUL-05): only new rows are classified by the stored
// rules inside the commit; an unmatched row is stored Unclassified, flag 0, source "default". Synthetic fixtures
// and invented category names only; the templates are test-local.

const OWNER = { sub: "sub-owner-303", email: "owner@example.test" };

const fixture = (name: string): string =>
  readFileSync(
    fileURLToPath(new URL(`../../../docs/qa/fixtures/${name}.csv`, import.meta.url)),
    "utf8",
  );

const templates: Record<string, unknown> = {
  cal: {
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
  },
  discount: {
    provider: "bank-style",
    kind: "bank",
    header: { marker: "Date" },
    dateFormat: "DD/MM/YYYY",
    columns: {
      date: "Date",
      description: "Description",
      reference: "Ref",
      debit: "Debit",
      credit: "Credit",
    },
  },
};

let db: ThrowawayDb;
let mock: MockOidc;
let t: TestApp;
let owner: { cookie: string; csrf: string };
let accountSeq = 0;
const cat: Record<string, string> = {};
const rule: Record<string, string> = {};

async function category(name: string, kind: string, parent: string | null): Promise<string> {
  const [row] = await db.sql<{ id: string }[]>`
    INSERT INTO category (name, kind, parent_id) VALUES (${name}, ${kind}, ${parent}) RETURNING id`;
  return row?.id ?? "";
}

async function addRule(
  list: "income" | "expense",
  position: number,
  keyword: string,
  target: string,
  maaserFlag = false,
): Promise<string> {
  const [row] = await db.sql<{ id: string }[]>`
    INSERT INTO rule (list, position, keyword, keyword_norm, target_category_id, maaser_flag)
    VALUES (${list}, ${position}, ${keyword}, ${normalizeDescription(keyword)}, ${target}, ${maaserFlag})
    RETURNING id`;
  return row?.id ?? "";
}

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
  const food = await category("Food", "expense", null);
  const home = await category("Home", "expense", null);
  const health = await category("Health", "expense", null);
  const work = await category("Work", "income", null);
  cat["groceries"] = await category("Groceries", "expense", food);
  cat["maintenance"] = await category("Maintenance", "expense", home);
  cat["pharmacy"] = await category("Pharmacy", "expense", health);
  cat["salary"] = await category("Salary", "income", work);
  // The seeded payment-app rules hold expense positions 1 and 2.
  rule["market"] = await addRule("expense", 3, "market", cat["groceries"]);
  rule["pharm"] = await addRule("expense", 4, "pharm", cat["pharmacy"]);
  rule["payroll"] = await addRule("income", 1, "payroll", cat["salary"], true);
  t = await makeApp(db.app, mock, {}, undefined, { importTemplates: (p) => templates[p] });
  const result = await signIn(t, mock, OWNER, "10.0.0.1");
  const cookie = `__Host-session=${result.sessionToken ?? ""}`;
  const info = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
  owner = { cookie, csrf: (info.json() as { csrfToken: string }).csrfToken };
});
afterAll(async () => {
  await t?.app.close();
  await mock?.close();
  await db?.drop();
});

async function newAccount(provider: string): Promise<string> {
  accountSeq += 1;
  const key = `acct-${accountSeq}`;
  await db.sql`INSERT INTO account (key, provider_code, display_name) VALUES (${key}, ${provider}, ${key})`;
  return key;
}

const send = (url: string, body: string | object, json: boolean) =>
  t.app.inject({
    method: "POST",
    url,
    headers: {
      cookie: owner.cookie,
      "x-csrf-token": owner.csrf,
      "content-type": json ? "application/json" : "application/octet-stream",
    },
    payload: typeof body === "string" ? body : JSON.stringify(body),
  });

/** Preview, then commit; returns the commit result and the raw preview body. */
async function importCsv(provider: string, account: string, csv: string) {
  const staged = await send(
    `/api/import/preview?provider=${provider}&account=${account}&ext=csv`,
    csv,
    false,
  );
  expect(staged.statusCode).toBe(200);
  const res = await send(
    "/api/import/commit",
    { token: staged.json<{ token: string }>().token },
    true,
  );
  expect(res.statusCode).toBe(200);
  return { result: res.json<CommitResult>(), previewBody: staged.body, commitBody: res.body };
}

interface Stored {
  id: string;
  original_date: Date;
  description: string;
  direction: string;
  type: string;
  is_refund: boolean;
  category_id: string;
  reserved_key: string | null;
  maaser_flag: boolean;
  classification_source: string;
  classified_rule_id: string | null;
  provider_ref: string | null;
}

const rowsOf = (account: string) =>
  db.sql<Stored[]>`
    SELECT t.id, t.original_date, t.description, t.direction, t.type, t.is_refund, t.category_id,
      c.reserved_key, t.maaser_flag, t.classification_source, t.classified_rule_id, t.provider_ref
    FROM transaction t JOIN account a ON a.id = t.account_id JOIN category c ON c.id = t.category_id
    WHERE a.key = ${account} ORDER BY t.original_date, t.description`;

const day = (d: Date) => d.toISOString().slice(0, 10);

describe("classification on import", { timeout: 120_000 }, () => {
  it("TC-IMP-025 classification runs only on new rows and never guesses", async () => {
    const account = await newAccount("cal");
    const one = await importCsv("cal", account, fixture("imp-ovl-1"));
    expect(one.result.added).toBe(10);
    // The rule now points elsewhere; the rows it classified before stay as they are.
    await db.sql`UPDATE rule SET target_category_id = ${cat["maintenance"] ?? ""} WHERE id = ${rule["market"] ?? ""}`;
    try {
      const two = await importCsv("cal", account, fixture("imp-ovl-2"));
      expect([two.result.added, two.result.duplicate]).toEqual([5, 5]);
      const rows = await rowsOf(account);
      const market = rows.filter((r) => r.description === "Alpha Market");
      expect(market.map((r) => [day(r.original_date), r.category_id])).toEqual([
        ["2026-03-01", cat["groceries"]],
        ["2026-03-05", cat["groceries"]],
        ["2026-03-08", cat["groceries"]],
        ["2026-03-11", cat["maintenance"]],
        ["2026-03-14", cat["maintenance"]],
      ]);
      for (const r of market) {
        expect(r).toMatchObject({
          classification_source: "rule",
          classified_rule_id: rule["market"],
        });
      }
      // Unmatched rows: Unclassified, flag 0, source "default", no rule; never a guessed category.
      const unmatched = rows.filter((r) => !/market|pharmacy/i.test(r.description));
      expect(unmatched.length).toBe(7);
      for (const r of unmatched) {
        expect(r).toMatchObject({
          reserved_key: "unclassified",
          maaser_flag: false,
          classification_source: "default",
          classified_rule_id: null,
        });
      }
      // The audit entry of an added row names the rule that classified it (null when none did).
      const [entry] = await db.sql<{ details: { ruleId: string | null } }[]>`
        SELECT details FROM audit_entry WHERE entity_type = 'transaction' AND entity_id = ${market[4]?.id ?? ""}`;
      expect(entry?.details.ruleId).toBe(rule["market"]);
      // No suggestion or similarity field exists in the ledger, the preview or the commit answer.
      const columns = await db.sql<{ column_name: string }[]>`
        SELECT column_name FROM information_schema.columns WHERE table_name = 'transaction'`;
      expect(columns.map((c) => c.column_name).join(",")).not.toMatch(/suggest|similar|guess/i);
      expect(two.previewBody + two.commitBody).not.toMatch(/suggest|similar|guess/i);
    } finally {
      await db.sql`UPDATE rule SET target_category_id = ${cat["groceries"] ?? ""} WHERE id = ${rule["market"] ?? ""}`;
    }
  });

  // Rows 1 to 5, 7 and C-1 of the decision table; row 8 (manual reclassification) and the charity row need
  // M3-04 and the charity read model and are proven there.
  it("TC-IMP-040 credit classification at import follows the rule and the category kind", async () => {
    const bank = await newAccount("discount");
    await importCsv("discount", bank, fixture("imp-credits-bank"));
    const card = await newAccount("cal");
    await importCsv("cal", card, fixture("imp-cal-a"));
    await importCsv(
      "cal",
      card,
      "TxnDate,Merchant,ChargeAmount,CardLabel\n" +
        "20/03/2026,Mystery Kiosk Kappa,-20.00,CARD-A\n" +
        "21/03/2026,Payroll Market Alpha,-10.00,CARD-A\n",
    );
    const shape = (r: Stored) => ({
      direction: r.direction,
      type: r.type,
      refund: r.is_refund,
      category: r.reserved_key ?? Object.keys(cat).find((k) => cat[k] === r.category_id),
      flag: r.maaser_flag,
      source: r.classification_source,
    });
    const byText = new Map(
      [...(await rowsOf(bank)), ...(await rowsOf(card))].map((r) => [
        r.provider_ref ?? `${r.description}|${r.direction}`,
        shape(r),
      ]),
    );
    // Bank rows are keyed by their reference (C-1 to C-6), card rows by description and direction.
    const vectors: [string, ReturnType<typeof shape>][] = [
      // 1: an income rule makes a credit income, with the rule's flag.
      [
        "C-6",
        {
          direction: "credit",
          type: "income",
          refund: false,
          category: "salary",
          flag: true,
          source: "rule",
        },
      ],
      // 2: no income rule, an expense rule: a refund in the expense category.
      [
        "C-5",
        {
          direction: "credit",
          type: "expense",
          refund: true,
          category: "pharmacy",
          flag: false,
          source: "rule",
        },
      ],
      // 2: the card credit of cal-a lands as a refund too, and its debits as plain expenses.
      [
        "Gamma Pharmacy|credit",
        {
          direction: "credit",
          type: "expense",
          refund: true,
          category: "pharmacy",
          flag: false,
          source: "rule",
        },
      ],
      [
        "Gamma Pharmacy|debit",
        {
          direction: "debit",
          type: "expense",
          refund: false,
          category: "pharmacy",
          flag: false,
          source: "rule",
        },
      ],
      // 2: a credit matching both lists: the income list is searched first.
      [
        "Payroll Market Alpha|credit",
        {
          direction: "credit",
          type: "income",
          refund: false,
          category: "salary",
          flag: true,
          source: "rule",
        },
      ],
      // 3: refund wording, no rule: unclassified, provisionally a refund.
      [
        "C-2",
        {
          direction: "credit",
          type: "expense",
          refund: true,
          category: "unclassified",
          flag: false,
          source: "default",
        },
      ],
      // 4: no refund wording, no rule: unclassified, provisionally income.
      [
        "C-3",
        {
          direction: "credit",
          type: "income",
          refund: false,
          category: "unclassified",
          flag: false,
          source: "default",
        },
      ],
      // 5: a card credit with no rule: unclassified, provisionally a refund.
      [
        "Mystery Kiosk Kappa|credit",
        {
          direction: "credit",
          type: "expense",
          refund: true,
          category: "unclassified",
          flag: false,
          source: "default",
        },
      ],
      // 7: refund wording and an income rule: income, no refund indicator.
      [
        "C-4",
        {
          direction: "credit",
          type: "income",
          refund: false,
          category: "salary",
          flag: true,
          source: "rule",
        },
      ],
      // C-1: a debit with refund wording is an expense, searched in the expense list only.
      [
        "C-1",
        {
          direction: "debit",
          type: "expense",
          refund: false,
          category: "unclassified",
          flag: false,
          source: "default",
        },
      ],
    ];
    for (const [key, expected] of vectors) {
      expect({ key, ...byText.get(key) }).toEqual({ key, ...expected });
    }
  });
});
