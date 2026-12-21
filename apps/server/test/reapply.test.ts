import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ReapplyPreview, ReapplyResult, ReapplyScope } from "@cflow/contracts";
import { LV1_MERCHANTS } from "@cflow/domain";
import { allowEverything, type Actor, type CommandDeps } from "../src/command/index.js";
import { loadSyntheticSeed } from "../src/db/seed/index.js";
import {
  createRule,
  deleteRuleById,
  moveRule,
  RuleError,
  updateRuleFields,
} from "../src/rules/index.js";
import { applyReapply, previewReapply, ReapplyError } from "../src/rules/reapply.js";
import { loadCore } from "./support/ds-core.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// Re-apply of the current rules (M3-06, FR-RUL-09/10, FR-APR-03/04, D-074) on DS-APR, DS-CORE and DS-LV1.
// Expected values come from docs/qa/test-cases/rules.md, date-approval.md and docs/qa/fixtures/README.md,
// never from the code under test. Invented data only.
const OWNER = { sub: "sub-owner-306", email: "owner@example.test" };

interface World {
  db: ThrowawayDb;
  deps: CommandDeps;
  actor: Actor;
  ids: Map<string, string>;
  sub(parent: string, name: string, kind: string): Promise<string>;
}

const worlds: ThrowawayDb[] = [];
afterAll(async () => {
  for (const db of worlds) await db.drop();
});

async function world(load: (db: ThrowawayDb) => Promise<Map<string, string>>): Promise<World> {
  const db = await createThrowawayDb();
  worlds.push(db);
  const [user] = await db.sql<{ id: string }[]>`
    INSERT INTO app_user (email) VALUES (${OWNER.email}) RETURNING id`;
  const deps: CommandDeps = { sql: db.sql, policy: allowEverything, now: () => new Date() };
  const ids = await load(db);
  // The sub category of the fixture names (find or create), as the rules tests do.
  async function sub(parent: string, name: string, kind: string): Promise<string> {
    const [p] = await db.sql<{ id: string }[]>`
      SELECT id FROM category WHERE parent_id IS NULL AND name = ${parent} AND kind = ${kind}`;
    const parentId =
      p?.id ??
      (
        await db.sql<{ id: string }[]>`
          INSERT INTO category (name, kind) VALUES (${parent}, ${kind}) RETURNING id`
      )[0]?.id ??
      "";
    const [s] = await db.sql<{ id: string }[]>`
      SELECT id FROM category WHERE parent_id = ${parentId} AND name = ${name}`;
    return (
      s?.id ??
      (
        await db.sql<{ id: string }[]>`
          INSERT INTO category (name, kind, parent_id) VALUES (${name}, ${kind}, ${parentId}) RETURNING id`
      )[0]?.id ??
      ""
    );
  }
  return { db, deps, actor: { userId: user?.id ?? "" }, ids, sub };
}

const FIXTURES = join(import.meta.dirname, "../../../docs/qa/fixtures");

/** The reference rule set ds-rules.csv in position order; the seeded positions 1 and 2 already exist. */
async function loadRules(w: World): Promise<Map<string, string>> {
  const byKeyword = new Map<string, string>();
  const lines = readFileSync(join(FIXTURES, "ds-rules.csv"), "utf8").trim().split("\n").slice(1);
  for (const line of lines) {
    const [list = "", position = "", keyword = "", parent = "", name = "", flag = "", , whole] =
      line.replace(/\r$/, "").split(",");
    if (list === "expense" && (position === "1" || position === "2")) continue;
    const kind =
      parent === "Transfers" ? "transfer" : parent === "Unclassified" ? "unclassified" : list;
    const rule = await createRule(w.deps, w.actor, {
      list: list as "income" | "expense",
      keyword,
      targetCategoryId: await w.sub(
        parent === "Transfers" ? "Internal transfer" : parent,
        name,
        kind,
      ),
      maaserFlag: flag === "1",
      wholeWord: whole === "1",
    });
    byKeyword.set(`${list}:${keyword}`, rule.id);
  }
  return byKeyword;
}

