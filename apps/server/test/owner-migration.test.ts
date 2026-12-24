import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { Sql } from "../src/db/client.js";
import { MIGRATIONS_DIR } from "../src/db/migrate.js";
import { schemaSnapshot } from "../src/db/schema-snapshot.js";
import { releaseStep } from "../src/release/index.js";
import { previousRelease } from "./support/previous-release.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// TC-PRIV-010 (docs/qa/test-cases/audit-security-nfr.md): the release that gives the existing ledger an owner
// (migration 0010, ADR 0023 "Moving the existing data"). Invented data only.
const LEDGER = [
  "account",
  "category",
  "rule",
  "setting",
  "import_batch",
  "transaction",
  "audit_entry",
  "migration_check",
  "migration_acceptance",
] as const;
const OWNER = "owner@example.test";
const SPOUSE = "spouse@example.test";
const backup = async () => undefined;

const dbs: ThrowawayDb[] = [];
afterAll(async () => {
  for (const db of dbs) await db.drop();
});

/** The schema before owners, with a shared ledger of two users. */
async function sharedLedger(): Promise<Sql> {
  const db = await createThrowawayDb({ migrate: false });
  dbs.push(db);
  const { sql } = db;
  await releaseStep(sql, { backup, dir: previousRelease(9) });
  const [owner] = await sql<{ id: string }[]>`
    INSERT INTO app_user (email, google_sub) VALUES (${OWNER}, 'sub-owner-m') RETURNING id`;
  const [spouse] = await sql<{ id: string }[]>`
    INSERT INTO app_user (email, google_sub) VALUES (${SPOUSE}, 'sub-spouse-m') RETURNING id`;
  await sql`INSERT INTO auth_session (user_id, token_hash, csrf_token, created_at, last_seen_at,
      absolute_expires_at, last_signin_at)
    SELECT id, 'hash-' || email, 'csrf', now(), now(), now() + interval '1 day', now() FROM app_user`;
  await sql`UPDATE setting SET value = '750'::jsonb WHERE key = 'extra_percentage_hundredths'`;
  const [food] = await sql<{ id: string }[]>`
    INSERT INTO category (name, kind) VALUES ('Food', 'expense') RETURNING id`;
  const [grocery] = await sql<{ id: string }[]>`
    INSERT INTO category (name, kind, parent_id) VALUES ('Grocery', 'expense', ${food?.id ?? ""}) RETURNING id`;
  const [kiosk] = await sql<{ id: string }[]>`
    INSERT INTO category (name, kind, parent_id) VALUES ('Kiosk', 'expense', ${food?.id ?? ""}) RETURNING id`;
  const [rule] = await sql<{ id: string }[]>`
    INSERT INTO rule (list, position, keyword, keyword_norm, target_category_id, maaser_flag, created_by)
    VALUES ('expense', 3, 'Alpha', 'alpha', ${grocery?.id ?? ""}, true, ${spouse?.id ?? ""}) RETURNING id`;
  const [account] = await sql<{ id: string }[]>`
    INSERT INTO account (key, provider_code, display_name, opening_balance_minor)
    VALUES ('card-a', 'cal', 'Card A', 12345) RETURNING id`;
  const [batch] = await sql<{ id: string }[]>`
    INSERT INTO import_batch (kind, provider_code, file_name, committed_by, report)
    VALUES ('file', 'cal', 'invented.csv', ${spouse?.id ?? ""}, '{"raw":12345678901234567890}'::jsonb) RETURNING id`;
  // Three rows over two months; one approved by the second user, one in a category that is cancelled afterwards.
  const row = async (
    id: string,
    date: string,
    amount: number,
    category: string,
    approved: boolean,
  ) =>
    sql`INSERT INTO transaction (id, content_key, import_batch_id, account_id, original_date, direction,
        amount_minor, type, description, description_norm, category_id, maaser_flag, classification_source,
        classified_rule_id, approval_state, approved_at, approved_by, notes)
      VALUES (${id}, ${id}, ${batch?.id ?? ""}, ${account?.id ?? ""}, ${date}, 'debit', ${amount}, 'expense',
        'Alpha shop', 'alpha shop', ${category}, true, 'rule', ${rule?.id ?? ""},
        ${approved ? "approved" : "unapproved"}, ${approved ? "2026-03-01T08:00:00Z" : null},
        ${approved ? (spouse?.id ?? "") : null}, 'line 1\nline 2')`;
  await row("t1_a", "2026-01-31", 42050, grocery?.id ?? "", true);
  await row("t1_b", "2026-02-01", 9999999999, grocery?.id ?? "", false);
  await row("t1_c", "2026-02-14", 1, kiosk?.id ?? "", true);
  await sql`UPDATE category SET status = 'cancelled', replacement_id = ${grocery?.id ?? ""}, cancelled_at = now(),
      cancelled_by = ${owner?.id ?? ""} WHERE id = ${kiosk?.id ?? ""}`;
  await sql`INSERT INTO audit_entry (occurred_at, actor_user_id, action, entity_type, entity_id, changes)
    SELECT now(), id, 'transaction.note', 'transaction', 't1_a', '[{"field":"notes","old":null,"new":"x"}]'::jsonb
    FROM app_user`;
  await sql`INSERT INTO migration_check (account_id, passed, counts, checked_by, checked_at)
    VALUES (${account?.id ?? ""}, true, '{"matchedById":2}'::jsonb, ${owner?.id ?? ""}, now())`;
  await sql`INSERT INTO migration_acceptance (batch_id, accepted_by, accepted_at)
    VALUES (${batch?.id ?? ""}, ${owner?.id ?? ""}, now())`;
  return sql;
}

