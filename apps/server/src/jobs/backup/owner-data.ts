import { setTimeout as sleep } from "node:timers/promises";
import type { Sql } from "../../db/client.js";
import {
  EXPORT_TABLES,
  insertRows,
  OWNED_TABLES,
  placeholderEmail,
  readFullCopy,
  RestoreError,
  type ExportTable,
} from "./export.js";
import { OperatorError } from "./operator-command.js";

// Work on the data set of ONE user without touching anyone else's (ADR 0023 consequences): delete a user, or bring
// their data back from a copy. Operator commands (owner-cli.ts), run as the role that owns the tables; the running
// server's role has neither the right nor a route for them.

type Counts = Record<string, number>;
type Row = (string | null)[];

const LOCKED = [...OWNED_TABLES.map((table) => table.name), "app_user", "auth_session"];
const LOCK_NOT_AVAILABLE = "55P03";
const RETRY_MS = 200;

/**
 * One database transaction that nobody writes beside, with the guards off: they protect single changes (append-only
 * trail, batches are never deleted), and here a whole data set goes. It takes every table at once or none, and tries
 * again: waiting for one table while holding another would be a deadlock with a request that takes them in another
 * order (an import undo). Reading goes on meanwhile.
 */
async function exclusively<T>(
  sql: Sql,
  attempts: number,
  work: (tx: Sql) => Promise<T>,
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return (await sql.begin(async (transaction) => {
        const tx = transaction as unknown as Sql;
        const guards = async (state: "DISABLE" | "ENABLE") => {
          for (const table of OWNED_TABLES)
            await tx.unsafe(`ALTER TABLE "${table.name}" ${state} TRIGGER USER`);
        };
        await tx.unsafe(
          `LOCK TABLE ${LOCKED.map((name) => `"${name}"`).join(", ")} IN EXCLUSIVE MODE NOWAIT`,
        );
        await guards("DISABLE");
        const result = await work(tx);
        await guards("ENABLE");
        return result;
      })) as T;
    } catch (error) {
      if ((error as { code?: unknown }).code !== LOCK_NOT_AVAILABLE) throw error;
      if (attempt >= attempts)
        throw new OperatorError("the application is busy: nothing was changed, run it again");
      await sleep(RETRY_MS);
    }
  }
}

/** Children before parents. */
async function deleteRows(tx: Sql, ownerId: string): Promise<Counts> {
  const counts: Counts = {};
  for (const table of [...OWNED_TABLES].reverse())
    counts[table.name] = (
      await tx.unsafe(`DELETE FROM "${table.name}" WHERE owner_id = $1`, [ownerId])
    ).count;
  return counts;
}

async function countRows(sql: Sql, ownerId: string): Promise<Counts> {
  const counts: Counts = {};
  for (const table of OWNED_TABLES) {
    const [row] = await sql.unsafe<{ n: number }[]>(
      `SELECT count(*)::int AS n FROM "${table.name}" WHERE owner_id = $1`,
      [ownerId],
    );
    counts[table.name] = row?.n ?? 0;
  }
  return counts;
}

const sum = (counts: Counts) => Object.values(counts).reduce((total, n) => total + n, 0);

/** Both commands leave a trace in the trail of the operator, so without one they stop. */
async function activeOperator(tx: Sql): Promise<string> {
  const [operator] = await tx<{ id: string }[]>`
    SELECT id FROM app_user WHERE role = 'operator' AND active ORDER BY created_at LIMIT 1`;
  if (operator === undefined)
    throw new OperatorError("no active operator to record this: nothing was changed");
  return operator.id;
}

async function record(
  tx: Sql,
  entry: { ownerId: string; operatorId: string; action: string; userId: string; details: object },
): Promise<void> {
  await tx`INSERT INTO audit_entry (owner_id, occurred_at, actor_user_id, action, entity_type, entity_id, details)
    VALUES (${entry.ownerId}, now(), ${entry.operatorId}, ${entry.action}, 'user', ${entry.userId},
      ${tx.json({ by: "operator command", ...entry.details } as never)})`;
}

