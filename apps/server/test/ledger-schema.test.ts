import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

let db: ThrowawayDb;
let batch = "";
let account = "";
let salary = "";
let grocery = "";
let uncl = "";
let committedBy = "";

beforeAll(async () => {
  db = await createThrowawayDb();
  const sql = db.sql;
  const [user] = await sql<
    { id: string }[]
  >`INSERT INTO app_user (email) VALUES ('owner@example.test') RETURNING id`;
  committedBy = user?.id ?? "";
  const [b] = await sql<
    { id: string }[]
  >`INSERT INTO import_batch (kind) VALUES ('migration') RETURNING id`;
  batch = b?.id ?? "";
  const [a] = await sql<
    { id: string }[]
  >`INSERT INTO account (key, provider_code, display_name) VALUES ('card-a', 'cal', 'Card A') RETURNING id`;
  account = a?.id ?? "";
  const [inc] = await sql<
    { id: string }[]
  >`INSERT INTO category (name, kind) VALUES ('Income', 'income') RETURNING id`;
  const [exp] = await sql<
    { id: string }[]
  >`INSERT INTO category (name, kind) VALUES ('Food', 'expense') RETURNING id`;
  const [s] = await sql<
    { id: string }[]
  >`INSERT INTO category (name, kind, parent_id) VALUES ('Salary', 'income', ${inc?.id ?? ""}) RETURNING id`;
  const [g] = await sql<
    { id: string }[]
  >`INSERT INTO category (name, kind, parent_id) VALUES ('Grocery', 'expense', ${exp?.id ?? ""}) RETURNING id`;
  salary = s?.id ?? "";
  grocery = g?.id ?? "";
  const [u] = await sql<
    { id: string }[]
  >`SELECT id FROM category WHERE reserved_key = 'unclassified'`;
  uncl = u?.id ?? "";
});
afterAll(async () => {
  await db?.drop();
});

let seq = 0;
interface Row {
  amount?: number;
  direction?: string;
  type?: string;
  refund?: boolean;
  category?: string;
  account?: string;
  batch?: string;
  date?: string;
}
function insertTx(row: Row = {}) {
  seq += 1;
  const direction = row.direction ?? "debit";
  return db.sql`INSERT INTO transaction
    (id, content_key, import_batch_id, account_id, original_date, direction, amount_minor, type, is_refund,
     description, description_norm, category_id, classification_source)
    VALUES (${`t1_${seq}`}, ${`k${seq}`}, ${row.batch ?? batch}, ${row.account ?? account}, ${row.date ?? "2026-01-05"},
     ${direction}, ${row.amount ?? 1000}, ${row.type ?? (direction === "debit" ? "expense" : "income")},
     ${row.refund ?? false}, 'invented', 'invented', ${row.category ?? grocery}, 'default')`;
}
const count = async () =>
  Number((await db.sql<{ n: string }[]>`SELECT count(*) AS n FROM transaction`)[0]?.n);
const sub = async (name: string, kind: string, parent: string | null) =>
  (
    await db.sql<
      { id: string }[]
    >`INSERT INTO category (name, kind, parent_id) VALUES (${name}, ${kind}, ${parent}) RETURNING id`
  )[0]?.id ?? "";