/** DS-APR (P1, P2 approved) under ds-rules.csv, the expense rule "market" retargeted to Home/Maintenance. */
async function aprWorld(): Promise<World & { groceries: string; maintenance: string }> {
  const w = await world(async (db) => {
    const ids = await loadCore(db.sql, "ds-apr-ledger.csv");
    await db.sql`UPDATE transaction SET approval_state = 'approved', approved_at = now()
                 WHERE id IN ${db.sql([ids.get("P1") ?? "", ids.get("P2") ?? ""])}`;
    return ids;
  });
  const rules = await loadRules(w);
  const groceries = await w.sub("Food", "Groceries", "expense");
  const maintenance = await w.sub("Home", "Maintenance", "expense");
  await updateRuleFields(w.deps, w.actor, {
    ruleId: rules.get("expense:market") ?? "",
    targetCategoryId: maintenance,
  });
  return { ...w, groceries, maintenance };
}

type Snapshot = Map<
  string,
  {
    category_id: string;
    maaser_flag: boolean;
    source: string;
    approval: string;
    notes: string | null;
  }
>;

async function snapshot(w: World): Promise<Snapshot> {
  const rows = await w.db.sql<
    {
      id: string;
      category_id: string;
      maaser_flag: boolean;
      source: string;
      approval: string;
      notes: string | null;
    }[]
  >`SELECT id, category_id, maaser_flag, classification_source AS source, approval_state AS approval, notes
    FROM transaction`;
  return new Map(rows.map(({ id, ...rest }) => [id, rest]));
}

const keysOf = (w: World, ids: readonly string[]): string[] =>
  ids.map((id) => [...w.ids].find(([, v]) => v === id)?.[0] ?? id);

const auditCount = async (w: World): Promise<number> =>
  Number((await w.db.sql<{ n: string }[]>`SELECT count(*) AS n FROM audit_entry`)[0]?.n ?? "0");

