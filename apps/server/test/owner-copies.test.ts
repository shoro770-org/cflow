import { createHash } from "node:crypto";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import postgres from "postgres";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { Sql } from "../src/db/client.js";
import { setOwner } from "../src/db/owner.js";
import { decodeCsv, encodeCsv } from "../src/jobs/backup/csv.js";
import {
  exportFullCopy,
  OWNED_TABLES,
  restoreFullCopy,
  type Manifest,
} from "../src/jobs/backup/export.js";
import { safeMessage } from "../src/jobs/backup/operator-command.js";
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
const CANARY_MINOR = "765432109";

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
async function twoUsers(serverPool: (db: ThrowawayDb) => Sql = (db) => db.app) {
  const db = await createThrowawayDb();
  dbs.push(db);
  await db.sql`INSERT INTO app_user (email) VALUES (${OWNER.email}), (${SPOUSE.email})`;
  await loadCore(db.sql);
  const t = await makeApp(serverPool(db), mock);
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
    await tx`UPDATE transaction SET description = 'CANARY-SHOP' WHERE owner_id = ${spouse.id}`;
    await tx`INSERT INTO transaction
      SELECT (jsonb_populate_record(x, jsonb_build_object('id', 'canary', 'content_key', 'canary',
        'amount_minor', ${CANARY_MINOR}::text))).*
      FROM transaction x WHERE owner_id = ${spouse.id} ORDER BY id LIMIT 1`;
    await tx`UPDATE account SET display_name = 'CANARY-ACCOUNT' WHERE owner_id = ${spouse.id}`;
    // A trail of more than ten entries, the last one pointing at the first (a value restored from the history).
    for (let n = 1; n <= 12; n++)
      await tx`INSERT INTO audit_entry (occurred_at, actor_user_id, action, entity_type, entity_id)
        VALUES (now(), ${spouse.id}, 'transaction.note', 'transaction', ${`note-${n}`})`;
    await tx`INSERT INTO audit_entry (occurred_at, actor_user_id, action, entity_type, entity_id, details)
      SELECT now(), ${spouse.id}, 'transaction.restore', 'transaction', entity_id,
        jsonb_build_object('restoredFrom', id::text)
      FROM audit_entry WHERE owner_id = ${spouse.id} AND entity_id = 'note-1'`;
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

/** The copy as someone else could hand it over: other content, and checksums that fit it. */
function alter(
  zip: Uint8Array,
  change: (copy: ReturnType<typeof tablesOf>) => void,
  manifestChange: Partial<Manifest> = {},
): Uint8Array {
  const files = unzipSync(zip);
  const manifest = JSON.parse(strFromU8(files["manifest.json"] ?? new Uint8Array())) as Manifest;
  const copy = tablesOf(zip);
  change(copy);
  for (const [name, { columns, rows }] of copy) {
    const csv = encodeCsv(columns, rows);
    files[`${name}.csv`] = strToU8(csv);
    const sha256 = createHash("sha256").update(csv).digest("hex");
    manifest.tables[name] = { rows: rows.length, sha256 };
  }
  files["manifest.json"] = strToU8(JSON.stringify({ ...manifest, ...manifestChange }));
  return zipSync(files);
}

/** Keeps the users and the providers of a copy and drops every ledger row. */
const notLedger = (csv: { columns: string[] }) => () => !csv.columns.includes("owner_id");

/** The audit trail of one user in its order; an entry that points at another one names what it points at. */
async function trailOf(db: ThrowawayDb, ownerId: string): Promise<string[]> {
  const rows = await db.sql<{ line: string }[]>`
    SELECT a.action || ' ' || a.entity_id || coalesce(' from ' || b.entity_id, '') AS line
    FROM audit_entry a LEFT JOIN audit_entry b
      ON b.owner_id = a.owner_id AND b.id::text = a.details ->> 'restoredFrom'
    WHERE a.owner_id = ${ownerId} ORDER BY a.id`;
  return rows.map((row) => row.line);
}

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
    // The server has ONE database connection here: a download that needed a second one would never answer.
    const pools: Sql[] = [];
    const { db, t, owner, spouse } = await twoUsers((created) => {
      const types = { bigint: postgres.BigInt };
      const one = postgres(created.appUrl, { max: 1, onnotice: () => undefined, types });
      pools.push(one);
      return one;
    });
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
    for (const secret of ["CANARY-SHOP", "CANARY-ACCOUNT", CANARY_MINOR, SPOUSE.email, SPOUSE.sub])
      expect(all, secret).not.toContain(secret);
    expect(copy.get("app_user")?.rows.map((row) => row.slice(0, 6))).toEqual([
      [owner.id, OWNER.email, OWNER.sub, OWNER.name, "operator", "true"],
      [spouse.id, `user-${spouse.id}@removed.invalid`, null, SPOUSE.name, "member", "false"],
    ]);
    expect(copy.get("gate_record")?.rows).toEqual([]);
    // The other user's copy names nobody else at all.
    const theirs = tablesOf(await download(spouse.cookie));
    expect(theirs.get("app_user")?.rows.map((row) => row[0])).toEqual([spouse.id]);
    // One copy at a time per user: it is built whole in memory.
    const url = "/api/backup/download";
    const two = await Promise.all(
      [1, 2].map(() => t.app.inject({ method: "GET", url, headers: { cookie: owner.cookie } })),
    );
    expect(two.map((res) => res.statusCode).sort()).toEqual([200, 429]);
    // The columns that name a user, which the copy and the restore rely on, are the ones the database knows.
    const references = await db.sql<{ name: string }[]>`
      SELECT c.conrelid::regclass || '.' || a.attname AS name FROM pg_constraint c
      JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
      WHERE c.contype = 'f' AND c.confrelid = 'app_user'::regclass AND a.attname <> 'owner_id'
        AND c.conrelid <> 'auth_session'::regclass`;
    expect(references.map((row) => row.name.replaceAll('"', "")).sort()).toEqual(
      OWNED_TABLES.flatMap((table) =>
        (table.userColumns ?? []).map((column) => `${table.name}.${column}`),
      ).sort(),
    );
    // The whole database comes only from the role of the backup job.
    const whole = tablesOf(await exportFullCopy(db.backup, NOW));
    expect(whole.get("app_user")?.rows).toHaveLength(2);
    expect(new Set(whole.get("transaction")?.rows.map((row) => row[0]))).toEqual(
      new Set([owner.id, spouse.id]),
    );
    // The user's own copy is a complete backup of their data: it restores into an empty database.
    const target = await createThrowawayDb({ mainUser: false });
    dbs.push(target);
    // Only when the operator says that everyone else will be missing.
    await expect(restoreFullCopy(target.sql, zip)).rejects.toThrow(/holds ONE user/);
    await restoreFullCopy(target.sql, zip, { oneUser: true });
    expect(await dataOf(target, owner.id)).toEqual(before);
    await t.app.close();
    await Promise.all(pools.map((pool) => pool.end()));
  });

  // The vector rows of TC-BAK-008. Without the columns that hold a user id: the user gets a new one with the
  // invitation. The audit trail is compared by `trailOf`, because its numbers are new as well.
  const USERS = ["owner_id", "actor_user_id"];
  const ledgerOf = async (
    db: ThrowawayDb,
    ownerId: string,
  ): Promise<Record<string, string[]> & { audit_entry: string[] }> => ({
    ...(await dataOf(db, ownerId, USERS)),
    audit_entry: await trailOf(db, ownerId),
  });
  const invite = async (db: ThrowawayDb) =>
    (
      await db.sql<{ id: string }[]>`
        INSERT INTO app_user (email) VALUES (${SPOUSE.email}) RETURNING id`
    )[0]?.id ?? "";
  const remove = (db: ThrowawayDb) =>
    db.sql`UPDATE app_user SET active = false WHERE email = ${SPOUSE.email}`;
  const guardsAreOn = async (db: ThrowawayDb) => {
    await expect(db.sql`DELETE FROM audit_entry`).rejects.toThrow(/append-only/);
    const off = await db.sql`SELECT 1 FROM pg_trigger WHERE NOT tgisinternal AND tgenabled <> 'O'`;
    expect(off).toHaveLength(0);
  };

  it("TC-BAK-008 NFR-PRIV-01#4 (a) one user is deleted and restored without touching anyone else", async () => {
    const { db, t, owner, spouse } = await twoUsers();
    const zip = await exportFullCopy(db.backup, NOW);
    const ownerBefore = await dataOf(db, owner.id);
    const spouseBefore = await ledgerOf(db, spouse.id);
    await expect(deleteOwner(db.sql, "nobody@example.test")).rejects.toThrow(/No user/);
    await expect(deleteOwner(db.sql, OWNER.email)).rejects.toThrow(/operator cannot be deleted/);
    await expect(deleteOwner(db.sql, SPOUSE.email)).rejects.toThrow(/the user is active/);
    expect(await ledgerOf(db, spouse.id)).toEqual(spouseBefore);

    // Deleted: no row, no session, no name. The owner's history names them, so an empty row stays.
    await remove(db);
    const result = await deleteOwner(db.sql, SPOUSE.email);
    expect(result).toMatchObject({ userId: spouse.id, userRow: "anonymized", rowsLeft: 0 });
    expect(result.rows["transaction"]).toBe(spouseBefore["transaction"]?.length);
    for (const rows of Object.values(await dataOf(db, spouse.id))) expect(rows).toEqual([]);
    expect(await db.sql`SELECT 1 FROM auth_session WHERE user_id = ${spouse.id}`).toHaveLength(0);
    expect(await db.sql`SELECT 1 FROM auth_session WHERE user_id = ${owner.id}`).toHaveLength(1);
    const everything = await db.sql<{ j: string }[]>`SELECT to_jsonb(u)::text AS j FROM app_user u`;
    for (const word of [SPOUSE.email, SPOUSE.sub, SPOUSE.name])
      expect(everything.map((row) => row.j).join("\n")).not.toContain(word);
    const ownerAfter = await dataOf(db, owner.id);
    expect({ ...ownerAfter, audit_entry: [] }).toEqual({ ...ownerBefore, audit_entry: [] });
    expect(ownerAfter["audit_entry"]).toHaveLength((ownerBefore["audit_entry"]?.length ?? 0) + 1);
    await guardsAreOn(db);

    // Restored from the whole backup after a new invitation: the same data under the new user id.
    await expect(restoreOwner(db.sql, zip, SPOUSE.email)).rejects.toThrow(/invite the user first/);
    const invited = await invite(db);
    const { restored } = await restoreOwner(db.sql, zip, SPOUSE.email);
    expect(restored["transaction"]).toBe(spouseBefore["transaction"]?.length);
    const { audit_entry: trail, ...ledger } = await ledgerOf(db, invited);
    const { audit_entry: trailBefore, ...ledgerBefore } = spouseBefore;
    expect(ledger).toEqual(ledgerBefore);
    expect(trail).toEqual([...trailBefore, `user.restore ${invited}`]);
    // The operator's rows are equal, plus the entry that says so.
    const ownerLast = await dataOf(db, owner.id);
    expect({ ...ownerLast, audit_entry: [] }).toEqual({ ...ownerAfter, audit_entry: [] });
    expect((await trailOf(db, owner.id)).slice(-2)).toEqual([
      `user.remove ${spouse.id}`,
      `user.restore ${invited}`,
    ]);
    // They sign in and new audit entries continue the sequence.
    expect((await signIn(t, mock, { ...SPOUSE, sub: "sub-new" }, "10.0.0.5")).location).toBe("/");

    // A user nobody's history names disappears completely.
    await db.sql`INSERT INTO app_user (email, active) VALUES ('friend@example.test', false)`;
    expect((await deleteOwner(db.sql, "friend@example.test")).userRow).toBe("deleted");
    expect(await db.sql`SELECT 1 FROM app_user WHERE email = 'friend@example.test'`).toHaveLength(
      0,
    );

    // The older backup brings the deleted user back; the id that was written down deletes them again, before the
    // application runs on that database.
    const older = await createThrowawayDb({ mainUser: false });
    dbs.push(older);
    await restoreFullCopy(older.sql, zip);
    expect((await dataOf(older, spouse.id))["transaction"]?.length).toBeGreaterThan(0);
    await deleteOwner(older.sql, spouse.id, { notInUse: true });
    for (const rows of Object.values(await dataOf(older, spouse.id))) expect(rows).toEqual([]);
    await t.app.close();
  });

  it("TC-BAK-008 NFR-PRIV-01#4 (b) after a loss of the database each user comes back from their own copy", async () => {
    const lost = await twoUsers();
    const ownerCopy = await exportFullCopy(lost.db.app, NOW, lost.owner.id);
    const spouseCopy = await exportFullCopy(lost.db.app, NOW, lost.spouse.id);
    const before = await ledgerOf(lost.db, lost.spouse.id);
    await lost.t.app.close();

    // The operator first, in a new database. Signing in and inviting take the next audit numbers, which are the
    // old ones of the other user.
    const db = await createThrowawayDb({ mainUser: false });
    dbs.push(db);
    await restoreFullCopy(db.sql, ownerCopy, { oneUser: true });
    const t = await makeApp(db.app, mock);
    await signIn(t, mock, OWNER, "10.0.0.1");
    const invited = await invite(db);
    const ownerBefore = await dataOf(db, lost.owner.id);
    await restoreOwner(db.sql, spouseCopy, SPOUSE.email);
    const { audit_entry: trail, ...ledger } = await ledgerOf(db, invited);
    const { audit_entry: trailBefore, ...ledgerBefore } = before;
    expect(ledger).toEqual(ledgerBefore);
    // The entries keep their order (nine comes before ten), and one that points at another still does.
    expect(trailBefore).toHaveLength(14);
    expect(trailBefore.at(-1)).toBe("transaction.restore note-1 from note-1");
    expect(trail).toEqual([...trailBefore, `user.restore ${invited}`]);
    const ownerAfter = await dataOf(db, lost.owner.id);
    expect({ ...ownerAfter, audit_entry: [] }).toEqual({ ...ownerBefore, audit_entry: [] });

    // They work on; a second restore says what it would replace, changes nothing, and goes on only when told to.
    await signIn(t, mock, { ...SPOUSE, sub: "sub-new" }, "10.0.0.2");
    await db.sql`UPDATE account SET display_name = 'newer' WHERE owner_id = ${invited}`;
    const newer = await dataOf(db, invited);
    const refusal = restoreOwner(db.sql, spouseCopy, SPOUSE.email);
    await expect(refusal).rejects.toThrow(
      /"audit_entry":16.*2026-03-01T08.*"audit_entry":14.*--yes/,
    );
    expect(await dataOf(db, invited)).toEqual(newer);
    await restoreOwner(db.sql, spouseCopy, SPOUSE.email, { replace: true });
    expect((await ledgerOf(db, invited))["account"]).toEqual(before["account"]);
    const entries = await db.sql<{ owner_id: string; actor_user_id: string; details: object }[]>`
      SELECT DISTINCT ON (owner_id) owner_id, actor_user_id, details FROM audit_entry
      WHERE action = 'user.restore' ORDER BY owner_id, id DESC`;
    const detailsOf = (id: string) => entries.find((entry) => entry.owner_id === id);
    const source = {
      by: "operator command",
      copyCreatedAt: NOW.toISOString(),
      copyScope: "one-user",
    };
    expect(detailsOf(lost.owner.id)?.details).toEqual(source);
    expect(detailsOf(invited)).toMatchObject({
      actor_user_id: lost.owner.id,
      details: { ...source, replaced: { audit_entry: 16 }, restored: { audit_entry: 14 } },
    });
    expect((await signIn(t, mock, { ...SPOUSE, sub: "sub-new" }, "10.0.0.2")).location).toBe("/");
    await guardsAreOn(db);
    await t.app.close();
  });

  it("TC-BAK-008 NFR-PRIV-01#4 (c) a damaged or altered copy changes nothing outside the user's own data", async () => {
    const { db, t, owner, spouse } = await twoUsers();
    const zip = await exportFullCopy(db.app, NOW, spouse.id);
    const before = { owner: await dataOf(db, owner.id), spouse: await dataOf(db, spouse.id) };
    const restore = (copy: Uint8Array) =>
      restoreOwner(db.sql, copy, SPOUSE.email, { replace: true });
    const set = (table: string, column: string, value: string, row = 0) =>
      alter(zip, (copy) => {
        const csv = copy.get(table);
        const cells = csv?.rows[row];
        if (csv !== undefined && cells !== undefined) cells[csv.columns.indexOf(column)] = value;
      });
    const damaged = { ...unzipSync(zip), "account.csv": strToU8("x") };
    const refused: [string, Uint8Array, RegExp][] = [
      ["not a copy", strToU8("x"), /not a full copy/],
      ["a wrong checksum", zipSync(damaged), /account.csv does not match its checksum/],
      [
        "an older format",
        alter(zip, () => undefined, { version: 2 }),
        /A copy from before the owner/,
      ],
      [
        "no reserved categories",
        alter(zip, (copy) => copy.forEach((csv) => (csv.rows = csv.rows.filter(notLedger(csv))))),
        /lacks a reserved category/,
      ],
      // Rows of nearly every table are in by then: everything goes back.
      ["a row that breaks a rule", set("transaction", "amount_minor", "-1", 5), /check constraint/],
      // The JSON columns go into the statement as text: this one would end the value and name another owner.
      [
        "an owner hidden in a value",
        set("setting", "value", `1,"owner_id":"${owner.id}","key":"smuggled"`),
        /setting.csv holds a broken value/,
      ],
    ];
    for (const [name, copy, message] of refused) {
      const error = await restore(copy).then(
        () => undefined,
        (reason: unknown) => reason,
      );
      expect(String(error), name).toMatch(message);
      // What the command prints holds no text and no amount of the row.
      expect(safeMessage(error), name).not.toMatch(/CANARY|Failing row|-1/);
      expect(await dataOf(db, owner.id), name).toEqual(before.owner);
      expect(await dataOf(db, spouse.id), name).toEqual(before.spouse);
      await guardsAreOn(db);
    }
    const broken = await restore(refused[4]?.[1] ?? zip).catch(safeMessage);
    expect(broken).toMatch(/^error 23514, table transaction, rule \w+$/);

    // The highest possible number in the trail, and an author nobody knows: accepted, and harmless to the others.
    const stranger = "00000000-0000-4000-8000-0000000000ff";
    await restore(set("audit_entry", "id", "9223372036854775807"));
    await restore(set("audit_entry", "actor_user_id", stranger));
    const { audit_entry: ownerTrail, ...ownerLedger } = await dataOf(db, owner.id);
    expect({ ...ownerLedger, audit_entry: before.owner["audit_entry"] }).toEqual(before.owner);
    expect(ownerTrail).toHaveLength((before.owner["audit_entry"]?.length ?? 0) + 2);
    const [row] = await db.sql<{ email: string; active: boolean }[]>`
      SELECT email, active FROM app_user WHERE id = ${stranger}`;
    expect(row).toEqual({ email: `user-${stranger}@removed.invalid`, active: false });
    expect((await signIn(t, mock, OWNER, "10.0.0.1")).location).toBe("/");
    await t.app.close();
  });

  it("TC-BAK-008 NFR-PRIV-01#4 (d) a request under way neither blocks a deletion nor survives it", async () => {
    const { db, t, owner, spouse } = await twoUsers();
    await remove(db);
    // A request that writes two tables, the second one while the deletion wants them all.
    let written: () => void = () => undefined;
    let goOn: () => void = () => undefined;
    const started = new Promise<void>((resolve) => (written = resolve));
    const paused = new Promise<void>((resolve) => (goOn = resolve));
    const request = db.app.begin(async (tx) => {
      await setOwner(tx, spouse.id);
      await tx`UPDATE transaction SET notes = 'late'`;
      written();
      await paused;
      await tx`INSERT INTO category (name, kind) VALUES ('late', 'expense')`;
    });
    await started;
    await expect(deleteOwner(db.sql, SPOUSE.email, { attempts: 1 })).rejects.toThrow(/busy/);
    const deletion = deleteOwner(db.sql, SPOUSE.email);
    await new Promise((resolve) => setTimeout(resolve, 50));
    goOn();
    await request;
    expect((await deletion).rowsLeft).toBe(0);
    for (const rows of Object.values(await dataOf(db, spouse.id))) expect(rows).toEqual([]);

    // A row saved after it: the empty user row still has its id, and a second run removes what is left.
    await db.sql`INSERT INTO setting (owner_id, key, value) VALUES (${spouse.id}, 'late', '1')`;
    expect((await deleteOwner(db.sql, spouse.id)).rows["setting"]).toBe(1);
    expect((await dataOf(db, spouse.id))["setting"]).toEqual([]);

    // Without an operator nothing could record it, so nothing happens.
    await db.sql`UPDATE app_user SET role = 'member' WHERE id = ${owner.id}`;
    await db.sql`INSERT INTO app_user (email, active) VALUES ('friend@example.test', false)`;
    await expect(deleteOwner(db.sql, "friend@example.test")).rejects.toThrow(/no active operator/);
    expect(await db.sql`SELECT 1 FROM app_user WHERE email = 'friend@example.test'`).toHaveLength(
      1,
    );
    await t.app.close();
  });
});
