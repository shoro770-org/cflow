import { readFileSync } from "node:fs";
import { join } from "node:path";
import { classify, type Direction } from "@cflow/domain";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readOwner } from "../src/db/owner.js";
import { loadClassifier } from "../src/rules/index.js";
import { loadCore } from "./support/ds-core.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, MAIN_USER_ID, type ThrowawayDb } from "./support/test-db.js";

// M3-02: rules storage, order, seeds, switch and the D-118 refusal, over HTTP. Synthetic data only: the rule
// set is docs/qa/fixtures/ds-rules.csv and the ledger is DS-CORE. Expected values come from the case tables.
// The rule routes come from apps/server/src/http/app.ts, as in the running app.
const OWNER = { sub: "sub-owner-302", email: "owner@example.test" };
const FIXTURES = join(import.meta.dirname, "../../../docs/qa/fixtures");
// A test-local card template for the imports of TC-RUL-037 row f.
const CAL_TEMPLATE = {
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

interface View {
  id: string;
  list: string;
  position: number;
  keyword: string;
  wholeWord: boolean;
  system: boolean;
  targetCategoryId: string;
  targetCategoryName: string;
  maaserFlag: boolean;
}

let mock: MockOidc;
let db: ThrowawayDb;
let t: TestApp;
let cookie = "";
let csrf = "";

beforeAll(async () => {
  mock = await startMockOidc();
});
afterAll(async () => {
  await mock?.close();
});
beforeEach(async () => {
  db = await createThrowawayDb();
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email})`;
  t = await makeApp(db.app, mock, {}, undefined, { importTemplates: () => CAL_TEMPLATE });
  cookie = `__Host-session=${(await signIn(t, mock, OWNER)).sessionToken ?? ""}`;
  const session = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
  csrf = (session.json() as { csrfToken: string }).csrfToken;
});
afterEach(async () => {
  await t?.app.close();
  await db?.drop();
});

const call = (method: "GET" | "POST" | "PATCH" | "DELETE", url: string, payload?: object) =>
  t.app.inject({
    method,
    url,
    headers: { cookie, "x-csrf-token": csrf, origin: "http://app.example.test" },
    ...(payload === undefined ? {} : { payload }),
  });

const rules = async (query = ""): Promise<View[]> =>
  ((await call("GET", `/api/rules${query}`)).json() as { rules: View[] }).rules;
const expense = async () =>
  (await rules("?list=expense")).map((r) => [r.position, r.keyword] as const);
const byKeyword = async (keyword: string, list = "expense") => {
  const found = (await rules(`?list=${list}`)).find((r) => r.keyword === keyword);
  if (found === undefined) throw new Error(`no rule ${keyword}`);
  return found;
};
const ruleEntries = () =>
  db.sql<{ entity_id: string; action: string; changes: unknown }[]>`
    SELECT entity_id, action, changes FROM audit_entry WHERE entity_type = 'rule' ORDER BY id`;

// The sub category of the fixture names; DS-CORE calls the reserved transfer parent "Transfers".
async function sub(parent: string, name: string, kind: string): Promise<string> {
  const parentName = parent === "Transfers" ? "Internal transfer" : parent;
  const [p] = await db.sql<{ id: string }[]>`
    SELECT id FROM category WHERE parent_id IS NULL AND name = ${parentName} AND kind = ${kind}`;
  const parentId =
    p?.id ??
    (
      await db.sql<{ id: string }[]>`
        INSERT INTO category (name, kind) VALUES (${parentName}, ${kind}) RETURNING id`
    )[0]?.id;
  const [s] = await db.sql<{ id: string }[]>`
    SELECT id FROM category WHERE parent_id = ${parentId ?? null} AND name = ${name}`;
  return (
    s?.id ??
    (
      await db.sql<{ id: string }[]>`
        INSERT INTO category (name, kind, parent_id) VALUES (${name}, ${kind}, ${parentId ?? null})
        RETURNING id`
    )[0]?.id ??
    ""
  );
}

const kindOf = (parent: string, list: string) =>
  parent === "Transfers" ? "transfer" : parent === "Unclassified" ? "unclassified" : list;

/** ds-rules.csv through the API, in position order; the seeded positions 1 and 2 already exist. */
async function loadRules(): Promise<void> {
  const lines = readFileSync(join(FIXTURES, "ds-rules.csv"), "utf8").trim().split("\n").slice(1);
  for (const line of lines) {
    const [list = "", position = "", keyword = "", parent = "", name = "", flag = "", , whole] =
      line.replace(/\r$/, "").split(",");
    if (list === "expense" && (position === "1" || position === "2")) continue;
    const res = await call("POST", "/api/rules", {
      list,
      keyword,
      targetCategoryId: await sub(parent, name, kindOf(parent, list)),
      maaserFlag: flag === "1",
      wholeWord: whole === "1",
    });
    expect(res.statusCode, keyword).toBe(200);
    expect((res.json() as View).position).toBe(Number(position));
  }
}

/** The next classification run: the stored rules through the domain engine (a card debit unless stated). */
async function run(description: string, direction: Direction = "debit") {
  const { rules: stored, categories } = await readOwner(db.app, MAIN_USER_ID, loadClassifier);
  const result = classify({
    direction,
    providerKind: "card",
    description,
    rules: stored,
    categories,
  });
  const keyword = stored.find((r) => r.id === result.ruleId)?.keyword ?? null;
  const [cat] = result.categoryId
    ? await db.sql<{ name: string }[]>`SELECT name FROM category WHERE id = ${result.categoryId}`
    : [];
  return [keyword, cat?.name ?? "default", result.maaserFlag] as const;
}

describe("rules: storage, order, seeds, switch", () => {
  it("TC-RUL-002 FR-RUL-03 FR-MGT-02 rule editing is stored exactly and validated", async () => {
    await loadRules();
    const toolsId = await sub("Work costs", "Tools", "expense");

    // Row e: search by keyword and by category, positions shown.
    expect((await rules("?q=SHOP")).map((r) => [r.position, r.keyword])).toEqual([
      [7, "shop"],
      [8, "shop x"],
    ]);
    expect((await rules(`?categoryId=${toolsId}`)).map((r) => [r.position, r.keyword])).toEqual([
      [8, "shop x"],
      [9, "tools"],
    ]);

    // Row a: move "shop x" (8) above "shop" (7); the reload shows exactly the user's order.
    const shopX = await byKeyword("shop x");
    expect((await call("POST", `/api/rules/${shopX.id}/move`, { position: 7 })).statusCode).toBe(
      200,
    );
    expect((await expense()).slice(6, 9)).toEqual([
      [7, "shop x"],
      [8, "shop"],
      [9, "tools"],
    ]);
    expect(await run("SHOP X ltd")).toEqual(["shop x", "Tools", true]);
    expect(await run("Shop Y")).toEqual(["shop", "Maintenance", false]);

    // Row b: add "kiosk" at 14, remove "parking", move "fuel" to 3, set "tools" flag 0.
    const add = await call("POST", "/api/rules", {
      list: "expense",
      keyword: "kiosk",
      targetCategoryId: await sub("Food", "Eating out", "expense"),
      position: 14,
    });
    expect(add.statusCode).toBe(200);
    const parking = await byKeyword("parking");
    expect((await call("DELETE", `/api/rules/${parking.id}`, {})).statusCode).toBe(200);
    const fuel = await byKeyword("fuel");
    expect((await call("POST", `/api/rules/${fuel.id}/move`, { position: 3 })).statusCode).toBe(
      200,
    );
    const tools = await byKeyword("tools");
    expect((await call("PATCH", `/api/rules/${tools.id}`, { maaserFlag: false })).statusCode).toBe(
      200,
    );
    expect(await expense()).toEqual(
      [
        "bit",
        "paybox",
        "fuel",
        "card bill",
        "own savings",
        "donation",
        "course",
        "shop x",
        "shop",
        "tools",
        "pharm",
        "market",
        "kiosk",
        "restaurant",
      ].map((k, i) => [i + 1, k]),
    );
    expect(await run("Mystery Kiosk Kappa")).toEqual(["kiosk", "Eating out", false]);
    expect(await run("Parking Iota")).toEqual([null, "default", false]);
    expect(await run("Zeta Tools")).toEqual(["tools", "Tools", false]);

    // Row c: an empty or spaces-only keyword is refused with a message; nothing is stored or audited.
    const before = { rules: (await rules()).length, audit: (await ruleEntries()).length };
    for (const keyword of ["", "   "]) {
      const res = await call("POST", "/api/rules", {
        list: "expense",
        keyword,
        targetCategoryId: toolsId,
      });
      expect(res.statusCode).toBe(400);
      expect(res.json()).toMatchObject({ error: { code: "invalid_keyword" } });
      expect((res.json() as { error: { message: string } }).error.message).toMatch(/empty/);
      const edit = await call("PATCH", `/api/rules/${tools.id}`, { keyword });
      expect(edit.json()).toMatchObject({ error: { code: "invalid_keyword" } });
    }
    expect({ rules: (await rules()).length, audit: (await ruleEntries()).length }).toEqual(before);

    // Row f: the documented limit is 500 characters; 1,000 rules reorder correctly in one transaction.
    const salary = await sub("Work", "Salary", "income");
    const long = (n: number) =>
      call("POST", "/api/rules", {
        list: "income",
        keyword: "k".repeat(n),
        targetCategoryId: salary,
      });
    expect((await long(500)).statusCode).toBe(200);
    expect((await long(501)).json()).toMatchObject({ error: { code: "invalid_keyword" } });
    await db.sql`
      INSERT INTO rule (list, position, keyword, keyword_norm, target_category_id)
      SELECT 'income', 5 + g, 'bulk ' || g, 'bulk ' || g, ${salary} FROM generate_series(1, 995) g`;
    const income = await rules("?list=income");
    expect(income.length).toBe(1000);
    const last = income.at(-1);
    expect(last?.keyword).toBe("bulk 995");
    expect(
      (await call("POST", `/api/rules/${last?.id ?? ""}/move`, { position: 1 })).statusCode,
    ).toBe(200);
    const reordered = await rules("?list=income");
    expect(reordered.map((r) => r.position)).toEqual(Array.from({ length: 1000 }, (_, i) => i + 1));
    expect(reordered.map((r) => r.keyword)).toEqual([
      "bulk 995",
      ...income.slice(0, 999).map((r) => r.keyword),
    ]);
    // Out-of-range positions are refused.
    for (const position of [0, 1001, 2.5]) {
      const res = await call("POST", `/api/rules/${last?.id ?? ""}/move`, { position });
      expect(res.json()).toMatchObject({ error: { code: "invalid_position" } });
    }
  });

  it("TC-RUL-010 FR-RUL-04 the seeded payment-app rules: label, guarded move and delete", async () => {
    // A fresh store.
    const [unclassified] = await db.sql<{ id: string }[]>`
      SELECT id FROM category WHERE reserved_key = 'unclassified'`;
    expect(
      (await rules()).map((r) => [
        r.list,
        r.position,
        r.keyword,
        r.targetCategoryId,
        r.wholeWord,
        r.system,
        r.maaserFlag,
      ]),
    ).toEqual([
      ["expense", 1, "bit", unclassified?.id, true, true, false],
      ["expense", 2, "paybox", unclassified?.id, true, true, false],
    ]);
    await loadCore(db.sql);
    await loadRules();
    const ledger = () => db.sql`SELECT * FROM transaction ORDER BY id`;
    const rowsBefore = await ledger();
    const bit = await byKeyword("bit");
    const paybox = await byKeyword("paybox");
    const fuel = await byKeyword("fuel");

    // Without the confirmation: moving or deleting a system rule, or shifting one, is refused; nothing changes
    // and nothing is audited.
    const auditBefore = (await ruleEntries()).length;
    const refused = [
      await call("POST", `/api/rules/${bit.id}/move`, { position: 3 }),
      await call("DELETE", `/api/rules/${paybox.id}`, {}),
      await call("POST", `/api/rules/${fuel.id}/move`, { position: 1 }),
      await call("POST", "/api/rules", {
        list: "expense",
        keyword: "kiosk",
        targetCategoryId: fuel.targetCategoryId,
        position: 2,
      }),
    ];
    for (const res of refused) {
      expect(res.statusCode).toBe(400);
      expect(res.json()).toMatchObject({ error: { code: "confirmation_required" } });
      expect((res.json() as { error: { message: string } }).error.message).toMatch(/system rule/);
    }
    expect((await expense()).slice(0, 3)).toEqual([
      [1, "bit"],
      [2, "paybox"],
      [3, "card bill"],
    ]);
    expect((await ruleEntries()).length).toBe(auditBefore);

    // With the confirmation: applied exactly and audited with the previous position or rule.
    t.clock.now = new Date(t.clock.now.getTime() + 60_000);
    const moved = await call("POST", `/api/rules/${bit.id}/move`, { position: 3, confirm: true });
    expect(moved.json()).toMatchObject({ position: 3, system: true, wholeWord: true });
    expect((await expense()).slice(0, 3)).toEqual([
      [1, "paybox"],
      [2, "card bill"],
      [3, "bit"],
    ]);
    const back = await call("POST", `/api/rules/${bit.id}/move`, { position: 1, confirm: true });
    expect(back.statusCode).toBe(200);
    expect((await call("DELETE", `/api/rules/${paybox.id}`, { confirm: true })).json()).toEqual({
      deleted: true,
    });
    const entries = await db.sql<
      { entity_id: string; occurred_at: Date; actor: string; changes: unknown }[]
    >`SELECT a.entity_id, a.occurred_at, u.email AS actor, a.changes
      FROM audit_entry a JOIN app_user u ON u.id = a.actor_user_id
      WHERE a.entity_type = 'rule' AND a.action = 'rule.change' AND a.occurred_at = ${t.clock.now}
      ORDER BY a.id`;
    expect(entries.map((e) => [e.entity_id, e.actor])).toEqual([
      [bit.id, OWNER.email],
      [bit.id, OWNER.email],
      [paybox.id, OWNER.email],
    ]);
    expect(entries[0]?.changes).toEqual([{ field: "position", old: 1, new: 3 }]);
    expect(entries[2]?.changes).toEqual(
      expect.arrayContaining([
        { field: "keyword", old: "paybox", new: null },
        { field: "position", old: 2, new: null },
        { field: "match_mode", old: "whole_word", new: null },
        { field: "is_system", old: true, new: null },
      ]),
    );

    // After "paybox" is deleted, "PAYBOX Alpha Market" is classified by "market"; no stored row changed.
    expect(await run("PAYBOX Alpha Market")).toEqual(["market", "Groceries", false]);
    expect(await ledger()).toEqual(rowsBefore);

    // Editing a seeded rule's category, flag or keyword needs no confirmation and keeps label and switch.
    const groceries = await sub("Food", "Groceries", "expense");
    const edited = await call("PATCH", `/api/rules/${bit.id}`, {
      keyword: "BIT",
      targetCategoryId: groceries,
      maaserFlag: true,
    });
    expect(edited.json()).toMatchObject({
      keyword: "BIT",
      targetCategoryId: groceries,
      maaserFlag: true,
      system: true,
      wholeWord: true,
      position: 1,
    });
  });

  it("TC-RUL-033 FR-APR-03 rule edits never rewrite existing rows by themselves", async () => {
    await loadCore(db.sql);
    await loadRules();
    const market = await byKeyword("market");
    // One stored row names the rule that classified it; deleting that rule keeps the row's classification
    // (the reference is cleared, data-model section 2: ON DELETE SET NULL).
    const [c01] = await db.sql<{ id: string }[]>`SELECT id FROM transaction ORDER BY id LIMIT 1`;
    await db.sql`UPDATE transaction SET classified_rule_id = ${market.id} WHERE id = ${c01?.id ?? ""}`;
    await db.sql`UPDATE transaction SET approval_state = 'approved', approved_at = now()
                 WHERE id IN (SELECT t.id FROM transaction t JOIN category c ON c.id = t.category_id
                              WHERE c.kind <> 'unclassified' ORDER BY t.id LIMIT 5)`;
    const ledger = () => db.sql`
      SELECT id, category_id, maaser_flag, classification_source, approval_state, type, is_refund, notes,
             updated_at
      FROM transaction ORDER BY id`;
    const before = await ledger();

    const restaurant = await byKeyword("restaurant");
    const fuel = await byKeyword("fuel");
    const steps = [
      call("PATCH", `/api/rules/${restaurant.id}`, {
        targetCategoryId: await sub("Home", "Maintenance", "expense"),
      }),
      call("POST", `/api/rules/${fuel.id}/move`, { position: 4 }),
      call("DELETE", `/api/rules/${market.id}`, {}),
      call("POST", "/api/rules", {
        list: "expense",
        keyword: "alpha",
        targetCategoryId: await sub("Health", "Pharmacy", "expense"),
        position: 3,
      }),
      call("PATCH", `/api/rules/${fuel.id}`, { wholeWord: true }),
    ];
    for (const step of steps) expect((await step).statusCode).toBe(200);

    expect(await ledger()).toEqual(before);
    const [ref] = await db.sql<{ classified_rule_id: string | null }[]>`
      SELECT classified_rule_id FROM transaction WHERE id = ${c01?.id ?? ""}`;
    expect(ref?.classified_rule_id).toBeNull();
  });

  it("TC-RUL-037 FR-RUL-03 the whole-word switch: per rule, from the next run only", async () => {
    // Rows a to e; row f (import and re-apply) is the next test.
    await loadCore(db.sql);
    await loadRules();
    // Row a: on for the seeds, off for "market"; a new rule starts off.
    const switches = async () =>
      Object.fromEntries((await rules("?list=expense")).map((r) => [r.keyword, r.wholeWord]));
    expect(await switches()).toMatchObject({ bit: true, paybox: true, market: false });
    const created = await call("POST", "/api/rules", {
      list: "expense",
      keyword: "kiosk",
      targetCategoryId: await sub("Food", "Eating out", "expense"),
    });
    const kiosk = created.json() as View;
    expect(kiosk.wholeWord).toBe(false);

    // Row b: switch off, all three kiosk descriptions match.
    for (const d of ["Kiosk Nu", "Mini-kiosk Nu", "Minikiosk Nu"])
      expect(await run(d), d).toEqual(["kiosk", "Eating out", false]);

    // Row c: switch on; hyphen and space are not letters or digits.
    await call("PATCH", `/api/rules/${kiosk.id}`, { wholeWord: true });
    expect(await run("Kiosk Nu")).toEqual(["kiosk", "Eating out", false]);
    expect(await run("Mini-kiosk Nu")).toEqual(["kiosk", "Eating out", false]);
    expect(await run("Minikiosk Nu")).toEqual([null, "default", false]);

    // Row d: switch the seeded "bit" off, then on again.
    const bit = await byKeyword("bit");
    await call("PATCH", `/api/rules/${bit.id}`, { wholeWord: false });
    expect(await run("Orbit Market")).toEqual(["bit", "Unclassified", false]);
    await call("PATCH", `/api/rules/${bit.id}`, { wholeWord: true });
    expect(await run("Orbit Market")).toEqual(["market", "Groceries", false]);

    // Row e: the switch of a rule at position 1 leaves position, category and flag; editing a seeded rule's
    // category keeps its switch.
    await call("POST", `/api/rules/${kiosk.id}/move`, { position: 1, confirm: true });
    const atTop = await byKeyword("kiosk");
    const off = (
      await call("PATCH", `/api/rules/${kiosk.id}`, { wholeWord: false })
    ).json() as View;
    expect([off.position, off.targetCategoryId, off.maaserFlag, off.wholeWord]).toEqual([
      1,
      atTop.targetCategoryId,
      atTop.maaserFlag,
      false,
    ]);
    const paybox = await byKeyword("paybox");
    const retargeted = await call("PATCH", `/api/rules/${paybox.id}`, {
      targetCategoryId: await sub("Food", "Groceries", "expense"),
    });
    expect((retargeted.json() as View).wholeWord).toBe(true);

    // Each switch change is audited with its previous value.
    const kioskEntries = (await ruleEntries()).filter((e) => e.entity_id === kiosk.id);
    expect(kioskEntries.map((e) => e.changes)).toEqual([
      expect.anything(),
      [{ field: "match_mode", old: "substring", new: "whole_word" }],
      [{ field: "position", old: 15, new: 1 }],
      [{ field: "match_mode", old: "whole_word", new: "substring" }],
    ]);
  });

  it("TC-RUL-037 FR-RUL-03 row f: the switch changes no stored row; the next import and a re-apply use it", async () => {
    await loadCore(db.sql);
    await loadRules();
    await db.sql`INSERT INTO account (key, provider_code, display_name) VALUES ('card-f', 'cal', 'card-f')`;
    const importRows = async (rows: string) => {
      const send = (url: string, payload: string, type: string) =>
        t.app.inject({
          method: "POST",
          url,
          headers: { cookie, "x-csrf-token": csrf, "content-type": type },
          payload,
        });
      const csv = `TxnDate,Merchant,ChargeAmount,CardLabel\n${rows}\n`;
      const staged = await send(
        "/api/import/preview?provider=cal&account=card-f&ext=csv",
        csv,
        "application/octet-stream",
      );
      expect(staged.statusCode).toBe(200);
      const token = (staged.json() as { token: string }).token;
      const done = await send("/api/import/commit", JSON.stringify({ token }), "application/json");
      expect(done.statusCode).toBe(200);
    };
    const markets = ["Alpha Market", "Orbit Market", "Supermarket Beta"];
    const stored = (from: string, to: string) =>
      db.sql<{ id: string; description: string; category: string; source: string }[]>`
        SELECT t.id, t.description, c.name AS category, t.classification_source AS source
        FROM transaction t JOIN category c ON c.id = t.category_id
        WHERE t.original_date BETWEEN ${from} AND ${to} ORDER BY t.description`;
    const summary = (rows: { description: string; category: string; source: string }[]) =>
      rows.map((r) => [r.description, r.category, r.source]);

    // The old rows, imported while "market" is a plain substring: all three are Groceries.
    await importRows(
      markets.map((d, i) => `0${i + 3}/11/2025,${d},${i + 1}0.00,CARD-A`).join("\n"),
    );
    const old = await stored("2025-11-01", "2025-11-30");
    expect(summary(old)).toEqual(markets.map((d) => [d, "Groceries", "rule"]));

    // The switch changes no stored row.
    const ledger = () => db.sql`SELECT * FROM transaction ORDER BY id`;
    const before = await ledger();
    const market = await byKeyword("market");
    expect(market.wholeWord).toBe(false);
    expect((await call("PATCH", `/api/rules/${market.id}`, { wholeWord: true })).statusCode).toBe(
      200,
    );
    expect(await ledger()).toEqual(before);

    // New rows: "Alpha Market" and "Orbit Market" match, "Supermarket Beta" does not.
    await importRows(
      markets.map((d, i) => `0${i + 3}/12/2025,${d},${i + 4}0.00,CARD-A`).join("\n"),
    );
    expect(summary(await stored("2025-12-01", "2025-12-31"))).toEqual([
      ["Alpha Market", "Groceries", "rule"],
      ["Orbit Market", "Groceries", "rule"],
      ["Supermarket Beta", "Unclassified", "default"],
    ]);

    // The re-apply to the old unapproved non-manual rows moves "Supermarket Beta" and reports it changed.
    const scope = { kind: "period", from: "2025-11-01", to: "2025-11-30" };
    const preview = await call("POST", "/api/rules/reapply/preview", { scope });
    expect(preview.statusCode).toBe(200);
    const { willChange } = preview.json() as { willChange: number };
    const applied = await call("POST", "/api/rules/reapply", {
      scope,
      confirm: true,
      expectedCount: willChange,
    });
    expect(applied.statusCode).toBe(200);
    const beta = old.find((r) => r.description === "Supermarket Beta")?.id;
    expect(applied.json()).toMatchObject({ changed: 1, changedIds: [beta] });
    expect(summary(await stored("2025-11-01", "2025-11-30"))).toEqual([
      ["Alpha Market", "Groceries", "rule"],
      ["Orbit Market", "Groceries", "rule"],
      ["Supermarket Beta", "Unclassified", "default"],
    ]);
  });

  it("TC-CHR-031 BR-03 D-118 a rule that targets the charity category cannot carry the flag", async () => {
    // The rule half of the case (M3-02); the manual flag on a donation row belongs to the transaction edit.
    await loadCore(db.sql);
    await loadRules();
    const [reserved] = await db.sql<{ id: string }[]>`
      SELECT id FROM category WHERE reserved_key = 'charity'`;
    const donations = await sub("Charity", "Donations", "expense");
    const before = { rules: (await rules()).length, audit: (await ruleEntries()).length };
    for (const target of [reserved?.id ?? "", donations]) {
      const res = await call("POST", "/api/rules", {
        list: "expense",
        keyword: "gift fund",
        targetCategoryId: target,
        maaserFlag: true,
      });
      expect(res.statusCode).toBe(400);
      expect(res.json()).toMatchObject({ error: { code: "charity_flag" } });
      expect((res.json() as { error: { message: string } }).error.message).toMatch(/charity/);
    }
    // Setting the flag on the existing donation rule, or moving a flagged rule onto charity, is refused too.
    const donation = await byKeyword("donation");
    const course = await byKeyword("course");
    expect(course.maaserFlag).toBe(true);
    for (const [id, payload] of [
      [donation.id, { maaserFlag: true }],
      [course.id, { targetCategoryId: donations }],
    ] as const) {
      const res = await call("PATCH", `/api/rules/${id}`, payload);
      expect(res.json()).toMatchObject({ error: { code: "charity_flag" } });
    }
    expect({ rules: (await rules()).length, audit: (await ruleEntries()).length }).toEqual(before);
    expect((await byKeyword("donation")).maaserFlag).toBe(false);
    // The database refuses it too, whatever writes the row.
    await expect(
      db.sql`UPDATE rule SET maaser_flag = true WHERE id = ${donation.id}`,
    ).rejects.toThrow(/charity/);
    // Without the flag, the same rule is accepted.
    const ok = await call("POST", "/api/rules", {
      list: "expense",
      keyword: "gift fund",
      targetCategoryId: donations,
    });
    expect(ok.statusCode).toBe(200);
  });
});
