import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { allowEverything, type CommandDeps } from "../src/command/index.js";
import { loadLegacyHistory, type AccountMapping } from "../src/migration/history-load.js";
import { reconcile } from "../src/migration/reconciliation.js";
import { readLegacySheet } from "../src/migration/legacy-reader.js";
import {
  DIRECTION_EXPENSE_WORD as EXPENSE,
  DIRECTION_INCOME_WORD as INCOME,
  SHEET_INTERNAL_TRANSFER as TRANSFER,
  SHEET_UNCLASSIFIED as UNCLASSIFIED,
} from "../src/migration/vocabulary.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// M8-04 reconciliation report (FR-MIG-02, FR-DATE-05, TC-MIG-005, TC-MIG-012). Invented rows in the structure
// of the real sheet; the category names are test categories.

let db: ThrowawayDb;
let deps: CommandDeps;
let actor = { userId: "" };

const CARD = "Card A 0001";
const BANK = "Bank B 0002";
const HEADER = "id,date,amount,description,source,category,direction,flag,notes";
const ROWS = [
  `,05/01/2026,420.50,Alpha Market,${CARD},Groceries,${EXPENSE},,`,
  `,04/02/2026,515.40,Alpha Market,${CARD},Groceries,${EXPENSE},,`,
  `,04/02/2026,515.40,Alpha Market,${CARD},Groceries,${EXPENSE},,`,
  `,14/02/2026,35.00,Gamma Pharmacy,${CARD},Pharmacy,${INCOME},,`,
  `,15/02/2026,120.00,Gamma Pharmacy,${CARD},Pharmacy,${EXPENSE},,`,
  `,22/02/2026,150.00,Lambda Transfer,${CARD},${UNCLASSIFIED},${EXPENSE},,`,
  `,20/01/2026,8000.00,Employer Payroll,${BANK},Salary,${INCOME},,`,
  `,28/01/2026,1185.75,Card bill,${BANK},${TRANSFER},${EXPENSE},,`,
];
const accounts: Record<string, AccountMapping> = {
  [CARD]: { accountKey: "card-a", create: { provider: "cal", displayName: "Card A" } },
  [BANK]: { accountKey: "bank-b", create: { provider: "discount", displayName: "Bank B" } },
};
async function load(rows: readonly string[], mapping = accounts) {
  const read = await readLegacySheet(Buffer.from([HEADER, ...rows].join("\n"), "utf8"), "csv");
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
describe("reconciliation report", { timeout: 60_000 }, () => {
  it("TC-MIG-005 a clean migration shows every category and month with difference 0.00, and the separate lines", async () => {
    const { report, batchId } = await load(ROWS);
    const rec = report.reconciliation;
    expect(rec).toMatchObject({
      basis: "original_date",
      differences: 0,
      differencesWithoutTransfers: 0,
      sourceRows: 8,
      missingFromLedger: 0,
      differingFromStored: 0,
      matches: true,
    });
    const cell = (category: string, month: string) =>
      rec.cells.find((c) => c.category === category && c.month === month);
    // Exact signed effects in minor units: the refund is negative inside Pharmacy February (120.00 - 35.00).
    expect(cell("Groceries", "2026-01")).toMatchObject({ source: "42050", migrated: "42050" });
    expect(cell("Groceries", "2026-02")).toMatchObject({ source: "103080", migrated: "103080" });
    expect(cell("Pharmacy", "2026-02")).toMatchObject({ source: "8500", migrated: "8500" });
    expect(cell("Salary", "2026-01")).toMatchObject({ source: "800000", difference: "0" });
    expect(rec.cells.every((c) => c.difference === "0")).toBe(true);
    // Separate sections, outside and in addition to the category totals.
    expect(rec.internalTransfers).toEqual([
      {
        month: "2026-01",
        sourceCount: 1,
        sourceTotal: "118575",
        migratedCount: 1,
        migratedTotal: "118575",
      },
    ]);
    expect(rec.refunds).toEqual([
      {
        month: "2026-02",
        sourceCount: 1,
        sourceTotal: "3500",
        migratedCount: 1,
        migratedTotal: "3500",
      },
    ]);
    expect(rec.unclassified[0]).toMatchObject({ month: "2026-02", sourceTotal: "15000" });
    // Aggregates only: the stored report carries no description.
    const [stored] = await db.sql<{ report: unknown }[]>`
      SELECT report FROM import_batch WHERE id = ${batchId}`;
    expect(JSON.stringify(stored?.report)).not.toContain("Alpha");
    expect(
      (stored?.report as { reconciliation: { matches: boolean } }).reconciliation.matches,
    ).toBe(true);
  });

  it("TC-MIG-012 a re-run counts the rows that differ from the stored ones and shows the planned difference", async () => {
    await db.sql`UPDATE transaction SET notes = 'my note', maaser_flag = false
      WHERE description = 'Employer Payroll'`;
    await db.sql`UPDATE transaction SET category_id = (SELECT id FROM category WHERE name = 'Groceries'),
      classification_source = 'manual' WHERE description = 'Lambda Transfer'`;
    const again = await load(ROWS);
    expect(again).toMatchObject({ added: 0, duplicate: 8 });
    const rec = again.report.reconciliation;
    // Notes are the user's own work and are not a difference; the category change is.
    expect(rec).toMatchObject({ differingFromStored: 1, matches: false, differences: 2 });
    expect(rec.cells.filter((c) => c.difference !== "0")).toEqual([
      {
        category: "Groceries",
        reserved: false,
        month: "2026-02",
        source: "103080",
        migrated: "118080",
        difference: "-15000",
      },
      {
        category: "unclassified",
        reserved: true,
        month: "2026-02",
        source: "15000",
        migrated: "0",
        difference: "15000",
      },
    ]);
    expect(rec.differencesWithoutTransfers).toBe(2);
  });

  it("TC-MIG-005 a sheet row that could not be placed is a difference, and the transfer view is separate", async () => {
    const missing = await load([
      ...ROWS,
      `,10/03/2026,12.00,Mystery,${BANK},No Such Category,${EXPENSE},,`,
      `,11/03/2026,40.00,Other Card,Card Z 9999,Groceries,${EXPENSE},,`,
    ]);
    const rec = missing.report.reconciliation;
    expect(rec).toMatchObject({ sourceRows: 10, missingFromLedger: 2, matches: false });
    expect(
      rec.cells.filter((c) => c.month === "2026-03").map((c) => [c.category, c.difference]),
    ).toEqual([
      ["Groceries", "4000"],
      ["No Such Category", "1200"],
    ]);
  });

  it("TC-MIG-005 a transfer-only mismatch counts in the first view and not in the view without transfers (D-084)", () => {
    const row = {
      originalDate: "2026-01-28",
      direction: "debit" as const,
      description: "Card bill",
      maaserFlag: false,
      isRefund: false,
    };
    const rec = reconcile(
      [
        {
          ...row,
          id: "t1",
          amountMinor: 118575n,
          category: "internal_transfer",
          reserved: "internal_transfer",
          kind: "transfer",
        },
      ],
      new Map([
        [
          "t1",
          {
            ...row,
            amountMinor: 118576n,
            category: "internal_transfer",
            reserved: "internal_transfer",
            kind: "transfer",
          },
        ],
      ]),
    );
    expect(rec).toMatchObject({ differences: 1, differencesWithoutTransfers: 0, matches: false });
    expect(rec.cells[0]).toMatchObject({ difference: "-1" });
    expect(rec.internalTransfers[0]).toMatchObject({
      sourceTotal: "118575",
      migratedTotal: "118576",
    });
  });
});