export interface DeleteOptions {
  /** The application does not run on this database (a backup that was just restored): an active user may go. */
  notInUse?: boolean;
  attempts?: number;
}

export interface DeleteResult {
  userId: string;
  rows: Counts;
  userRow: "deleted" | "anonymized";
  /** Rows that a request already under way saved after the deletion; a second run by user id removes them. */
  rowsLeft: number;
}

/**
 * Deletes a user (by e-mail or id) and every row of their data set, the audit trail included. Where another user's
 * history names them as the author of a change, an empty row stays (no name, e-mail or Google id) so that history
 * stays whole.
 */
export async function deleteOwner(
  sql: Sql,
  who: string,
  options: DeleteOptions = {},
): Promise<DeleteResult> {
  const done = await exclusively(sql, options.attempts ?? 50, async (tx) => {
    const [user] = await tx<{ id: string; role: string; active: boolean }[]>`
      SELECT id, role, active FROM app_user WHERE lower(email) = lower(${who}) OR id::text = ${who}`;
    if (user === undefined) throw new OperatorError("No user has this e-mail or id");
    if (user.role === "operator") throw new OperatorError("The operator cannot be deleted");
    if (user.active && options.notInUse !== true)
      throw new OperatorError(
        "the user is active: remove them in the application first (Settings, users), which ends their sessions",
      );
    const operatorId = await activeOperator(tx);
    const rows = await deleteRows(tx, user.id);
    await tx`DELETE FROM auth_session WHERE user_id = ${user.id}`;
    await record(tx, {
      ownerId: operatorId,
      operatorId,
      action: "user.remove",
      userId: user.id,
      details: { deleted: true },
    });
    const authors = OWNED_TABLES.flatMap((table) =>
      (table.userColumns ?? []).map(
        (column) => `SELECT 1 FROM "${table.name}" WHERE "${column}" = '${user.id}'`,
      ),
    ).join(" UNION ALL ");
    if ((await tx.unsafe(`${authors} LIMIT 1`)).length === 0) {
      await tx`DELETE FROM app_user WHERE id = ${user.id}`;
      return { userId: user.id, rows, userRow: "deleted" as const };
    }
    await tx`UPDATE app_user SET email = ${placeholderEmail(user.id)}, google_sub = NULL, display_name = NULL,
      active = false WHERE id = ${user.id}`;
    return { userId: user.id, rows, userRow: "anonymized" as const };
  });
  return { ...done, rowsLeft: sum(await countRows(sql, done.userId)) };
}

/**
 * The audit entries of a copy under new numbers, in the order of the old ones. The numbers are one series for all
 * users: in a database that went on (or started again) without this user, the old ones belong to someone else. An
 * entry that points at another one (`restoredFrom`) follows it.
 */
async function renumbered(tx: Sql, table: ExportTable, rows: readonly Row[]): Promise<Row[]> {
  const id = table.columns.indexOf("id");
  const details = table.columns.indexOf("details");
  if (!rows.every((row) => /^\d{1,19}$/.test(row[id] ?? "")))
    throw new RestoreError("audit_entry.csv holds a broken id");
  const order = (row: Row) => BigInt(row[id] ?? "0");
  const sorted = [...rows].sort((a, b) => (order(a) < order(b) ? -1 : order(a) > order(b) ? 1 : 0));
  const fresh = await tx<{ id: string }[]>`
    SELECT nextval(pg_get_serial_sequence('audit_entry', 'id'))::text AS id
    FROM generate_series(1, ${sorted.length}::int)`;
  const newId = new Map(sorted.map((row, index) => [row[id], fresh[index]?.id ?? null]));
  return sorted.map((row) =>
    row.map((value, index) => {
      if (index === id) return newId.get(value) ?? null;
      if (index !== details || value === null || !value.includes('"restoredFrom"')) return value;
      try {
        const parsed = JSON.parse(value) as { restoredFrom?: string };
        return JSON.stringify({ ...parsed, restoredFrom: newId.get(parsed.restoredFrom ?? "") });
      } catch {
        return value; // insertRows refuses it
      }
    }),
  );
}

