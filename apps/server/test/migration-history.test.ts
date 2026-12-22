import { toMinor } from "@cflow/domain";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { allowEverything, type CommandDeps } from "../src/command/index.js";
import { readLegacySheet } from "../src/migration/legacy-reader.js";
import { loadLegacyHistory, type AccountMapping } from "../src/migration/history-load.js";
import {
  DIRECTION_EXPENSE_WORD as EXPENSE,
  DIRECTION_INCOME_WORD as INCOME,
  FLAG_YES_WORD as YES,
  SHEET_INTERNAL_TRANSFER as TRANSFER,
  SHEET_UNCLASSIFIED as UNCLASSIFIED,
} from "../src/migration/vocabulary.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// M8-03 history migration (FR-MIG-01/04/05, FR-APR-07, ADR 0013). Invented rows in the structure of the real
// sheet; category names are test categories (the real list comes from M8-02), the Hebrew words come from the
// reader's vocabulary file.

let db: ThrowawayDb;
let deps: CommandDeps;
let actor = { userId: "" };

const CARD = "Card A 0001";
const BANK = "Bank B 0002";
const HEADER = "id,date,amount,description,source,category,direction,flag,notes";

// id,date,amount,description,source,category,direction,flag,notes
const ROWS = [
  `,05/01/2026,420.50,Alpha Market,${CARD},Groceries,${EXPENSE},,`,
  `,04/02/2026,515.40,Alpha Market,${CARD},Groceries,${EXPENSE},,`,
  `,04/02/2026,515.40,Alpha Market,${CARD},Groceries,${EXPENSE},,second identical row`,
  `,14/02/2026,35.00,Gamma Pharmacy,${CARD},Pharmacy,${INCOME},,refund`,
  `,22/02/2026,150.00,Lambda Transfer,${CARD},${UNCLASSIFIED},${EXPENSE},,`,
  `,20/01/2026,8000.00,Employer Payroll,${BANK},Salary,${INCOME},${YES},`,
  `,28/01/2026,1185.75,Card bill,${BANK},${TRANSFER},${EXPENSE},,`,
  `,20/03/2026,0.00,Zero Row,${BANK},Groceries,${EXPENSE},,`,
  `,10/03/2026,12.00,Mystery,${BANK},No Such Category,${EXPENSE},,`,
  `,11/03/2026,13.00,Odd Salary Debit,${BANK},Salary,${EXPENSE},,`,
  `,12/03/2026,14.00,Other Card,Card Z 9999,Groceries,${EXPENSE},,`,
  `,05/12/2025,99.00,Last Year,${CARD},Groceries,${EXPENSE},,`,
];
const sheet = (rows: readonly string[]) => Buffer.from([HEADER, ...rows].join("\n"), "utf8");

const accounts: Record<string, AccountMapping> = {
  [CARD]: { accountKey: "card-a", create: { provider: "cal", displayName: "Card A" } },
  [BANK]: { accountKey: "bank-b", create: { provider: "discount", displayName: "Bank B" } },
};

async function load(rows: readonly string[], mapping = accounts) {
  const read = await readLegacySheet(sheet(rows), "csv");
  return loadLegacyHistory(deps, actor, { read, accounts: mapping });
}

beforeAll(async () => {
  db = await createThrowawayDb();
  const [user] = await db.sql<{ id: string }[]>`
    INSERT INTO app_user (email, display_name) VALUES ('owner@example.test', 'Owner') RETURNING id`;
  actor = { userId: user?.id ?? "" };
  deps = { sql: db.app, policy: allowEverything, now: () => new Date("2026-12-21T10:00:00Z") };
  const [food] = await db.sql<{ id: string }[]>`
    INSERT INTO category (name, kind) VALUES ('Food', 'expense') RETURNING id`;
  const [work] = await db.sql<{ id: string }[]>`
    INSERT INTO category (name, kind) VALUES ('Work', 'income') RETURNING id`;
  await db.sql`INSERT INTO category (name, kind, parent_id) VALUES
    ('Groceries', 'expense', ${food?.id ?? ""}), ('Pharmacy', 'expense', ${food?.id ?? ""}),
    ('Salary', 'income', ${work?.id ?? ""})`;
});
afterAll(async () => {
  await db?.drop();
});

