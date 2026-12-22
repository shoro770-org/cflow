import { strFromU8, unzipSync } from "fflate";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { Sql } from "../src/db/client.js";
import { setOwner } from "../src/db/owner.js";
import { decodeCsv } from "../src/jobs/backup/csv.js";
import { exportFullCopy, OWNED_TABLES, restoreFullCopy } from "../src/jobs/backup/export.js";
import { deleteOwner, restoreOwner } from "../src/jobs/backup/owner-data.js";
import { loadCore } from "./support/ds-core.js";
import { makeApp, signIn } from "./support/harness.js";
import { startMockOidc, type MockOidc } from "./support/mock-oidc.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// One user's own copy, deletion and restore (ADR 0023): TC-BAK-007 and TC-BAK-008 of
// docs/qa/test-cases/audit-security-nfr.md. Invented data only.
const OWNER = { sub: "sub-owner-copy", email: "owner@example.test", name: "CANARY-NAME-One" };
const SPOUSE = { sub: "sub-spouse-copy", email: "spouse@example.test", name: "CANARY-NAME-Two" };
const NOW = new Date("2026-03-01T08:00:00Z");

let mock: MockOidc;
const dbs: ThrowawayDb[] = [];
beforeAll(async () => {
  mock = await startMockOidc();
});
afterAll(async () => {
  await mock.close();
});
afterEach(async () => {
  for (const db of dbs.splice(0)) await db.drop();
});