describe("re-apply rules", () => {
  let mock: MockOidc;
  let t: TestApp;
  beforeAll(async () => {
    mock = await startMockOidc();
  });
  afterAll(async () => {
    await t?.app.close();
    await mock?.close();
  });

  it("TC-RUL-024 row a and TC-APR-007 (re-apply part): DS-APR preview equals the result; manual and approved rows are skipped and counted once", async () => {
    const w = await aprWorld();
    // The app registers the re-apply routes itself (same database, open policy and the harness clock).
    t = await makeApp(w.db.sql, mock);
    const cookie = `__Host-session=${(await signIn(t, mock, OWNER)).sessionToken ?? ""}`;
    const session = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
    const headers = {
      cookie,
      "x-csrf-token": (session.json() as { csrfToken: string }).csrfToken,
      origin: "http://app.example.test",
    };
    const post = (url: string, payload: object) =>
      t.app.inject({ method: "POST", url, headers, payload });
    const six = {
      kind: "selection",
      ids: ["P1", "P2", "P3", "P4", "P5", "P6"].map((k) => w.ids.get(k)),
    };

    const seeded = await snapshot(w);
    const auditBefore = await auditCount(w);
    const preview = await post("/api/rules/reapply/preview", { scope: six });
    expect(preview.statusCode).toBe(200);
    const p = preview.json() as ReapplyPreview;
    // Preview: 1 would change (P3); unchanged 2 (P5, P6); skipped 3 (P1 approved; P2 manual and approved, once,
    // as manual; P4 manual); the counts add up to 6.
    expect(
      keysOf(
        w,
        p.rows.map((r) => r.id),
      ),
    ).toEqual(["P3"]);
    expect(p.rows[0]).toMatchObject({
      approved: false,
      before: { categoryId: w.groceries, maaserFlag: false },
      after: { categoryId: w.maintenance, maaserFlag: false },
    });
    expect(p).toMatchObject({
      inScope: 6,
      willChange: 1,
      unchanged: 2,
      skippedManual: 2,
      skippedApproved: 1,
      includeApproved: false,
    });
    expect(p.willChange + p.unchanged + p.skippedManual + p.skippedApproved).toBe(6);
    // A preview writes nothing; a confirm without confirmation or with a stale count is refused the same way.
    expect(await snapshot(w)).toEqual(seeded);
    const refused = await post("/api/rules/reapply", { scope: six, expectedCount: 1 });
    expect(refused.statusCode).toBe(409);
    expect(refused.json()).toMatchObject({ error: { code: "confirmation_required" } });
    const stale = await post("/api/rules/reapply", { scope: six, confirm: true, expectedCount: 2 });
    expect(stale.statusCode).toBe(409);
    expect(stale.json()).toMatchObject({ error: { code: "preview_stale" } });
    expect(await snapshot(w)).toEqual(seeded);
    expect(await auditCount(w)).toBe(auditBefore);

    // Confirm: P3 -> Maintenance only; summary changed 1, unchanged 2, skipped 3.
    const done = await post("/api/rules/reapply", { scope: six, confirm: true, expectedCount: 1 });
    expect(done.statusCode).toBe(200);
    const r = done.json() as ReapplyResult;
    expect(r).toMatchObject({ changed: 1, unchanged: 2, skippedManual: 2, skippedApproved: 1 });
    expect(keysOf(w, r.changedIds)).toEqual(["P3"]);
    const after = await snapshot(w);
    for (const [id, row] of after) {
      const key = keysOf(w, [id])[0];
      if (key === "P3") expect(row).toEqual({ ...seeded.get(id), category_id: w.maintenance });
      else expect(row, key).toEqual(seeded.get(id));
    }
    // TC-APR-007: P1 keeps Food/Groceries and stays approved.
    expect(after.get(w.ids.get("P1") ?? "")).toMatchObject({
      category_id: w.groceries,
      approval: "approved",
    });
    // Audit: one entry for P3 with before and after, plus one summary entry sharing the operation id.
    const entries = await w.db.sql<
      { entity_type: string; entity_id: string; changes: unknown; operation_id: string | null }[]
    >`SELECT entity_type, entity_id, changes, operation_id FROM audit_entry
      WHERE action = 'rule.reapply' ORDER BY id`;
    expect(entries.map((e) => [e.entity_type, e.operation_id])).toEqual([
      ["transaction", r.operationId],
      ["rule_reapply", r.operationId],
    ]);
    expect(entries[0]?.entity_id).toBe(w.ids.get("P3"));
    expect(entries[0]?.changes).toEqual([
      { field: "category", old: w.groceries, new: w.maintenance },
    ]);
  });

  it("TC-RUL-024 row b: DS-CORE with rule kiosk, the Unclassified rows: C28 changes, C29 stays (bit first)", async () => {
    const w = await world((db) => loadCore(db.sql));
    const eatingOut = await w.sub("Food", "Eating out", "expense");
    await createRule(w.deps, w.actor, {
      list: "expense",
      keyword: "kiosk",
      targetCategoryId: eatingOut,
    });
    const scope: ReapplyScope = { kind: "unclassified" };
    const p = await previewReapply(w.deps, w.actor, scope);
    expect(
      keysOf(
        w,
        p.rows.map((r) => r.id),
      ),
    ).toEqual(["C28"]);
    expect([p.willChange, p.unchanged, p.skippedManual + p.skippedApproved]).toEqual([1, 1, 0]);
    const r = await applyReapply(w.deps, w.actor, {
      scope,
      confirm: true,
      expectedCount: p.willChange,
    });
    expect([r.changed, r.unchanged, r.skippedManual + r.skippedApproved]).toEqual([1, 1, 0]);
    const after = await snapshot(w);
    expect(after.get(w.ids.get("C28") ?? "")).toMatchObject({
      category_id: eatingOut,
      source: "rule",
    });
    const [unclassified] = await w.db.sql<{ id: string }[]>`
      SELECT id FROM category WHERE reserved_key = 'unclassified'`;
    expect(after.get(w.ids.get("C29") ?? "")?.category_id).toBe(unclassified?.id);
  });

  it("TC-APR-007 (re-apply part): with include approved, an approved row the rules would make Unclassified is skipped, never changed or failed", async () => {
    const w = await world((db) => loadCore(db.sql));
    // C06 is rule-classified; an approved row whose description now hits the system rule "bit" (Unclassified).
    await w.db
      .sql`UPDATE transaction SET description = 'bit payment Xy', approval_state = 'approved',
                   approved_at = now() WHERE id = ${w.ids.get("C06") ?? ""}`;
    const before = (await snapshot(w)).get(w.ids.get("C06") ?? "");
    const scope: ReapplyScope = { kind: "selection", ids: [w.ids.get("C06") ?? ""] };
    const p = await previewReapply(w.deps, w.actor, scope, true);
    expect([p.willChange, p.skippedApproved]).toEqual([0, 1]);
    const r = await applyReapply(w.deps, w.actor, {
      scope,
      includeApproved: true,
      confirm: true,
      expectedCount: 0,
      expectedApprovedCount: 0,
    });
    expect([r.changed, r.skippedApproved]).toEqual([0, 1]);
    expect((await snapshot(w)).get(w.ids.get("C06") ?? "")).toEqual(before);
  });

  it("TC-APR-010 (re-apply part): include approved previews P3 and P1 before and after, a cancel changes nothing, the confirm changes exactly those and P1 stays approved", async () => {
    const w = await aprWorld();
    const scope: ReapplyScope = { kind: "all" };
    const seeded = await snapshot(w);

    // Without the option the preview still tells how many approved rows the option adds (P1).
    const off = await previewReapply(w.deps, w.actor, scope);
    expect(
      keysOf(
        w,
        off.approved.rows.map((r) => r.id),
      ),
    ).toEqual(["P1"]);

    const p = await previewReapply(w.deps, w.actor, scope, true);
    expect(
      keysOf(
        w,
        p.rows.map((r) => r.id),
      ).sort(),
    ).toEqual(["P1", "P3"]);
    for (const row of p.rows)
      expect(row).toMatchObject({
        before: { categoryId: w.groceries },
        after: { categoryId: w.maintenance },
      });
    expect(p.rows.find((r) => r.id === w.ids.get("P1"))?.approved).toBe(true);
    // P2 and P4 manual not changed; P5 and P6 unchanged.
    expect(p).toMatchObject({ willChange: 2, unchanged: 2, skippedManual: 2, skippedApproved: 0 });
    expect(p.approved.count).toBe(1);

    // Cancel at the preview: a confirm that is not confirmed, or lacks the approved count, changes nothing.
    await expect(
      applyReapply(w.deps, w.actor, { scope, includeApproved: true, expectedCount: 2 }),
    ).rejects.toMatchObject({ code: "confirmation_required" });
    await expect(
      applyReapply(w.deps, w.actor, {
        scope,
        includeApproved: true,
        confirm: true,
        expectedCount: 2,
      }),
    ).rejects.toBeInstanceOf(ReapplyError);
    expect(await snapshot(w)).toEqual(seeded);

    const r = await applyReapply(w.deps, w.actor, {
      scope,
      includeApproved: true,
      confirm: true,
      expectedCount: p.willChange,
      expectedApprovedCount: p.approved.count,
    });
    expect(keysOf(w, r.changedIds).sort()).toEqual(["P1", "P3"]);
    const after = await snapshot(w);
    expect(after.get(w.ids.get("P1") ?? "")).toMatchObject({
      category_id: w.maintenance,
      approval: "approved",
    });
    const audited = await w.db.sql<{ entity_id: string; changes: unknown }[]>`
      SELECT entity_id, changes FROM audit_entry
      WHERE action = 'rule.reapply' AND entity_type = 'transaction' ORDER BY entity_id`;
    expect(
      keysOf(
        w,
        audited.map((a) => a.entity_id),
      ).sort(),
    ).toEqual(["P1", "P3"]);
    for (const a of audited)
      expect(a.changes).toEqual([{ field: "category", old: w.groceries, new: w.maintenance }]);
  });

  it("TC-RUL-024 row c and TC-APR-007 (re-apply part): on DS-LV1 the preview's rows equal the rows changed, and no manual or (without the option) approved row changes", async () => {
    const w = await world(async (db) => {
      await loadSyntheticSeed(db.sql, 5000);
      // The seed approves every classified row; the case wants 30% approved, then one in ten of the rest manual.
      await db.sql`UPDATE transaction SET approval_state = 'unapproved'`;
      await db.sql`UPDATE transaction SET approval_state = 'approved', approved_at = now()
        WHERE id IN (SELECT t.id FROM transaction t JOIN category c ON c.id = t.category_id
                     WHERE c.kind <> 'unclassified' ORDER BY md5(t.id) LIMIT 1500)`;
      await db.sql`UPDATE transaction SET classification_source = 'manual'
        WHERE id IN (SELECT id FROM transaction WHERE approval_state = 'unapproved'
                     ORDER BY md5(id || 'm') LIMIT 350)`;
      return new Map();
    });
    const targets = (
      await w.db.sql<{ id: string }[]>`
        SELECT id FROM category WHERE kind = 'expense' AND parent_id IS NOT NULL
          AND reserved_key IS NULL ORDER BY name`
    ).map((c) => c.id);
    const words = [...new Set(LV1_MERCHANTS.flatMap((m) => m.toLowerCase().split(" ")))].sort();
    const dates = (
      await w.db.sql<{ d: string }[]>`
        SELECT DISTINCT to_char(original_date, 'YYYY-MM-DD') AS d FROM transaction ORDER BY d`
    ).map((r) => r.d);

    // Recorded seed (lean-testing: a failing seed is pinned as a vector row).
    let state = 0x5eed306;
    const rand = (n: number): number => {
      state = (state + 0x6d2b79f5) | 0;
      let x = Math.imul(state ^ (state >>> 15), 1 | state);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return (((x ^ (x >>> 14)) >>> 0) % n) | 0;
    };
    const pick = <T>(list: readonly T[]): T => list[rand(list.length)] as T;

    async function randomEdit(): Promise<void> {
      const rules = await w.db.sql<{ id: string; position: number }[]>`
        SELECT id, position FROM rule WHERE list = 'expense' AND NOT is_system ORDER BY position`;
      const op = rules.length < 3 ? 0 : rand(5);
      const rule = rules.length > 0 ? pick(rules) : undefined;
      try {
        if (op === 0 || rule === undefined)
          await createRule(w.deps, w.actor, {
            list: "expense",
            keyword: pick(words),
            targetCategoryId: pick(targets),
            maaserFlag: rand(4) === 0,
            wholeWord: rand(2) === 0,
          });
        else if (op === 1)
          await updateRuleFields(w.deps, w.actor, {
            ruleId: rule.id,
            targetCategoryId: pick(targets),
          });
        else if (op === 2)
          await updateRuleFields(w.deps, w.actor, { ruleId: rule.id, maaserFlag: rand(2) === 0 });
        else if (op === 3)
          await moveRule(w.deps, w.actor, {
            ruleId: rule.id,
            position: 3 + rand(rules.length),
          });
        else await deleteRuleById(w.deps, w.actor, { ruleId: rule.id, confirm: true });
      } catch (error) {
        if (!(error instanceof RuleError)) throw error;
      }
    }

    for (let i = 0; i < 12; i++) await randomEdit();
    // Not vacuous: the runs change unapproved rows, and approved ones when the option is on.
    let changedTotal = 0;
    let approvedChanged = 0;
    for (let run = 0; run < 100; run++) {
      await randomEdit();
      const includeApproved = rand(4) === 0;
      const scopes: ReapplyScope[] = [{ kind: "all" }, { kind: "unclassified" }];
      const [a, b] = [pick(dates), pick(dates)].sort() as [string, string];
      scopes.push({ kind: "period", from: a, to: b });
      const scope = pick(scopes);
      const before = await snapshot(w);
      const p = await previewReapply(w.deps, w.actor, scope, includeApproved);
      const r = await applyReapply(w.deps, w.actor, {
        scope,
        includeApproved,
        confirm: true,
        expectedCount: p.willChange,
        expectedApprovedCount: p.approved.count,
      });
      const after = await snapshot(w);
      const changed = [...after]
        .filter(([id, row]) => {
          const old = before.get(id);
          return old?.category_id !== row.category_id || old.maaser_flag !== row.maaser_flag;
        })
        .map(([id, row]) => ({ id, categoryId: row.category_id, maaserFlag: row.maaser_flag }));
      const listed = p.rows.map((row) => ({ id: row.id, ...row.after }));
      const byId = (x: { id: string }, y: { id: string }) => (x.id < y.id ? -1 : 1);
      expect(changed.sort(byId), `run ${run}`).toEqual(listed.sort(byId));
      expect(r.changed, `run ${run}`).toBe(p.willChange);
      changedTotal += changed.length;
      for (const { id } of changed) {
        if (before.get(id)?.approval === "approved") approvedChanged += 1;
        expect(before.get(id)?.source, `run ${run}`).not.toBe("manual");
        if (!includeApproved) expect(before.get(id)?.approval, `run ${run}`).toBe("unapproved");
        // The approval state and the notes never change.
        expect(after.get(id)?.approval).toBe(before.get(id)?.approval);
        expect(after.get(id)?.notes).toBe(before.get(id)?.notes);
      }
    }
    expect(changedTotal).toBeGreaterThan(approvedChanged);
    expect(approvedChanged).toBeGreaterThan(0);
  }, 300_000);
});