/** Every row of every ledger table as text, without the owner and without the two settings that migration 0012 adds. */
async function content(sql: Sql, where = ""): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {};
  for (const table of LEDGER) {
    const rows = await sql.unsafe<{ j: string }[]>(
      `SELECT (to_jsonb(t) - 'owner_id')::text AS j FROM ${table} t ${where} ORDER BY 1`,
    );
    out[table] = rows
      .map((row) => row.j)
      .filter((j) => !/"key": "(charity_tracking|income_counts_for_maaser)"/.test(j));
  }
  return out;
}

/** Charity tracking and the extra percentage per user (D-139). */
const charity = async (sql: Sql) =>
  (
    await sql<{ email: string; tracking: string; extra: number; all: boolean }[]>`
      SELECT u.email, t.value AS tracking, e.value AS extra, i.value AS all FROM app_user u
      JOIN setting i ON i.owner_id = u.id AND i.key = 'income_counts_for_maaser'
      JOIN setting t ON t.owner_id = u.id AND t.key = 'charity_tracking'
      JOIN setting e ON e.owner_id = u.id AND e.key = 'extra_percentage_hundredths' ORDER BY u.email`
  ).map((row) => ({ ...row }));

const totals = (sql: Sql) => sql<{ category: string; month: string; n: number; total: string }[]>`
  SELECT c.name AS category, to_char(t.original_date, 'YYYY-MM') AS month, count(*)::int AS n,
         sum(t.amount_minor)::text AS total
  FROM transaction t JOIN category c ON c.id = t.category_id GROUP BY 1, 2 ORDER BY 1, 2`;

const move = (sql: Sql, settings: Record<string, string>, dir?: string) =>
  releaseStep(sql, { backup, settings, ...(dir === undefined ? {} : { dir }) });
const MAIN = { "cflow.main_user_email": "Owner@Example.test" };
const EXPECTED_TOTALS = [
  { category: "Grocery", month: "2026-01", n: 1, total: "42050" },
  { category: "Grocery", month: "2026-02", n: 1, total: "9999999999" },
  { category: "Kiosk", month: "2026-02", n: 1, total: "1" },
];

