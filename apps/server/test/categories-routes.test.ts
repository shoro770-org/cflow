import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// The screen-facing part of M6-01: the same service rules reached over HTTP (preview, then confirm).
// Synthetic data only; amounts in agorot.
const OWNER = { sub: "sub-owner-601", email: "owner@example.test", name: "Owner" };

let mock: MockOidc;
let db: ThrowawayDb;
let t: TestApp;
let cookie = "";
let csrf = "";

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
  t = await makeApp(db.app, mock);
  cookie = `__Host-session=${(await signIn(t, mock, OWNER)).sessionToken ?? ""}`;
  const session = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
  csrf = (session.json() as { csrfToken: string }).csrfToken;
});
afterAll(async () => {
  await t?.app.close();
  await db?.drop();
  await mock?.close();
});

const call = (method: "GET" | "POST" | "PATCH" | "DELETE", url: string, payload?: object) =>
  t.app.inject({
    method,
    url,
    headers: { cookie, "x-csrf-token": csrf, origin: "http://app.example.test" },
    ...(payload === undefined ? {} : { payload }),
  });
const create = async (payload: object) =>
  ((await call("POST", "/api/categories", payload)).json() as { id: string }).id;
type Preview = {
  rowsAffected: number;
  sides: { name: string; years: { year: number; before: string; after: string }[] }[];
};

async function addTx(category: string, amount: number, id: string, approved: boolean) {
  const [b] = await db.sql<
    { id: string }[]
  >`INSERT INTO import_batch (kind) VALUES ('migration') RETURNING id`;
  const [a] = await db.sql<{ id: string }[]>`
    INSERT INTO account (key, provider_code, display_name) VALUES (${`k-${id}`}, 'cal', 'Card') RETURNING id`;
  await db.sql`INSERT INTO transaction
    (id, content_key, import_batch_id, account_id, original_date, direction, amount_minor, type, is_refund,
     description, description_norm, category_id, classification_source, approval_state, approved_at)
    VALUES (${id}, ${`ck-${id}`}, ${b?.id ?? ""}, ${a?.id ?? ""}, '2026-01-10', 'debit', ${amount}, 'expense', false,
     'invented', 'invented', ${category}, 'default', ${approved ? "approved" : "unapproved"},
     ${approved ? t.clock.now : null})`;
}