export interface RestoreOptions {
  /** The user has data now, and it may go. */
  replace?: boolean;
  attempts?: number;
}

export interface RestoreResult {
  copyCreatedAt: string;
  replaced: Counts;
  restored: Counts;
}

/**
 * Replaces the data set of one user by the one in a copy (their own, or the backup of the whole database). The user
 * must be on the list; other users' rows are neither read nor changed. All or nothing, and it leaves an entry in the
 * user's trail and in the operator's.
 */
export async function restoreOwner(
  sql: Sql,
  zip: Uint8Array,
  email: string,
  options: RestoreOptions = {},
): Promise<RestoreResult> {
  const copy = readFullCopy(zip);
  const users = EXPORT_TABLES.find((table) => table.name === "app_user");
  const at = (name: string) => users?.columns.indexOf(name) ?? -1;
  const people = copy.rows.get("app_user") ?? [];
  const source = people.find((row) => row[at("email")]?.toLowerCase() === email.toLowerCase())?.[
    at("id")
  ];
  if (source == null) throw new RestoreError("the copy has no user with this e-mail");
  const mine = new Map<string, Row[]>();
  const restored: Counts = {};
  for (const table of OWNED_TABLES) {
    const owner = table.columns.indexOf("owner_id");
    const rows = (copy.rows.get(table.name) ?? []).filter((row) => row[owner] === source);
    mine.set(table.name, rows);
    restored[table.name] = rows.length;
  }

  return exclusively(sql, options.attempts ?? 50, async (tx) => {
    const [user] = await tx<{ id: string }[]>`
      SELECT id FROM app_user WHERE lower(email) = lower(${email})`;
    if (user === undefined)
      throw new RestoreError("invite the user first: no user has this e-mail");
    const operatorId = await activeOperator(tx);
    const now = await countRows(tx, user.id);
    if (sum(now) > 0 && options.replace !== true)
      throw new RestoreError(
        `the user has data now, and a restore replaces all of it. Rows now: ${JSON.stringify(now)}. ` +
          `Rows in the copy of ${copy.createdAt}: ${JSON.stringify(restored)}. ` +
          "Nothing was changed; add --yes-replace to go on",
      );
    // The user may have a new id since the copy was made (deleted and invited again).
    const known = new Set((await tx<{ id: string }[]>`SELECT id FROM app_user`).map((u) => u.id));
    const replaced = await deleteRows(tx, user.id);
    for (const table of OWNED_TABLES) {
      const named = ["owner_id", ...(table.userColumns ?? [])].map((c) => table.columns.indexOf(c));
      const rows = (mine.get(table.name) ?? []).map((row) =>
        row.map((value, index) => (named.includes(index) && value === source ? user.id : value)),
      );
      // Someone else who once changed this data set and is not known here: an empty, inactive row stands for them.
      for (const id of new Set(named.flatMap((index) => rows.map((row) => row[index] ?? null)))) {
        if (id === null || known.has(id)) continue;
        known.add(id);
        await tx`INSERT INTO app_user (id, email, active) VALUES (${id}, ${placeholderEmail(id)}, false)`;
      }
      await insertRows(
        tx,
        table,
        table.name === "audit_entry" ? await renumbered(tx, table, rows) : rows,
      );
    }
    const [reserved] = await tx<{ n: number }[]>`
      SELECT count(reserved_key)::int AS n FROM category WHERE owner_id = ${user.id}`;
    if (reserved?.n !== 3) throw new RestoreError("the copy lacks a reserved category");
    const copied = { copyCreatedAt: copy.createdAt, copyScope: copy.scope };
    const entry = { operatorId, action: "user.restore", userId: user.id };
    await record(tx, { ...entry, ownerId: user.id, details: { ...copied, replaced, restored } });
    // How many rows someone has is theirs: the operator's trail gets the event only.
    if (operatorId !== user.id)
      await record(tx, { ...entry, ownerId: operatorId, details: copied });
    return { copyCreatedAt: copy.createdAt, replaced, restored };
  });
}
