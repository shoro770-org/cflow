import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ApprovalPreview, ApprovalResult } from "@cflow/contracts";
import {
  ApprovalError,
  allowApprovedChange,
  previewApprovedChanges,
  resolveIncludeApproved,
} from "../src/approval/index.js";
import { registerApprovalRoutes } from "../src/approval/routes.js";
import { allowEverything } from "../src/command/index.js";
import { deleteRuleById } from "../src/rules/index.js";
import { loadCore } from "./support/ds-core.js";
import { makeApp, signIn, type TestApp } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// Approval (M3-07a, FR-APR-01..06) on DS-CORE (one batch) and DS-APR (a second batch, P1 and P2 approved).
// Expected values come from docs/qa/test-cases/date-approval.md, never from the code under test.
const OWNER = { sub: "sub-owner-307", email: "owner@example.test" };

let mock: MockOidc;
let db: ThrowawayDb;
let t: TestApp;
let core: Map<string, string>;
let apr: Map<string, string>;
let ownerId: string;
let headers: Record<string, string>;

const id = (key: string): string => core.get(key) ?? apr.get(key) ?? "";
const ids = (...keys: string[]): string[] => keys.map(id);

beforeAll(async () => {
  mock = await startMockOidc();
  db = await createThrowawayDb();
  ownerId =
    (
      await db.sql<
        { id: string }[]
      >`INSERT INTO app_user (email) VALUES (${OWNER.email}) RETURNING id`
    )[0]?.id ?? "";
  core = await loadCore(db.sql, ["ds-core-ledger.csv", "ds-apr-ledger.csv"]);
  apr = new Map([...core].filter(([key]) => key.startsWith("P")));
  // DS-APR in a batch of its own, so the batch scope covers P1..P6 only.
  const [aprBatch] = await db.sql<{ id: string }[]>`
    INSERT INTO import_batch (kind, file_name) VALUES ('migration', 'ds-apr-ledger.csv') RETURNING id`;
  await db.sql`UPDATE transaction SET import_batch_id = ${aprBatch?.id ?? ""} WHERE id IN ${db.sql([...apr.values()])}`;
  // DS-APR: P1 and P2 are approved as seeded.
  await db.sql`UPDATE transaction SET approval_state = 'approved', approved_at = now()
               WHERE id IN ${db.sql(ids("P1", "P2"))}`;
  t = await makeApp(db.sql, mock, {}, (app) =>
    registerApprovalRoutes(app, { sql: db.sql, policy: allowEverything, now: () => t.clock.now }),
  );
  const cookie = `__Host-session=${(await signIn(t, mock, OWNER)).sessionToken ?? ""}`;
  const session = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
  headers = {
    cookie,
    "x-csrf-token": (session.json() as { csrfToken: string }).csrfToken,
    origin: "http://app.example.test",
  };
});
afterAll(async () => {
  await t?.app.close();
  await db?.drop();
  await mock?.close();
});

const post = (url: string, payload: object) =>
  t.app.inject({ method: "POST", url, headers, payload });
const stateOf = async (keys: string[]): Promise<Record<string, string>> => {
  const rows = await db.sql<{ id: string; approval_state: string }[]>`
    SELECT id, approval_state FROM transaction WHERE id IN ${db.sql(ids(...keys))}`;
  return Object.fromEntries(
    keys.map((k) => [k, rows.find((r) => r.id === id(k))?.approval_state ?? "missing"]),
  );
};
const auditCount = async (): Promise<number> =>
  Number((await db.sql<{ n: string }[]>`SELECT count(*) AS n FROM audit_entry`)[0]?.n ?? "0");
const invariantBreaks = async (): Promise<number> =>
  Number(
    (
      await db.sql<{ n: string }[]>`
        SELECT count(*) AS n FROM transaction t JOIN category c ON c.id = t.category_id
        WHERE t.approval_state = 'approved' AND c.kind = 'unclassified'`
    )[0]?.n ?? "0",
  );