/** Two users: the owner on DS-CORE, the spouse on DS-APR; the spouse once worked on the owner's data. */
async function twoUsers() {
  const db = await createThrowawayDb();
  dbs.push(db);
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email}), (${SPOUSE.email})`;
  await loadCore(db.sql);
  const t = await makeApp(db.app, mock);
  const enter = async (who: typeof OWNER, ip: string) => {
    const cookie = `__Host-session=${(await signIn(t, mock, who, ip)).sessionToken ?? ""}`;
    const info = await t.app.inject({ method: "GET", url: "/api/session", headers: { cookie } });
    return { id: info.json<{ user: { id: string } }>().user.id, cookie };
  };
  const owner = await enter(OWNER, "10.0.0.1");
  const spouse = await enter(SPOUSE, "10.0.0.2");
  await db.sql.begin(async (tx) => {
    await setOwner(tx, spouse.id);
    await loadCore(tx as unknown as Sql, "ds-apr-ledger.csv");
    await tx`UPDATE transaction SET description = 'CANARY-SHOP', amount_minor = amount_minor
      WHERE owner_id = ${spouse.id}`;
    await tx`UPDATE account SET display_name = 'CANARY-ACCOUNT' WHERE owner_id = ${spouse.id}`;
  });
  await db.sql`UPDATE import_batch SET committed_by = ${spouse.id} WHERE owner_id = ${owner.id}`;
  await db.sql`INSERT INTO gate_record (name, recorded_at, passed) VALUES ('provider_terms', now(), true)`;
  return { db, t, owner, spouse };
}

const tablesOf = (zip: Uint8Array) =>
  new Map(
    Object.entries(unzipSync(zip))
      .filter(([name]) => name.endsWith(".csv"))
      .map(([name, bytes]) => [name.slice(0, -4), decodeCsv(strFromU8(bytes))] as const),
  );

/** Every row of every ledger table of one user, as text. */
async function dataOf(db: ThrowawayDb, ownerId: string, without: string[] = []) {
  const out: Record<string, string[]> = {};
  for (const { name } of OWNED_TABLES) {
    const drop = without.map((column) => ` - '${column}'`).join("");
    const rows = await db.sql.unsafe<{ j: string }[]>(
      `SELECT (to_jsonb(x)${drop})::text AS j FROM "${name}" x WHERE owner_id = '${ownerId}' ORDER BY 1`,
    );
    out[name] = rows.map((row) => row.j);
  }
  return out;
}

describe("the copy and the data of one user", () => {
  it("TC-BAK-007 NFR-PRIV-01#4 the full copy a user downloads holds only their own data and restores by itself", async () => {
    const { db, t, owner, spouse } = await twoUsers();
    const download = async (cookie: string) => {
      const res = await t.app.inject({
        method: "GET",
        url: "/api/backup/download",
        headers: { cookie },
      });
      expect(res.statusCode).toBe(200);
      return new Uint8Array(res.rawPayload);
    };
    const before = await dataOf(db, owner.id);
    const zip = await download(owner.cookie);
    const copy = tablesOf(zip);
    const all = [...copy.values()].flatMap((csv) => csv.rows.flat()).join("\n");
    // Each ledger table: exactly the user's rows.
    for (const { name } of OWNED_TABLES) {
      const csv = copy.get(name);
      expect(csv?.rows.length, name).toBe(before[name]?.length);
      expect(csv?.rows.every((row) => row[csv.columns.indexOf("owner_id")] === owner.id)).toBe(
        true,
      );
    }
    expect(copy.get("transaction")?.rows).toHaveLength(33);
    // Nothing of the other user, except the name under which the owner's own history shows their change.
    for (const secret of ["CANARY-SHOP", "CANARY-ACCOUNT", SPOUSE.email, SPOUSE.sub])
      expect(all, secret).not.toContain(secret);
    expect(copy.get("app_user")?.rows.map((row) => row.slice(0, 6))).toEqual([
      [owner.id, OWNER.email, OWNER.sub, OWNER.name, "operator", "true"],
      [spouse.id, `user-${spouse.id}@removed.invalid`, null, SPOUSE.name, "member", "false"],
    ]);
    expect(copy.get("gate_record")?.rows).toEqual([]);
    // The other user's copy names nobody else at all.
    const theirs = tablesOf(await download(spouse.cookie));
    expect(theirs.get("app_user")?.rows.map((row) => row[0])).toEqual([spouse.id]);
    // The whole database comes only from the role of the backup job.
    const whole = tablesOf(await exportFullCopy(db.backup, NOW));
    expect(whole.get("app_user")?.rows).toHaveLength(2);
    expect(new Set(whole.get("transaction")?.rows.map((row) => row[0]))).toEqual(
      new Set([owner.id, spouse.id]),
    );
    // The user's own copy is a complete backup of their data: it restores into an empty database.
    const target = await createThrowawayDb({ mainUser: false });
    dbs.push(target);
    await restoreFullCopy(target.sql, zip);
    expect(await dataOf(target, owner.id)).toEqual(before);
    await t.app.close();
  });

  it("TC-BAK-008 NFR-PRIV-01#4 one user is deleted and restored without touching anyone else", async () => {
    const { db, t, owner, spouse } = await twoUsers();
    const zip = await exportFullCopy(db.backup, NOW);
    const ownerBefore = await dataOf(db, owner.id);
    const spouseBefore = await dataOf(db, spouse.id);
    // Without the two columns that hold the spouse's user id, which is a new one after the invitation.
    const USERS = ["owner_id", "actor_user_id"];
    const spouseContent = await dataOf(db, spouse.id, USERS);
    await expect(deleteOwner(db.sql, "nobody@example.test")).rejects.toThrow(/No user/);
    await expect(deleteOwner(db.sql, OWNER.email)).rejects.toThrow(/operator cannot be deleted/);

    // Deleted: no row, no session, no name. The owner's history names them, so an empty row stays.
    const result = await deleteOwner(db.sql, SPOUSE.email);
    expect(result.userRow).toBe("anonymized");
    expect(result.rows["transaction"]).toBe(spouseBefore["transaction"]?.length);
    for (const rows of Object.values(await dataOf(db, spouse.id))) expect(rows).toEqual([]);
    const everything = await db.sql<{ j: string }[]>`
      SELECT to_jsonb(u)::text AS j FROM app_user u UNION ALL SELECT to_jsonb(s)::text FROM auth_session s`;
    for (const word of [SPOUSE.email, SPOUSE.sub, SPOUSE.name])
      expect(everything.map((row) => row.j).join("\n")).not.toContain(word);
    const ownerAfter = await dataOf(db, owner.id);
    expect({ ...ownerAfter, audit_entry: [] }).toEqual({ ...ownerBefore, audit_entry: [] });
    expect(ownerAfter["audit_entry"]).toHaveLength((ownerBefore["audit_entry"]?.length ?? 0) + 1);
    // The guards are on again.
    await expect(db.sql`DELETE FROM audit_entry`).rejects.toThrow(/append-only/);
    const off = await db.sql`SELECT 1 FROM pg_trigger WHERE NOT tgisinternal AND tgenabled <> 'O'`;
    expect(off).toHaveLength(0);

    // Restored from the whole backup after a new invitation: the same data under the new user id.
    await expect(restoreOwner(db.sql, zip, SPOUSE.email)).rejects.toThrow(/invite the user first/);
    const [invited] = await db.sql<{ id: string }[]>`
      INSERT INTO app_user (email) VALUES (${SPOUSE.email}) RETURNING id`;
    const counts = await restoreOwner(db.sql, zip, SPOUSE.email);
    expect(counts["transaction"]).toBe(spouseBefore["transaction"]?.length);
    expect(await dataOf(db, invited?.id ?? "", USERS)).toEqual(spouseContent);
    expect(await dataOf(db, owner.id)).toEqual(ownerAfter);
    // They sign in and new audit entries continue the sequence.
    expect((await signIn(t, mock, { ...SPOUSE, sub: "sub-new" }, "10.0.0.5")).location).toBe("/");

    // A user nobody's history names disappears completely.
    await db.sql`INSERT INTO app_user (email) VALUES ('friend@example.test')`;
    expect((await deleteOwner(db.sql, "friend@example.test")).userRow).toBe("deleted");
    expect(await db.sql`SELECT 1 FROM app_user WHERE email = 'friend@example.test'`).toHaveLength(
      0,
    );
    await t.app.close();
  });
});