// Each reading boots a worker thread with the tsx loader (ADR 0006): seconds, when CI runs other files in parallel.
describe("history migration", { timeout: 60_000 }, () => {
  it("TC-MIG-001 the legacy rows load as one migration batch: mapped accounts, approved classified rows, nothing re-derived", async () => {
    const first = await load(ROWS);
    // 12 sheet rows: 1 outside 2026, 3 listed (unknown category, income category on a debit, unmapped account).
    expect(first).toMatchObject({ added: 8, duplicate: 0, unparseable: 3 });
    expect(first.report.unparseable).toEqual([
      { line: 10, code: "category_unknown" },
      { line: 11, code: "category_direction_mismatch" },
      { line: 12, code: "account_unmapped" },
    ]);
    expect(first.report.outsideYear).toEqual({ "2025-12": 1 });
    expect(first.report.zeroAmount).toBe(1);

    const batch = await db.sql<{ kind: string; rows_added: number; file_date_min: Date }[]>`
      SELECT kind, rows_added, file_date_min FROM import_batch WHERE id = ${first.batchId}`;
    expect(batch[0]).toMatchObject({ kind: "migration", rows_added: 8 });

    const rows = await db.sql<
      {
        description: string;
        key: string;
        direction: string;
        type: string;
        is_refund: boolean;
        kind: string;
        approval_state: string;
        approved_by: string | null;
        classification_source: string;
        identity_status: string;
        maaser_flag: boolean;
        occurrence: number;
        notes: string | null;
        provider_ref: string | null;
        effective_date: Date | null;
      }[]
    >`
      SELECT t.description, a.key, t.direction, t.type, t.is_refund, c.kind, t.approval_state, t.approved_by,
        t.classification_source, t.identity_status, t.maaser_flag, t.occurrence, t.notes, t.provider_ref,
        t.effective_date
      FROM transaction t JOIN account a ON a.id = t.account_id JOIN category c ON c.id = t.category_id
      ORDER BY t.original_date, t.description, t.occurrence`;
    expect(rows).toHaveLength(8);
    // Every row: source "migrated", legacy identity, no reference, no effective date.
    expect(rows.every((r) => r.classification_source === "migrated")).toBe(true);
    expect(rows.every((r) => r.identity_status === "legacy")).toBe(true);
    expect(rows.every((r) => r.provider_ref === null && r.effective_date === null)).toBe(true);
    // Identical rows are both present with occurrences 1 and 2.
    expect(rows.filter((r) => r.description === "Alpha Market" && r.occurrence > 0)).toHaveLength(
      3,
    );
    expect(rows.filter((r) => r.occurrence === 2).map((r) => r.notes)).toEqual([
      "second identical row",
    ]);
    // The credit in an expense category is a refund; direction comes from the sheet only (D-129).
    const refund = rows.find((r) => r.description === "Gamma Pharmacy");
    expect(refund).toMatchObject({ direction: "credit", type: "expense", is_refund: true });
    expect(rows.find((r) => r.description === "Employer Payroll")).toMatchObject({
      direction: "credit",
      type: "income",
      maaser_flag: true,
      key: "bank-b",
    });
    // Classified rows are approved by the actor; the unclassified row is not.
    for (const r of rows) {
      const classified = r.kind !== "unclassified";
      expect(r.approval_state).toBe(classified ? "approved" : "unapproved");
      expect(r.approved_by).toBe(classified ? actor.userId : null);
    }
    expect(rows.find((r) => r.kind === "transfer")?.description).toBe("Card bill");
    expect(first.report.approved).toBe(7);
    expect(first.report.unapproved).toBe(1);

    // The audit holds ids, lines and counts only.
    const audit = await db.sql<{ action: string; entity_type: string }[]>`
      SELECT action, entity_type FROM audit_entry WHERE action = 'migration.load'`;
    expect(audit.filter((a) => a.entity_type === "transaction")).toHaveLength(8);
    expect(audit.filter((a) => a.entity_type === "import_batch")).toHaveLength(1);
  });

  it("TC-MIG-012 a re-run adds nothing and keeps later edits; a changed sheet adds only new rows", async () => {
    await db.sql`UPDATE transaction SET notes = 'my note', category_id =
      (SELECT id FROM category WHERE name = 'Pharmacy'), classification_source = 'manual',
      approval_state = 'approved', approved_at = now()
      WHERE description = 'Lambda Transfer'`;
    const again = await load(ROWS);
    expect(again).toMatchObject({ added: 0, duplicate: 8, unparseable: 3 });
    expect(again.batchId).not.toBe("");
    const edited = await db.sql<{ notes: string; classification_source: string }[]>`
      SELECT notes, classification_source FROM transaction WHERE description = 'Lambda Transfer'`;
    expect(edited[0]).toEqual({ notes: "my note", classification_source: "manual" });
    expect(await db.sql`SELECT 1 FROM transaction`).toHaveLength(8);

    // A third identical row in the sheet gets occurrence 3 and is the only addition.
    const extended = await load([
      ...ROWS.slice(0, 3),
      `,04/02/2026,515.40,Alpha Market,${CARD},Groceries,${EXPENSE},,`,
      ...ROWS.slice(3),
    ]);
    expect(extended).toMatchObject({ added: 1, duplicate: 8 });
    const third = await db.sql<{ occurrence: number }[]>`
      SELECT occurrence FROM transaction WHERE description = 'Alpha Market' AND original_date = '2026-02-04'
      ORDER BY occurrence`;
    expect(third.map((r) => r.occurrence)).toEqual([1, 2, 3]);
  });

  it("TC-MIG-011 a legacy row gets the id the import pipeline gives the same attributes", async () => {
    const { identifyRows } = await import("../src/import/staging/identify.js");
    const [parsed] = identifyRows(
      [
        {
          line: 1,
          direction: "debit",
          amountMinor: toMinor(42050n),
          originalDate: "2026-01-05",
          description: "Alpha Market",
          account: null,
          reference: "REF-1",
          billingDate: null,
          installmentNo: null,
          installmentTotal: null,
          extras: {},
          warnings: [],
          notes: [],
        },
      ],
      "cal",
      "card-a",
    );
    const stored = await db.sql<{ id: string }[]>`
      SELECT id FROM transaction WHERE description = 'Alpha Market' AND original_date = '2026-01-05'`;
    expect(stored[0]?.id).toBe(parsed?.id);
  });
});