const batchOf = async (key: string): Promise<string> =>
  (
    await db.sql<
      { b: string }[]
    >`SELECT import_batch_id AS b FROM transaction WHERE id = ${id(key)}`
  )[0]?.b ?? "";

describe("approval", () => {
  it("TC-APR-004 rows a, b, c, e: each scope touches exactly its rows, a period is by original date, bulk needs confirmation and is audited", async () => {
    // Row a: a single row applies at once, without confirmation.
    const single = await post("/api/approval/approve", {
      scope: { kind: "single", id: id("C02") },
    });
    expect(single.statusCode).toBe(200);
    expect(single.json()).toMatchObject({ changed: 1, operationId: null });
    const selection = await post("/api/approval/approve", {
      scope: { kind: "selection", ids: ids("C03", "C04") },
      confirm: true,
    });
    expect((selection.json() as ApprovalResult).changed).toBe(2);
    expect(await stateOf(["C01", "C02", "C03", "C04", "C05"])).toEqual({
      C01: "unapproved",
      C02: "approved",
      C03: "approved",
      C04: "approved",
      C05: "unapproved",
    });

    // Row b: period 2026-03 (original date) is refused without confirmation; nothing changes, no audit.
    const march = { kind: "period", from: "2026-03-01", to: "2026-03-31" };
    const before = await auditCount();
    const refused = await post("/api/approval/approve", { scope: march });
    expect(refused.statusCode).toBe(409);
    expect(refused.json()).toMatchObject({ error: { code: "confirmation_required" } });
    expect(await auditCount()).toBe(before);
    const preview = (
      await post("/api/approval/approve/preview", { scope: march })
    ).json() as ApprovalPreview;
    expect(preview).toMatchObject({ willChange: 7, alreadyInState: 0, dateBasis: "original" });
    expect(preview.skippedUnclassified.map((r) => r.id)).toEqual(ids("C28", "C29"));
    const approved = await post("/api/approval/approve", {
      scope: march,
      confirm: true,
      expectedCount: 7,
    });
    expect(approved.statusCode).toBe(200);
    const result = approved.json() as ApprovalResult;
    expect(result).toMatchObject({ changed: 7, skippedUnclassified: 2 });
    expect(await stateOf(["C22", "C23", "C24", "C25", "C26", "C27", "C28", "C29", "C30"])).toEqual({
      C22: "approved",
      C23: "approved",
      C24: "approved",
      C25: "approved",
      C26: "approved",
      C27: "approved",
      C28: "unapproved",
      C29: "unapproved",
      C30: "approved",
    });

    // Row e: one entry per row with user, time and previous state, plus one summary for the bulk action.
    const entries = await db.sql<
      { entity_type: string; actor_user_id: string; changes: { field: string; old: unknown }[] }[]
    >`SELECT entity_type, actor_user_id, changes FROM audit_entry WHERE operation_id = ${result.operationId}`;
    expect(entries.filter((e) => e.entity_type === "transaction")).toHaveLength(7);
    expect(entries.filter((e) => e.entity_type === "approval")).toHaveLength(1);
    expect(entries.every((e) => e.actor_user_id === ownerId)).toBe(true);
    expect(entries.find((e) => e.entity_type === "transaction")?.changes).toEqual([
      { field: "approval_state", old: "unapproved", new: "approved" },
    ]);

    // Row c: period 2026-04 covers C31, C32, C33 only; C27 (original 2026-03-31, effective 04-01) is not in it.
    await post("/api/approval/unapprove", { scope: march, confirm: true });
    const april = await post("/api/approval/approve", {
      scope: { kind: "period", from: "2026-04-01", to: "2026-04-30" },
      confirm: true,
    });
    expect([...(april.json() as ApprovalResult).changedIds].sort()).toEqual(
      ids("C31", "C32", "C33").sort(),
    );
    expect((await stateOf(["C27"])).C27).toBe("unapproved");

    // Row a: a whole batch (DS-APR) approves its classified rows; P5 (unclassified) is skipped, P1/P2 already are.
    const batch = await post("/api/approval/approve", {
      scope: { kind: "batch", batchId: await batchOf("P1") },
      confirm: true,
    });
    expect(batch.json()).toMatchObject({ changed: 3, alreadyInState: 2, skippedUnclassified: 1 });
    expect(await stateOf(["P3", "P4", "P5", "P6"])).toEqual({
      P3: "approved",
      P4: "approved",
      P5: "unapproved",
      P6: "approved",
    });
    // Row d (scopes): unapprove the batch; the approver is cleared.
    await post("/api/approval/unapprove", {
      scope: { kind: "batch", batchId: await batchOf("P1") },
      confirm: true,
    });
    const [p1] = await db.sql<{ approval_state: string; approved_at: Date | null }[]>`
      SELECT approval_state, approved_at FROM transaction WHERE id = ${id("P1")}`;
    expect(p1).toEqual({ approval_state: "unapproved", approved_at: null });
    expect(await invariantBreaks()).toBe(0);
  });

  it("TC-APR-026 (approve paths): a single unclassified row is refused; approving keeps the manual mark and the effective date", async () => {
    const before = await auditCount();
    for (const key of ["C28", "P5"]) {
      const response = await post("/api/approval/approve", {
        scope: { kind: "single", id: id(key) },
      });
      expect(response.statusCode, key).toBe(409);
      expect(response.json()).toMatchObject({ error: { code: "unclassified" } });
    }
    expect(await auditCount()).toBe(before);
    // A stale preview count refuses the whole request.
    const stale = await post("/api/approval/approve", {
      scope: { kind: "selection", ids: ids("C33", "C27") },
      confirm: true,
      expectedCount: 5,
    });
    expect(stale.json()).toMatchObject({ error: { code: "preview_stale" } });
    await post("/api/approval/approve", {
      scope: { kind: "selection", ids: ids("C33", "C27") },
      confirm: true,
    });
    const rows = await db.sql<
      {
        id: string;
        approval_state: string;
        classification_source: string;
        effective_date: string | null;
      }[]
    >`
      SELECT id, approval_state, classification_source, to_char(effective_date, 'YYYY-MM-DD') AS effective_date
      FROM transaction WHERE id IN ${db.sql(ids("C33", "C27"))} ORDER BY id`;
    expect(rows.find((r) => r.id === id("C33"))).toMatchObject({
      approval_state: "approved",
      classification_source: "manual",
    });
    expect(rows.find((r) => r.id === id("C27"))).toMatchObject({
      approval_state: "approved",
      effective_date: "2026-04-01",
    });
    // An unknown selected id is refused as a whole.
    const unknown = await post("/api/approval/approve", {
      scope: { kind: "selection", ids: [id("C01"), "no-such-row"] },
      confirm: true,
    });
    expect(unknown.statusCode).toBe(404);
    expect(await invariantBreaks()).toBe(0);
  });

  it("TC-APR-007 and TC-EXT-001 (data layer): the guard refuses a category or flag change of an approved row outside an explicit path; deleting a rule still clears its reference", async () => {
    const maintenance =
      (
        await db.sql<{ id: string }[]>`
          INSERT INTO category (name, kind, parent_id)
          SELECT 'Maintenance', 'expense', id FROM category WHERE name = 'Food' AND parent_id IS NULL
          RETURNING id`
      )[0]?.id ?? "";
    await db.sql`UPDATE transaction SET approval_state = 'approved', approved_at = now() WHERE id = ${id("P1")}`;
    const p1 = async () =>
      (
        await db.sql<
          {
            category_id: string;
            maaser_flag: boolean;
            classified_rule_id: string | null;
            approval_state: string;
            notes: string | null;
          }[]
        >`
          SELECT category_id, maaser_flag, classified_rule_id, approval_state, notes FROM transaction WHERE id = ${id("P1")}`
      )[0];
    const seeded = await p1();
    await expect(
      db.sql`UPDATE transaction SET category_id = ${maintenance} WHERE id = ${id("P1")}`,
    ).rejects.toThrow(/explicit choice/);
    await expect(
      db.sql`UPDATE transaction SET maaser_flag = true WHERE id = ${id("P1")}`,
    ).rejects.toThrow(/explicit choice/);
    // Unapproving in the same statement does not open the guard either.
    await expect(
      db.sql`UPDATE transaction SET category_id = ${maintenance}, approval_state = 'unapproved' WHERE id = ${id("P1")}`,
    ).rejects.toThrow(/explicit choice/);
    expect(await p1()).toEqual(seeded);
    // Other fields of an approved row stay writable, and an unapproved row is not guarded.
    await db.sql`UPDATE transaction SET notes = 'checked' WHERE id = ${id("P1")}`;
    await db.sql`UPDATE transaction SET category_id = ${maintenance} WHERE id = ${id("P3")}`;

    // The M3-02 constraint: deleting a rule clears its reference on approved rows and changes nothing else.
    const [rule] = await db.sql<{ id: string }[]>`
      INSERT INTO rule (list, position, keyword, keyword_norm, target_category_id)
      SELECT 'expense', 3, 'market', 'market', category_id FROM transaction WHERE id = ${id("P1")}
      RETURNING id`;
    await db.sql`UPDATE transaction SET classified_rule_id = ${rule?.id ?? ""} WHERE id = ${id("P1")}`;
    await deleteRuleById(
      { sql: db.sql, policy: allowEverything, now: () => new Date() },
      { userId: ownerId },
      { ruleId: rule?.id ?? "" },
    );
    expect(await p1()).toEqual({ ...seeded, notes: "checked", classified_rule_id: null });
  });

  it("TC-APR-010 (guard part): the include-approved path previews the approved rows, needs confirmation and a matching count, and keeps them approved", async () => {
    const maintenance =
      (await db.sql<{ id: string }[]>`SELECT id FROM category WHERE name = 'Maintenance'`)[0]?.id ??
      "";
    const proposals = ["P1", "P2", "P6"].map((key) => ({
      id: id(key),
      categoryId: maintenance,
      maaserFlag: false,
    }));
    await db.sql`UPDATE transaction SET approval_state = 'approved', approved_at = now() WHERE id IN ${db.sql(ids("P1", "P2"))}`;
    const run = (choice: Parameters<typeof resolveIncludeApproved>[2]) =>
      db.sql.begin(async (tx) => {
        const preview = await previewApprovedChanges(tx, proposals);
        const include = await resolveIncludeApproved(tx, preview, choice);
        if (include)
          for (const row of preview.rows)
            await tx`UPDATE transaction SET category_id = ${row.after.categoryId} WHERE id = ${row.id}`;
        return { preview, include };
      });
    // Approved P1 and P2 differ from the proposal; P6 is unapproved and not in the preview.
    const off = await run({});
    expect(off.include).toBe(false);
    expect(off.preview.rows.map((r) => r.id)).toEqual(ids("P1", "P2"));
    await expect(run({ includeApproved: true })).rejects.toBeInstanceOf(ApprovalError);
    await expect(run({ includeApproved: true, confirm: true, expectedCount: 1 })).rejects.toThrow(
      /preview/,
    );
    const on = await run({ includeApproved: true, confirm: true, expectedCount: 2 });
    expect(on.include).toBe(true);
    const rows = await db.sql<{ category_id: string; approval_state: string }[]>`
      SELECT category_id, approval_state FROM transaction WHERE id IN ${db.sql(ids("P1", "P2"))}`;
    expect(rows).toEqual([
      { category_id: maintenance, approval_state: "approved" },
      { category_id: maintenance, approval_state: "approved" },
    ]);
    // The variable ends with its transaction: the next plain update is refused again.
    await db.sql.begin(async (tx) => allowApprovedChange(tx));
    await expect(
      db.sql`UPDATE transaction SET maaser_flag = true WHERE id = ${id("P1")}`,
    ).rejects.toThrow(/explicit choice/);
  });
});
