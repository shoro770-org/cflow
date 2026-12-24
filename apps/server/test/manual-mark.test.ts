import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { allowEverything, type Actor, type CommandDeps } from "../src/command/index.js";
import { createRule } from "../src/rules/index.js";
import { clearManualMark, classify, TransactionError } from "../src/transactions/index.js";
import { loadCore } from "./support/ds-core.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// Clearing the manual mark (TC-RUL-031) and the explicit edit of one approved row (TC-APR-015) on DS-CORE.
// Expected values come from docs/qa/test-cases/rules.md and date-approval.md, never from the code under test.
// The effective-date step of TC-APR-015 waits for M5-01 (set the effective date).
let db: ThrowawayDb;
let deps: CommandDeps;
let actor: Actor;
let ids: Map<string, string>;

const categoryId = async (name: string): Promise<string> =>
  (
    await db.sql<
      { id: string }[]
    >`SELECT id FROM category WHERE name = ${name} AND status = 'active'`
  )[0]?.id ?? "";
const unclassifiedId = async (): Promise<string> =>
  (await db.sql<{ id: string }[]>`SELECT id FROM category WHERE reserved_key = 'unclassified'`)[0]
    ?.id ?? "";
const idOf = (key: string): string => ids.get(key) ?? "";
const rowOf = async (key: string) =>
  (
    await db.sql<
      {
        category_id: string;
        maaser_flag: boolean;
        notes: string | null;
        source: string;
        approval: string;
      }[]
    >`SELECT category_id, maaser_flag, notes, classification_source AS source, approval_state AS approval
      FROM transaction WHERE id = ${idOf(key)}`
  )[0];
const approve = (key: string) =>
  db.sql`UPDATE transaction SET approval_state = 'approved', approved_at = now() WHERE id = ${idOf(key)}`;
const historyOf = async (key: string) =>
  db.sql<{ action: string; changes: { field: string; old: unknown; new: unknown }[] }[]>`
    SELECT action, changes FROM audit_entry WHERE entity_type = 'transaction' AND entity_id = ${idOf(key)}
    ORDER BY occurred_at, id`;

beforeAll(async () => {
  db = await createThrowawayDb();
  const [user] = await db.sql<{ id: string }[]>`
    INSERT INTO app_user (email) VALUES ('owner@example.test') RETURNING id`;
  deps = { sql: db.app, policy: allowEverything, now: () => new Date() };
  actor = { userId: user?.id ?? "" };
  ids = await loadCore(db.sql);
});
afterAll(async () => {
  await db?.drop();
});

describe("manual mark and approved edit", () => {
  it("TC-RUL-031 clearing the manual mark re-classifies at once, is audited, and is refused for an approved row that would become unclassified", async () => {
    const groceries = await categoryId("Groceries");
    const eating = await categoryId("Eating out");
    await createRule(deps, actor, {
      list: "expense",
      keyword: "market",
      targetCategoryId: groceries,
    });
    // C02: manual Eating out and approved; the rule "market" matches. C33: manual Groceries, "bit payment Mu".
    await db.sql`UPDATE transaction SET category_id = ${eating}, classification_source = 'manual'
                 WHERE id = ${idOf("C02")}`;
    await approve("C02");
    expect(await rowOf("C33")).toMatchObject({ source: "manual", category_id: groceries });

    // The unapproved C33 becomes Unclassified at once (rule "bit"), and is audited with the previous state.
    expect(await clearManualMark(deps, actor, { transactionId: idOf("C33") })).toEqual({
      changed: true,
    });
    const unclassified = await unclassifiedId();
    expect(await rowOf("C33")).toMatchObject({ category_id: unclassified, source: "rule" });
    const entry = (await historyOf("C33")).find(
      (e) => e.action === "transaction.clear_manual_mark",
    );
    expect(entry?.changes).toEqual(
      expect.arrayContaining([
        { field: "classification_source", old: "manual", new: "rule" },
        { field: "category", old: groceries, new: unclassified },
      ]),
    );
    // Clearing again changes nothing and writes nothing.
    const entries = (await historyOf("C33")).length;
    expect(await clearManualMark(deps, actor, { transactionId: idOf("C33") })).toEqual({
      changed: false,
    });
    expect((await historyOf("C33")).length).toBe(entries);

    // With C33 approved again as manual Groceries, clearing is refused; nothing changes.
    await db.sql`UPDATE transaction SET category_id = ${groceries}, classification_source = 'manual'
                 WHERE id = ${idOf("C33")}`;
    await approve("C33");
    const refused = clearManualMark(deps, actor, { transactionId: idOf("C33") });
    await expect(refused).rejects.toBeInstanceOf(TransactionError);
    await expect(refused).rejects.toMatchObject({ code: "unclassify_approved" });
    expect(await rowOf("C33")).toMatchObject({
      category_id: groceries,
      source: "manual",
      approval: "approved",
    });

    // Clearing on the approved C02 is a direct edit: Groceries by rule "market", still approved, audited.
    expect(await clearManualMark(deps, actor, { transactionId: idOf("C02") })).toEqual({
      changed: true,
    });
    expect(await rowOf("C02")).toMatchObject({
      category_id: groceries,
      source: "rule",
      approval: "approved",
    });
    expect((await historyOf("C02")).some((e) => e.action === "transaction.clear_manual_mark")).toBe(
      true,
    );
  });

  it("TC-APR-015 an approved row accepts an explicit edit, stays approved and manual, keeps the previous values; unclassified is refused", async () => {
    const groceries = await categoryId("Groceries");
    const eating = await categoryId("Eating out");
    const unclassified = await unclassifiedId();
    const key = "C03";
    await approve(key);
    const before = await rowOf(key);
    expect(before).toMatchObject({ approval: "approved" });
    const oldCategory = before?.category_id ?? "";

    // Category, flag and notes are accepted without "include approved".
    await classify(deps, actor, { transactionId: idOf(key), categoryId: eating, maaserFlag: true });
    expect(await rowOf(key)).toMatchObject({
      category_id: eating,
      maaser_flag: true,
      source: "manual",
      approval: "approved",
    });
    const recorded = (await historyOf(key)).flatMap((e) => e.changes);
    expect(recorded).toEqual(
      expect.arrayContaining([
        { field: "category", old: oldCategory, new: eating },
        { field: "maaser_flag", old: before?.maaser_flag, new: true },
      ]),
    );

    // Unclassified is refused with the message to unapprove first; no audit entry is written.
    const entries = (await historyOf(key)).length;
    await expect(
      classify(deps, actor, { transactionId: idOf(key), categoryId: unclassified }),
    ).rejects.toMatchObject({ code: "unclassify_approved" });
    expect((await historyOf(key)).length).toBe(entries);
    expect((await rowOf(key))?.category_id).toBe(eating);

    // After unapproving, the same edit succeeds and is audited.
    await db.sql`UPDATE transaction SET approval_state = 'unapproved', approved_at = NULL WHERE id = ${idOf(key)}`;
    await classify(deps, actor, { transactionId: idOf(key), categoryId: unclassified });
    expect((await rowOf(key))?.category_id).toBe(unclassified);
    expect((await historyOf(key)).length).toBeGreaterThan(entries);
    void groceries;
  });
});
