import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readOwner } from "../src/db/owner.js";
import {
  CategoryError,
  cancel,
  createParent,
  createSub,
  previewCancel,
  previewReactivate,
  previewReparent,
  reactivate,
  remove,
  rename,
  reparent,
  repoint,
  restoreRules,
  type CategoryDeps,
  type RuleStore,
} from "../src/categories/index.js";
import { allowEverything, type Actor } from "../src/command/index.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// Synthetic data only. The rule table arrives with M3, so rules are an in-memory RuleStore here.
let db: ThrowawayDb;
let deps: CategoryDeps;
let actor: Actor;
let batch = "";
let account = "";
const ruleTargets = new Map<string, string>();
const rules: RuleStore = {
  listTargeting: (_q, categoryId) =>
    Promise.resolve([...ruleTargets].filter(([, t]) => t === categoryId).map(([id]) => ({ id }))),
  retarget: (_tx, ids, categoryId) => {
    for (const id of ids) ruleTargets.set(id, categoryId);
    return Promise.resolve();
  },
};
const FIXED = new Date("2026-12-01T10:00:00Z");

beforeAll(async () => {
  db = await createThrowawayDb();
  const [u] = await db.sql<
    { id: string }[]
  >`INSERT INTO app_user (email) VALUES ('owner@example.test') RETURNING id`;
  actor = { userId: u?.id ?? "" };
  deps = { sql: db.app, policy: allowEverything, now: () => FIXED, rules };
  const [b] = await db.sql<
    { id: string }[]
  >`INSERT INTO import_batch (kind) VALUES ('migration') RETURNING id`;
  batch = b?.id ?? "";
  const [a] = await db.sql<
    { id: string }[]
  >`INSERT INTO account (key, provider_code, display_name) VALUES ('card-a', 'cal', 'Card A') RETURNING id`;
  account = a?.id ?? "";
});
afterAll(async () => {
  await db?.drop();
});

let seq = 0;
async function addTx(category: string, amount: number, date: string, approved = false) {
  seq += 1;
  await db.sql`INSERT INTO transaction
    (id, content_key, import_batch_id, account_id, original_date, direction, amount_minor, type, is_refund,
     description, description_norm, category_id, classification_source, approval_state, approved_at)
    VALUES (${`t1_${seq}`}, ${`k${seq}`}, ${batch}, ${account}, ${date}, 'debit', ${amount}, 'expense', false,
     'invented', 'invented', ${category}, 'default', ${approved ? "approved" : "unapproved"},
     ${approved ? FIXED : null})`;
}
const expectCode = async (p: Promise<unknown>, code: string) => {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(CategoryError);
  expect((err as CategoryError).code).toBe(code);
};
const parent = (name: string, kind: "income" | "expense" = "expense") =>
  createParent(deps, actor, { name, kind });
const sub = (name: string, parentId: string) => createSub(deps, actor, { name, parentId });
const reserved = async (key: string) =>
  (await db.sql<{ id: string }[]>`SELECT id FROM category WHERE reserved_key = ${key}`)[0]?.id ??
  "";
const byParent = async (name: string) =>
  (
    await db.sql<{ total: bigint }[]>`
      SELECT COALESCE(sum(t.amount_minor), 0)::bigint AS total FROM transaction t
      JOIN category_resolved r ON r.category_id = t.category_id
      JOIN category c ON c.id = r.active_category_id JOIN category p ON p.id = c.parent_id
      WHERE p.name = ${name}`
  )[0]?.total ?? 0n;
const audit = (entityId: string) =>
  db.sql<
    {
      actor_user_id: string;
      occurred_at: Date;
      action: string;
      changes: { field: string; old: unknown; new: unknown }[];
      reason: string | null;
      details: Record<string, unknown>;
      operation_id: string | null;
      entity_type: string;
    }[]
  >`SELECT * FROM audit_entry WHERE entity_id = ${entityId} ORDER BY id`;
const storedRows = () => db.sql`SELECT * FROM transaction ORDER BY id`;