describe("category routes", () => {
  it("TC-CAT-003 screen part: re-parent preview over HTTP, refused without confirmation, then applied", async () => {
    const health = await create({ name: "Health", kind: "expense" });
    const food = await create({ name: "Food", kind: "expense" });
    const pharmacy = await create({ name: "Pharmacy", parentId: health });
    await addTx(pharmacy, 8500, "t1_a", true);
    await addTx(pharmacy, 2500, "t1_b", false);

    const preview = (
      await call("GET", `/api/categories/preview?op=reparent&id=${pharmacy}&target=${food}`)
    ).json() as Preview;
    expect(preview.rowsAffected).toBe(2);
    expect(preview.sides.map((s) => [s.name, s.years])).toEqual([
      ["Health", [{ year: 2026, before: "11000", after: "0" }]],
      ["Food", [{ year: 2026, before: "0", after: "11000" }]],
    ]);

    const refused = await call("POST", `/api/categories/${pharmacy}/reparent`, {
      newParentId: food,
    });
    expect(refused.statusCode).toBe(400);
    expect((refused.json() as { error: { code: string } }).error.code).toBe(
      "confirmation_required",
    );

    const done = await call("POST", `/api/categories/${pharmacy}/reparent`, {
      newParentId: food,
      confirm: true,
    });
    expect(done.json()).toEqual({ rowsAffected: 2 });
    const list = (await call("GET", "/api/categories")).json() as {
      categories: { id: string; parentId: string | null; approved: number }[];
    };
    const row = list.categories.find((c) => c.id === pharmacy);
    expect([row?.parentId, row?.approved]).toEqual([food, 1]);
  });

  it("TC-CAT-017 screen part rows e and f: reactivate after a cancel, and refused when a sibling took the name", async () => {
    const transport = await create({ name: "Transport", kind: "expense" });
    const fuel = await create({ name: "Fuel", parentId: transport });
    const parking = await create({ name: "Parking", parentId: transport });
    const vet = await create({ name: "Vet", parentId: transport });
    await addTx(fuel, 25000, "t1_c", true);

    // Used categories cannot be deleted; an unused one can, after confirmation.
    expect((await call("DELETE", `/api/categories/${fuel}`, { confirm: true })).statusCode).toBe(
      409,
    );
    expect((await call("DELETE", `/api/categories/${vet}`, { confirm: true })).statusCode).toBe(
      200,
    );

    const cancelled = await call("POST", `/api/categories/${fuel}/cancel`, {
      replacementId: parking,
      confirm: true,
    });
    expect(cancelled.json()).toEqual({ rowsAffected: 1, rulesRetargeted: 0 });
    const after = (await call("GET", "/api/categories")).json() as {
      categories: { id: string; status: string; replacementName: string | null }[];
    };
    const fuelRow = after.categories.find((c) => c.id === fuel);
    expect([fuelRow?.status, fuelRow?.replacementName]).toEqual(["cancelled", "Parking"]);

    // Row f: an active sibling "fuel" (any case) blocks the reactivation.
    const sibling = await create({ name: "fuel", parentId: transport });
    const blocked = await call("POST", `/api/categories/${fuel}/reactivate`, { confirm: true });
    expect(blocked.statusCode).toBe(409);
    expect((blocked.json() as { error: { code: string } }).error.code).toBe("name_clash");
    await call("PATCH", `/api/categories/${sibling}`, { name: "Fuel card" });

    // Row e: preview, then confirm; the rows report under Fuel again.
    const preview = (
      await call("GET", `/api/categories/preview?op=reactivate&id=${fuel}`)
    ).json() as Preview;
    expect(preview.rowsAffected).toBe(1);
    expect(preview.sides.map((s) => [s.name, s.years[0]?.after])).toEqual([
      ["Fuel", "25000"],
      ["Parking", "0"],
    ]);
    const done = await call("POST", `/api/categories/${fuel}/reactivate`, { confirm: true });
    expect(done.statusCode).toBe(200);
  });
  it("TC-CAT-010 TC-CAT-017 rule part with the stored rules: cancel retargets, restore moves back", async () => {
    // The category routes reach the rule table through the app's rule store (ADR 0018 section 4).
    const home = await create({ name: "Home", kind: "expense" });
    const gas = await create({ name: "Gas", parentId: home });
    const power = await create({ name: "Power", parentId: home });
    const added = await call("POST", "/api/rules", {
      list: "expense",
      keyword: "gas company",
      targetCategoryId: gas,
    });
    expect(added.statusCode).toBe(200);
    const ruleId = (added.json() as { id: string }).id;
    const targetOf = async () =>
      (
        (await call("GET", "/api/rules?list=expense")).json() as {
          rules: { id: string; targetCategoryId: string }[];
        }
      ).rules.find((r) => r.id === ruleId)?.targetCategoryId;
    const listed = (await call("GET", "/api/categories")).json() as {
      categories: { id: string; rules: number }[];
    };
    expect(listed.categories.find((c) => c.id === gas)?.rules).toBe(1);
    const preview = (
      await call("GET", `/api/categories/preview?op=cancel&id=${gas}&target=${power}`)
    ).json() as { rules: { id: string }[] };
    expect(preview.rules).toEqual([{ id: ruleId }]);
    // A category with a rule counts as used and is not deleted.
    expect((await call("DELETE", `/api/categories/${gas}`, { confirm: true })).statusCode).toBe(
      409,
    );

    const cancelled = await call("POST", `/api/categories/${gas}/cancel`, {
      replacementId: power,
      confirm: true,
    });
    expect(cancelled.json()).toEqual({ rowsAffected: 0, rulesRetargeted: 1 });
    expect(await targetOf()).toBe(power);
    const entries = await db.sql<{ changes: unknown }[]>`
      SELECT changes FROM audit_entry WHERE entity_type = 'rule' AND entity_id = ${ruleId}
      AND action = 'category.change' ORDER BY id`;
    expect(entries.map((e) => e.changes)).toEqual([
      [{ field: "target_category_id", old: gas, new: power }],
    ]);

    const restored = await call("POST", `/api/categories/${gas}/reactivate`, {
      confirm: true,
      restoreRules: true,
    });
    expect(restored.json()).toMatchObject({ rulesRestored: 1 });
    expect(await targetOf()).toBe(gas);
  });

  it("TC-CHR-031 D-118 a cancel cannot move a flagged rule onto a charity category", async () => {
    const learning = await create({ name: "Learning", kind: "expense" });
    const courses = await create({ name: "Courses", parentId: learning });
    // The service gives a reserved parent no other sub; a sibling of the charity sub can still arrive with the
    // migrated data (M8), so it is inserted directly here.
    const [gift] = await db.sql<{ id: string }[]>`
      INSERT INTO category (name, kind, parent_id)
      SELECT 'Gifts', kind, parent_id FROM category WHERE reserved_key = 'charity' RETURNING id`;
    const gifts = gift?.id ?? "";
    const added = await call("POST", "/api/rules", {
      list: "expense",
      keyword: "study hall",
      targetCategoryId: courses,
      maaserFlag: true,
    });
    expect(added.statusCode).toBe(200);
    const ruleId = (added.json() as { id: string }).id;

    const refused = await call("POST", `/api/categories/${courses}/cancel`, {
      replacementId: gifts,
      confirm: true,
    });
    expect(refused.statusCode).toBe(400);
    expect(refused.json()).toMatchObject({ error: { code: "charity_flag" } });
    // Nothing changed: the category stays active and the rule keeps its target.
    const [state] = await db.sql<{ status: string; target: string }[]>`
      SELECT c.status, r.target_category_id AS target FROM category c, rule r
      WHERE c.id = ${courses} AND r.id = ${ruleId}`;
    expect([state?.status, state?.target]).toEqual(["active", courses]);
  });
});