describe("the release that gives the existing data an owner", () => {
  it("TC-PRIV-010 NFR-PRIV-01#2 the existing data moves to the named main user and no value changes", async () => {
    const sql = await sharedLedger();
    const before = await content(sql);
    const schema = await schemaSnapshot(sql);
    for (const table of LEDGER) expect(before[table]?.length, table).toBeGreaterThan(0);

    // Rows a to d: without a clear answer nothing is guessed and nothing changes.
    const broken = previousRelease(9, {
      "0010_owner.sql": readFileSync(join(MIGRATIONS_DIR, "0010_owner.sql"), "utf8").replace(
        "-- control-totals:check",
        "UPDATE transaction SET notes = 'changed' WHERE id = 't1_b';",
      ),
    });
    const both = { ...MAIN, "cflow.other_users": "empty-ledger" };
    const refusals: [Record<string, string>, RegExp, string?][] = [
      [{}, /MAIN_USER_EMAIL is required/],
      [{ "cflow.main_user_email": "nobody@example.test" }, /names no active user/],
      [MAIN, /OTHER_USERS is required/],
      [both, /the move changed the rows of transaction, nothing was saved/, broken],
    ];
    for (const [settings, message, dir] of refusals) {
      await expect(move(sql, settings, dir)).rejects.toThrow(message);
      expect(await schemaSnapshot(sql)).toEqual(schema);
      expect(await content(sql)).toEqual(before);
    }

    // Row e: every row belongs to the main user, with the same ids, amounts, categories, approvals and history.
    const [owner] = await sql<{ id: string }[]>`SELECT id FROM app_user WHERE email = ${OWNER}`;
    const [spouse] = await sql<{ id: string }[]>`SELECT id FROM app_user WHERE email = ${SPOUSE}`;
    await move(sql, both);
    expect(await content(sql, `WHERE owner_id = '${owner?.id ?? ""}'`)).toEqual(before);
    expect((await totals(sql)).map((row) => ({ ...row }))).toEqual(EXPECTED_TOTALS);
    // Charity tracking stays on for the main user, with the stored extra percentage and only their own marks; the
    // other one starts anew, is asked, has no extra, and all their income counts.
    expect(await charity(sql)).toEqual([
      { email: OWNER, tracking: "on", extra: 750, all: false },
      { email: SPOUSE, tracking: "ask", extra: 0, all: true },
    ]);
    // The main user manages the others from now on.
    expect(
      (await sql`SELECT email, role FROM app_user ORDER BY email`).map((row) => ({ ...row })),
    ).toEqual([
      { email: OWNER, role: "operator" },
      { email: SPOUSE, role: "member" },
    ]);
    // The other user keeps their access and has an empty data set of their own: starter rows only.
    expect(await sql`SELECT 1 FROM app_user WHERE active`).toHaveLength(2);
    const other = await content(sql, `WHERE owner_id = '${spouse?.id ?? ""}'`);
    expect(Object.fromEntries(LEDGER.map((t) => [t, other[t]?.length]))).toEqual({
      account: 0,
      category: 6,
      rule: 2,
      setting: 5,
      import_batch: 0,
      transaction: 0,
      audit_entry: 0,
      migration_check: 0,
      migration_acceptance: 0,
    });
    // The guards are on: an approved row still changes only by an explicit choice, the trail is append-only.
    await expect(sql`UPDATE transaction SET maaser_flag = false WHERE id = 't1_a'`).rejects.toThrow(
      /explicit choice/,
    );
    await expect(sql`DELETE FROM audit_entry`).rejects.toThrow(/append-only/);
    await expect(sql`UPDATE account SET owner_id = ${spouse?.id ?? ""}`).rejects.toThrow(
      /the owner of a row never changes/,
    );
    // A second release has nothing to do and asks for nothing.
    expect((await move(sql, {})).applied).toEqual([]);

    // Row f: "deactivate" ends the other user's access and sessions, deletes nothing, and is in the audit trail.
    const second = await sharedLedger();
    const [main] = await second<{ id: string }[]>`SELECT id FROM app_user WHERE email = ${OWNER}`;
    const [removed] = await second<
      { id: string }[]
    >`SELECT id FROM app_user WHERE email = ${SPOUSE}`;
    const shared = await content(second);
    // The one new audit entry is declared, so the release accepts it.
    const moved = await move(second, { ...MAIN, "cflow.other_users": "deactivate" });
    expect(moved.after.counts).toEqual({
      ...moved.before.counts,
      audit_entry: (moved.before.counts["audit_entry"] ?? 0) + 1,
      setting: (moved.before.counts["setting"] ?? 0) + 2, // the charity choice and what counts (0012)
    });
    const after = await content(second, `WHERE owner_id = '${main?.id ?? ""}'`);
    expect({ ...after, audit_entry: [] }).toEqual({ ...shared, audit_entry: [] });
    expect(after["audit_entry"]).toEqual(expect.arrayContaining(shared["audit_entry"] ?? []));
    expect(
      (
        await second`SELECT action, entity_id, actor_user_id FROM audit_entry ORDER BY id DESC LIMIT 1`
      )[0],
    ).toEqual({ action: "user.remove", entity_id: removed?.id, actor_user_id: main?.id });
    expect(
      (
        await second`SELECT u.email, u.active, s.revoked_at IS NOT NULL AS ended
          FROM app_user u JOIN auth_session s ON s.user_id = u.id ORDER BY u.email`
      ).map((row) => ({ ...row })),
    ).toEqual([
      { email: OWNER, active: true, ended: false },
      { email: SPOUSE, active: false, ended: true },
    ]);

    // Row g: a database that already ran 0010 on its own still needs a clear answer about who manages the others.
    const third = await createThrowawayDb({ migrate: false });
    dbs.push(third);
    await move(third.sql, {}, previousRelease(10));
    await third.sql`INSERT INTO app_user (email) VALUES (${OWNER}), (${SPOUSE})`;
    await expect(move(third.sql, {})).rejects.toThrow(/MAIN_USER_EMAIL is required/);
    await expect(
      move(third.sql, { "cflow.main_user_email": "nobody@example.test" }),
    ).rejects.toThrow(/names no active user/);
    await third.sql`UPDATE app_user SET active = false WHERE email = ${SPOUSE}`;
    await move(third.sql, {});
    expect(
      (await third.sql`SELECT email FROM app_user WHERE role = 'operator'`).map((row) => ({
        ...row,
      })),
    ).toEqual([{ email: OWNER }]);
  });
});
