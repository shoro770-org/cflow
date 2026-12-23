import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { actorOf, allowEverything, run } from "../src/command/index.js";
import { connect, type Sql } from "../src/db/client.js";
import { lockOwned, OWNER_SETTING, readAs, readOwner, setOwner } from "../src/db/owner.js";
import { createThrowawayDb, type ThrowawayDb } from "./support/test-db.js";

// The owner of a request (ADR 0023 decision 3), on a pool of ONE connection so that every step reuses it.
let db: ThrowawayDb;
let pool: Sql;
let first = "";
let second = "";

beforeAll(async () => {
  db = await createThrowawayDb();
  pool = postgres(db.appUrl, { max: 1, onnotice: () => undefined }) as unknown as Sql;
  const users = await db.sql<{ id: string }[]>`
    INSERT INTO app_user (email) VALUES ('owner@example.test'), ('spouse@example.test') RETURNING id`;
  first = users[0]?.id ?? "";
  second = users[1]?.id ?? "";
});
afterAll(async () => {
  await pool.end();
  await db.drop();
});

const current = async (sql: Sql): Promise<string> =>
  (await sql<{ v: string | null }[]>`SELECT current_setting(${OWNER_SETTING}, true) AS v`)[0]?.v ??
  "";

const command = <T>(userId: string, work: (tx: Sql) => Promise<T>) =>
  run(
    { sql: pool, policy: allowEverything, now: () => new Date() },
    { userId },
    "setting.change",
    async (tx) => ({ result: await work(tx as unknown as Sql), audit: [] }),
  );

describe("the owner of a request", () => {
  it("TC-PRIV-009 NFR-PRIV-01#3 the open data set ends with its request", async () => {
    // Each request sees its own owner; afterwards the same connection has none.
    expect(await readOwner(pool, first, current)).toBe(first);
    expect(await current(pool)).toBe("");
    expect(await readOwner(pool, second, current)).toBe(second);
    expect(await command(first, current)).toBe(first);
    expect(await current(pool)).toBe("");
    await expect(
      command(second, async () => {
        throw new Error("the change failed");
      }),
    ).rejects.toThrow("the change failed");
    expect(await current(pool)).toBe("");

    // A read cannot write.
    await expect(
      readOwner(pool, first, (sql) => sql`UPDATE setting SET value = value`.then(() => undefined)),
    ).rejects.toThrow(/read-only transaction/);
    expect(await current(pool)).toBe("");

    // The session decides whose data is open, for a read and for a change, and no session opens nothing. Who acts
    // can be someone else than the owner of the data: the audit entry names the one who acted.
    const request = { session: { userId: first, ownerId: second } };
    expect(await readAs(pool, request, current)).toBe(second);
    await expect(readAs(pool, { session: null }, current)).rejects.toThrow("needs a session");
    expect(() => actorOf({ session: null })).toThrow("needs a session");
    const seen = await run(
      { sql: pool, policy: allowEverything, now: () => new Date() },
      actorOf(request),
      "setting.change",
      async (tx) => ({
        result: await current(tx as unknown as Sql),
        audit: [{ entityType: "setting", entityId: "acting-for-another" }],
      }),
    );
    expect(seen).toBe(second);
    const [entry] = await db.sql<{ actor: string; owner: string }[]>`
      SELECT actor_user_id AS actor, owner_id AS owner FROM audit_entry
      WHERE entity_id = 'acting-for-another'`;
    expect({ ...entry }).toEqual({ actor: first, owner: second });

    // Without an open data set there is no lock to take: an error, on a new connection and on a used one.
    await expect(pool.begin((tx) => setOwner(tx, ""))).rejects.toThrow("opened by its owner");
    const unused = postgres(db.appUrl, { max: 1, onnotice: () => undefined }) as unknown as Sql;
    for (const sql of [unused, pool])
      await expect(sql.begin((tx) => lockOwned(tx, "import:max"))).rejects.toThrow(
        /cflow.owner_id|invalid input syntax/,
      );
    await unused.end();

    // All queries of one read see the same moment, also when a change commits between them.
    const count = async (sql: Sql) =>
      (await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM setting`)[0]?.n;
    const [early, late] = await readOwner(pool, first, async (sql) => {
      const before = await count(sql);
      await db.sql`INSERT INTO setting (owner_id, key, value) VALUES (${first}, 'between', '1')`;
      return [before, await count(sql)];
    });
    expect(late).toBe(early);
    expect(await readOwner(pool, first, count)).toBe((early ?? 0) + 1);

    // The import lock belongs to one data set: another user passes, the same user waits.
    const other = connect(db.appUrl);
    const reached: string[] = [];
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    const locked = (userId: string, name: string, until: Promise<void>) =>
      run(
        { sql: other, policy: allowEverything, now: () => new Date() },
        { userId },
        "import.commit",
        async (tx) => {
          await lockOwned(tx, "import:max");
          reached.push(name);
          await until;
          return { result: undefined, audit: [] };
        },
      );
    const holder = locked(first, "first", held);
    while (reached.length === 0) await new Promise((resolve) => setTimeout(resolve, 5));
    await locked(second, "second", Promise.resolve());
    const waiting = locked(first, "first again", Promise.resolve());
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(reached).toEqual(["first", "second"]);
    release();
    await Promise.all([holder, waiting]);
    expect(reached).toEqual(["first", "second", "first again"]);
    await other.end();
  });
});