describe("category service", () => {
  it("TC-CAT-001 structure, names and renames", async () => {
    const food = await parent("Food1");
    const groceries = await sub("Groceries1", food);
    const fuelHome = await parent("Transport1");
    const fuel = await sub("Fuel1", fuelHome);
    const income = await parent("Work1", "income");
    await addTx(groceries, 239615, "2026-01-05");
    await addTx(fuel, 10000, "2026-01-06");
    // a: a sub with a missing parent, or under a sub, is refused; no parent means a parent category
    await expectCode(
      createSub(deps, actor, { name: "X", parentId: "00000000-0000-0000-0000-0000000000aa" }),
      "not_found",
    );
    await expectCode(sub("X", groceries), "invalid_parent");
    // b: rename relabels, totals unchanged, each rename audited
    const before = await byParent("Food1");
    await rename(deps, actor, { categoryId: groceries, name: "Supermarket" });
    await rename(deps, actor, { categoryId: food, name: "Meals" });
    expect(await byParent("Meals")).toBe(before);
    expect(
      (await audit(groceries)).some((e) =>
        e.changes.some((c) => c.field === "name" && c.new === "Supermarket"),
      ),
    ).toBe(true);
    // c: duplicates, same name under two parents, empty, spaces, 300 and 301 characters
    await expectCode(sub("supermarket", food), "duplicate_name");
    await sub("Shared", food);
    await sub("Shared", fuelHome);
    await expectCode(sub("", food), "invalid_name");
    await expectCode(sub("   ", food), "invalid_name");
    const long = "x".repeat(300);
    const longId = await sub(long, food);
    expect(
      (await db.sql<{ name: string }[]>`SELECT name FROM category WHERE id = ${longId}`)[0]?.name,
    ).toBe(long);
    await expectCode(sub("x".repeat(301), food), "invalid_name");
    // d: rename onto an active sibling of the same kind in any case is refused; other parent or kind is allowed
    await sub("Parking1", fuelHome);
    await expectCode(rename(deps, actor, { categoryId: fuel, name: "parking1" }), "duplicate_name");
    await rename(deps, actor, { categoryId: fuel, name: "Supermarket" });
    const salary = await sub("Salary1", income);
    await rename(deps, actor, { categoryId: salary, name: "Fuel1" });
    expect(await byParent("Meals")).toBe(before);
  });

  it("TC-CAT-003 re-parenting moves every row of the sub after a preview", async () => {
    const health = await parent("Health3");
    const food = await parent("Food3");
    const pharmacy = await sub("Pharmacy3", health);
    const groceries = await sub("Groceries3", food);
    await addTx(pharmacy, 8500, "2026-01-10", true);
    await addTx(pharmacy, 1500, "2026-02-10");
    await addTx(pharmacy, 1000, "2026-03-10");
    await addTx(groceries, 257615, "2026-01-05");
    const preview = await readOwner(db.app, actor.userId, (sql) =>
      previewReparent(sql, pharmacy, food),
    );
    expect(preview.rowsAffected).toBe(3);
    expect(preview.sides.map((s) => [s.name, s.years])).toEqual([
      ["Health3", [{ year: 2026, before: 11000n, after: 0n }]],
      ["Food3", [{ year: 2026, before: 257615n, after: 268615n }]],
    ]);
    const rowsBefore = await storedRows();
    const auditBefore = (await db.sql`SELECT count(*) FROM audit_entry`)[0]?.["count"];
    // cancel changes nothing; a request without the explicit confirmation is refused
    await expectCode(
      reparent(deps, actor, { categoryId: pharmacy, newParentId: food }),
      "confirmation_required",
    );
    expect(await byParent("Food3")).toBe(257615n);
    expect((await db.sql`SELECT count(*) FROM audit_entry`)[0]?.["count"]).toBe(auditBefore);
    const grand = (await byParent("Health3")) + (await byParent("Food3"));
    const res = await reparent(deps, actor, {
      categoryId: pharmacy,
      newParentId: food,
      confirm: true,
      reason: "tidy",
    });
    expect(res.rowsAffected).toBe(3);
    expect(await byParent("Health3")).toBe(0n);
    expect(await byParent("Food3")).toBe(268615n);
    expect((await byParent("Health3")) + (await byParent("Food3"))).toBe(grand);
    // no transaction row is rewritten, approved or not
    expect(await storedRows()).toEqual(rowsBefore);
    const entries = await audit(pharmacy);
    const last = entries[entries.length - 1];
    expect(last?.changes).toEqual([{ field: "parent_id", old: health, new: food }]);
    expect(last?.details).toEqual({ rowsAffected: 3 });
    expect(last?.reason).toBe("tidy");
    expect(last?.actor_user_id).toBe(actor.userId);
    expect(entries.length).toBe(2);
  });

  it("TC-CAT-005 reserved categories are protected", async () => {
    const keys = ["unclassified", "internal_transfer", "charity"];
    const other = await parent("Other5");
    const x = await sub("Sub5", other);
    await addTx(x, 100, "2026-01-01");
    for (const key of keys) {
      const id = await reserved(key);
      await expectCode(remove(deps, actor, { categoryId: id, confirm: true }), "reserved");
      await expectCode(
        cancel(deps, actor, { categoryId: id, replacementId: x, confirm: true }),
        "reserved",
      );
      await expectCode(
        cancel(deps, actor, { categoryId: x, replacementId: id, confirm: true }),
        "reserved",
      );
      // a direct statement is refused as well
      await expect(db.sql`DELETE FROM category WHERE id = ${id}`).rejects.toThrow();
    }
    expect(
      (await db.sql`SELECT count(*) FROM transaction WHERE category_id = ${x}`)[0]?.["count"],
    ).toBe(1n);
    // renaming the charity category keeps the marker and the protection; renaming back changes nothing else
    const charity = await reserved("charity");
    await rename(deps, actor, { categoryId: charity, name: "Giving" });
    expect(await reserved("charity")).toBe(charity);
    await expectCode(
      cancel(deps, actor, { categoryId: charity, replacementId: x, confirm: true }),
      "reserved",
    );
    const donations = await sub("Donations", other);
    expect(
      (await db.sql`SELECT reserved_key FROM category WHERE id = ${donations}`)[0]?.[
        "reserved_key"
      ],
    ).toBeNull();
    await rename(deps, actor, { categoryId: charity, name: "Charity" });
    expect(await reserved("charity")).toBe(charity);
    // no action moves the marker
    await expect(
      db.sql`UPDATE category SET reserved_key = NULL WHERE id = ${charity}`,
    ).rejects.toThrow();
  });

  it("TC-CAT-010 cancel with replacement rolls reports up without touching history", async () => {
    const transport = await parent("Transport10");
    const fuel = await sub("Fuel10", transport);
    const parking = await sub("Parking10", transport);
    await addTx(fuel, 25000, "2026-01-03", true);
    await addTx(fuel, 24000, "2026-02-03");
    await addTx(parking, 4000, "2026-02-04");
    ruleTargets.set("rule-10", fuel);
    const preview = await readOwner(db.app, actor.userId, (sql) =>
      previewCancel(sql, rules, fuel, parking),
    );
    expect(preview.sides.map((s) => [s.name, s.years])).toEqual([
      ["Fuel10", [{ year: 2026, before: 49000n, after: 0n }]],
      ["Parking10", [{ year: 2026, before: 4000n, after: 53000n }]],
    ]);
    expect(preview.rules).toEqual([{ id: "rule-10" }]);
    await expectCode(
      cancel(deps, actor, { categoryId: fuel, replacementId: parking }),
      "confirmation_required",
    );
    const rowsBefore = await storedRows();
    const transportBefore = await byParent("Transport10");
    await cancel(deps, actor, { categoryId: fuel, replacementId: parking, confirm: true });
    expect(await storedRows()).toEqual(rowsBefore);
    expect(await byParent("Transport10")).toBe(transportBefore);
    const resolved = await db.sql<{ n: bigint }[]>`
      SELECT count(*) AS n FROM transaction t JOIN category_resolved r ON r.category_id = t.category_id
      WHERE t.category_id = ${fuel} AND r.active_category_id = ${parking}`;
    expect(resolved[0]?.n).toBe(2n);
    expect(ruleTargets.get("rule-10")).toBe(parking);
    const catEntry = (await audit(fuel)).at(-1);
    const [ruleEntry] = await audit("rule-10");
    expect(ruleEntry?.operation_id).not.toBeNull();
    expect(ruleEntry?.operation_id).toBe(catEntry?.operation_id);
    expect(ruleEntry?.changes).toEqual([{ field: "target_category_id", old: fuel, new: parking }]);
  });

  it("TC-CAT-017 cancelled categories: no new use, valid replacements, chains, reactivation, delete", async () => {
    const transport = await parent("Transport17");
    const food = await parent("Food17");
    const work = await parent("Work17", "income");
    const fuel = await sub("Fuel17", transport);
    const parking = await sub("Parking17", transport);
    const groceries = await sub("Groceries17", food);
    const salary = await sub("Salary17", work);
    const vet = await sub("Vet17", await parent("Pets17"));
    await addTx(fuel, 25000, "2026-01-03", true);
    await addTx(parking, 4000, "2026-02-04");
    ruleTargets.set("rule-17", fuel);
    await cancel(deps, actor, { categoryId: fuel, replacementId: parking, confirm: true });
    // a: a cancelled category takes no new rows (direct statement); the rule target check arrives with M3
    await expect(addTx(fuel, 100, "2026-03-01")).rejects.toThrow();
    // b: used refused, unused deleted with an audit entry, a replacement target refused
    await expectCode(remove(deps, actor, { categoryId: fuel, confirm: true }), "used");
    await expectCode(remove(deps, actor, { categoryId: parking, confirm: true }), "used");
    await remove(deps, actor, { categoryId: vet, confirm: true });
    expect((await audit(vet)).at(-1)?.changes[0]?.field).toBe("deleted");
    // c: invalid replacements
    const bad = [
      fuel,
      parking,
      salary,
      await reserved("internal_transfer"),
      await reserved("unclassified"),
    ];
    for (const r of bad) {
      await expect(
        cancel(deps, actor, { categoryId: parking, replacementId: r, confirm: true }),
      ).rejects.toBeInstanceOf(CategoryError);
    }
    // d: chain accepted; rows of both report under the first active category
    await cancel(deps, actor, { categoryId: parking, replacementId: groceries, confirm: true });
    const under = await db.sql<{ n: bigint }[]>`
      SELECT count(*) AS n FROM transaction t JOIN category_resolved r ON r.category_id = t.category_id
      WHERE r.active_category_id = ${groceries}`;
    expect(under[0]?.n).toBe(2n);
    expect(ruleTargets.get("rule-17")).toBe(groceries);
    // f: an active sibling with the same name in any case blocks the reactivation
    const clash = await sub("fuel17", transport);
    await expectCode(reactivate(deps, actor, { categoryId: fuel, confirm: true }), "name_clash");
    await remove(deps, actor, { categoryId: clash, confirm: true });
    // e: preview, confirm, replacement cleared, the rule is not moved back but can be restored
    const preview = await readOwner(db.app, actor.userId, (sql) =>
      previewReactivate(sql, rules, fuel),
    );
    expect(preview.restorableRules).toEqual([{ id: "rule-17" }]);
    await expectCode(reactivate(deps, actor, { categoryId: fuel }), "confirmation_required");
    await reactivate(deps, actor, { categoryId: fuel, confirm: true });
    expect(
      (await db.sql`SELECT replacement_id FROM category WHERE id = ${fuel}`)[0]?.["replacement_id"],
    ).toBeNull();
    expect(ruleTargets.get("rule-17")).toBe(groceries);
    expect(await restoreRules(deps, actor, { categoryId: fuel, confirm: true })).toEqual({
      rulesRestored: 1,
    });
    expect(ruleTargets.get("rule-17")).toBe(fuel);
  });

  it("TC-CAT-020 category changes are audited", async () => {
    const p = await parent("Parent20");
    const q = await parent("Parent20b");
    const a = await sub("A20", p);
    const b = await sub("B20", p);
    const c = await sub("C20", p);
    const unused = await sub("Unused20", p);
    await addTx(a, 1000, "2026-01-01");
    await rename(deps, actor, { categoryId: b, name: "B20 renamed", reason: "why" });
    await reparent(deps, actor, { categoryId: b, newParentId: q, confirm: true });
    await cancel(deps, actor, { categoryId: a, replacementId: c, confirm: true, reason: "retire" });
    await repoint(deps, actor, { categoryId: a, replacementId: b, confirm: true });
    await reactivate(deps, actor, { categoryId: a, confirm: true });
    await remove(deps, actor, { categoryId: unused, confirm: true });
    const entries = [...(await audit(a)), ...(await audit(b)), ...(await audit(unused))].filter(
      (e) => e.action === "category.change",
    );
    const fields = entries.flatMap((e) => e.changes.map((ch) => ch.field));
    for (const f of ["name", "parent_id", "status", "replacement_id", "deleted"])
      expect(fields).toContain(f);
    for (const e of entries) {
      expect(e.actor_user_id).toBe(actor.userId);
      expect(e.occurred_at.toISOString()).toBe(FIXED.toISOString());
      expect(e.entity_type).toBe("category");
    }
    expect(entries.find((e) => e.reason === "retire")?.details).toMatchObject({ rowsAffected: 1 });
    expect(entries.find((e) => e.reason === "why")).toBeDefined();
  });
});