describe("ledger schema guards", () => {
  it("TC-CAT-024 FR-IMP-08#1 FR-CAT-03#1 the database refuses invalid rows when the service is bypassed", async () => {
    const before = await count();
    // a: amounts out of range and missing references
    await expect(insertTx({ amount: -1 })).rejects.toThrow();
    await expect(insertTx({ amount: 10_000_000_000 })).rejects.toThrow();
    await expect(insertTx({ category: "00000000-0000-0000-0000-000000000000" })).rejects.toThrow();
    await expect(insertTx({ account: "00000000-0000-0000-0000-000000000000" })).rejects.toThrow();
    await expect(insertTx({ batch: "00000000-0000-0000-0000-000000000000" })).rejects.toThrow();
    expect(await count()).toBe(before);
    // b: zero is stored, typed from its direction
    await insertTx({ amount: 0 });
    expect(await count()).toBe(before + 1);
    // c: a debit typed income, a refund typed income
    await expect(insertTx({ direction: "debit", type: "income" })).rejects.toThrow();
    await expect(insertTx({ direction: "credit", type: "income", refund: true })).rejects.toThrow();
    expect(await count()).toBe(before + 1);
    // d: the facts of the file never change
    await insertTx({ amount: 4200, date: "2026-01-06" });
    const id = `t1_${seq}`;
    await expect(
      db.sql`UPDATE transaction SET amount_minor = 1 WHERE id = ${id}`,
    ).rejects.toThrow();
    await expect(
      db.sql`UPDATE transaction SET original_date = '2026-02-01' WHERE id = ${id}`,
    ).rejects.toThrow();
    await expect(
      db.sql`UPDATE transaction SET direction = 'credit', type = 'income' WHERE id = ${id}`,
    ).rejects.toThrow();
    const [kept] = await db.sql<
      { a: bigint; d: string }[]
    >`SELECT amount_minor AS a, original_date::text AS d FROM transaction WHERE id = ${id}`;
    expect(kept?.a).toBe(4200n);
    expect(kept?.d).toBe("2026-01-06");
    // e: a batch that is not committed; there is no stored parent column
    const [undone] = await db.sql<
      { id: string }[]
    >`INSERT INTO import_batch (kind, status, undone_at, undone_by) VALUES ('file', 'undone', now(), ${committedBy}) RETURNING id`;
    await expect(insertTx({ batch: undone?.id ?? "" })).rejects.toThrow();
    const parentColumns =
      await db.sql`SELECT 1 FROM information_schema.columns WHERE table_name = 'transaction' AND column_name LIKE '%parent%'`;
    expect(parentColumns.length).toBe(0);
    const [rolled] = await db.sql<
      { n: string }[]
    >`SELECT count(*) AS n FROM category_resolved WHERE category_id = ${grocery}`;
    expect(Number(rolled?.n)).toBe(1);
    // f: replacement cycle and chain depth
    const food =
      (
        await db.sql<{ parent_id: string }[]>`SELECT parent_id FROM category WHERE id = ${grocery}`
      )[0]?.parent_id ?? "";
    const parking = await sub("Parking", "expense", food);
    const fuel = await sub("Fuel", "expense", food);
    const cancel = (id: string, to: string) =>
      db.sql`UPDATE category SET status = 'cancelled', replacement_id = ${to}, cancelled_at = now() WHERE id = ${id}`;
    await cancel(parking, fuel);
    await expect(
      db.sql`UPDATE category SET replacement_id = ${parking} WHERE id = ${fuel}`,
    ).rejects.toThrow();
    await expect(cancel(fuel, parking)).rejects.toThrow();
    const chain: string[] = [];
    for (let i = 0; i <= 11; i++) chain.push(await sub(`Chain ${i}`, "expense", food));
    for (let i = 0; i < 10; i++) await cancel(chain[i] ?? "", chain[i + 1] ?? "");
    await expect(cancel(chain[10] ?? "", chain[11] ?? "")).rejects.toThrow(/longer than 10/);
    const [resolved] = await db.sql<
      { active_category_id: string }[]
    >`SELECT active_category_id FROM category_resolved WHERE category_id = ${chain[0] ?? ""}`;
    expect(resolved?.active_category_id).toBe(chain[10]);
    // g: reserved categories cannot be deleted, cancelled or used as a replacement
    const reserved = await db.sql<
      { id: string; reserved_key: string }[]
    >`SELECT id, reserved_key FROM category WHERE reserved_key IS NOT NULL`;
    expect(reserved.map((r) => r.reserved_key).sort()).toEqual([
      "charity",
      "internal_transfer",
      "unclassified",
    ]);
    for (const r of reserved) {
      await expect(db.sql`DELETE FROM category WHERE id = ${r.id}`).rejects.toThrow();
      await expect(cancel(r.id, grocery)).rejects.toThrow();
    }
    const charity = reserved.find((r) => r.reserved_key === "charity")?.id ?? "";
    const other = await sub("Other", "expense", food);
    await expect(cancel(other, charity)).rejects.toThrow();
    // untouched rows
    expect(await count()).toBe(before + 2);
    expect(salary).not.toBe("");
    expect(uncl).not.toBe("");
  });

  it("TC-AI-001 NFR-AI-01#1 data is stored in consistent, typed fields", async () => {
    const rows = await db.sql<{ column_name: string; data_type: string }[]>`
      SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'transaction'`;
    const type = (name: string) => rows.find((r) => r.column_name === name)?.data_type;
    expect(type("maaser_flag")).toBe("boolean");
    expect(type("is_refund")).toBe("boolean");
    expect(type("original_date")).toBe("date");
    expect(type("effective_date")).toBe("date");
    expect(type("amount_minor")).toBe("bigint");
    expect(type("type")).toBe("text");
    expect(type("category_id")).toBe("uuid");
    // Type and direction come from fixed sets.
    await expect(insertTx({ type: "refund" })).rejects.toThrow();
    await expect(insertTx({ direction: "sideways" })).rejects.toThrow();
  });

  it("TC-AI-002 NFR-AI-01#2 provenance and approval state come from fixed sets", async () => {
    await insertTx();
    const id = `t1_${seq}`;
    await expect(
      db.sql`UPDATE transaction SET classification_source = 'guess' WHERE id = ${id}`,
    ).rejects.toThrow();
    await expect(
      db.sql`UPDATE transaction SET approval_state = 'maybe' WHERE id = ${id}`,
    ).rejects.toThrow();
    const [exists] = await db.sql<
      { n: string }[]
    >`SELECT count(*) AS n FROM information_schema.tables WHERE table_name = 'audit_entry'`;
    expect(Number(exists?.n)).toBe(1);
  });
});
