import type { Sql } from "../../db/client.js";
import {
  EXPORT_TABLES,
  insertRows,
  OWNED_TABLES,
  placeholderEmail,
  readFullCopy,
  RestoreError,
} from "./export.js";

// Work on the data set of ONE user without touching anyone else's (ADR 0023 consequences): delete a user, or bring
// their data back from a copy. Operator commands (owner-cli.ts), run as the role that owns the tables; the running
// server's role has neither the right nor a route for them.

interface User {
  id: string;
  role: string;
}

/** The guards protect single changes (append-only trail, batches are never deleted); here a whole data set goes. */
async function withoutGuards(tx: Sql, work: () => Promise<void>): Promise<void> {
  for (const table of OWNED_TABLES)
    await tx.unsafe(`ALTER TABLE "${table.name}" DISABLE TRIGGER USER`);
  await work();
  for (const table of OWNED_TABLES)
    await tx.unsafe(`ALTER TABLE "${table.name}" ENABLE TRIGGER USER`);
}

/** Children before parents. */
async function deleteRows(tx: Sql, ownerId: string): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const table of [...OWNED_TABLES].reverse())
    counts[table.name] = (
      await tx.unsafe(`DELETE FROM "${table.name}" WHERE owner_id = $1`, [ownerId])
    ).count;
  return counts;
}

async function findUser(tx: Sql, email: string): Promise<User | undefined> {
  const [user] = await tx<User[]>`
    SELECT id, role FROM app_user WHERE lower(email) = lower(${email}) FOR UPDATE`;
  return user;
}

/**
 * Deletes a user and every row of their data set, the audit trail included. Where another user's history names them
 * as the author of a change, an empty row stays (no name, e-mail or Google id) so that history stays whole.
 */
export async function deleteOwner(
  sql: Sql,
  email: string,
): Promise<{ rows: Record<string, number>; userRow: "deleted" | "anonymized" }> {
  return (await sql.begin(async (transaction) => {
    const tx = transaction as unknown as Sql;
    const user = await findUser(tx, email);
    if (user === undefined) throw new Error("No user has this e-mail");
    if (user.role === "operator") throw new Error("The operator cannot be deleted");
    let rows: Record<string, number> = {};
    await withoutGuards(tx, async () => {
      rows = await deleteRows(tx, user.id);
    });
    await tx`DELETE FROM auth_session WHERE user_id = ${user.id}`;
    // The operator's own trail says that a user was deleted: the id only.
    await tx`INSERT INTO audit_entry (owner_id, occurred_at, actor_user_id, action, entity_type, entity_id, details)
      SELECT id, now(), id, 'user.remove', 'user', ${user.id}, '{"by": "operator command", "deleted": true}'::jsonb
      FROM app_user WHERE role = 'operator' AND active ORDER BY created_at LIMIT 1`;
    const authors = OWNED_TABLES.flatMap((table) =>
      (table.userColumns ?? []).map(
        (column) => `SELECT 1 FROM "${table.name}" WHERE "${column}" = '${user.id}'`,
      ),
    ).join(" UNION ALL ");
    if ((await tx.unsafe(`${authors} LIMIT 1`)).length === 0) {
      await tx`DELETE FROM app_user WHERE id = ${user.id}`;
      return { rows, userRow: "deleted" as const };
    }
    await tx`UPDATE app_user SET email = ${placeholderEmail(user.id)}, google_sub = NULL, display_name = NULL,
      active = false WHERE id = ${user.id}`;
    return { rows, userRow: "anonymized" as const };
  })) as { rows: Record<string, number>; userRow: "deleted" | "anonymized" };
}

/**
 * Replaces the data set of one user by the one in a copy (their own, or the backup of the whole database). The user
 * must be on the list; other users' rows are neither read nor changed. All or nothing.
 */
export async function restoreOwner(
  sql: Sql,
  zip: Uint8Array,
  email: string,
): Promise<Record<string, number>> {
  const copy = readFullCopy(zip);
  const users = EXPORT_TABLES.find((table) => table.name === "app_user");
  if (users === undefined) throw new RestoreError("app_user is missing");
  const at = (name: string) => users.columns.indexOf(name);
  const people = copy.get("app_user") ?? [];
  const source = people.find((row) => row[at("email")]?.toLowerCase() === email.toLowerCase())?.[
    at("id")
  ];
  if (source == null) throw new RestoreError("the copy has no user with this e-mail");
  return (await sql.begin(async (transaction) => {
    const tx = transaction as unknown as Sql;
    const user = await findUser(tx, email);
    if (user === undefined)
      throw new RestoreError("invite the user first: no user has this e-mail");
    // The user may have a new id since the copy was made (deleted and invited again).
    const known = new Set((await tx<{ id: string }[]>`SELECT id FROM app_user`).map((u) => u.id));
    const counts: Record<string, number> = {};
    await withoutGuards(tx, async () => {
      await deleteRows(tx, user.id);
      for (const table of OWNED_TABLES) {
        const owner = table.columns.indexOf("owner_id");
        const named = [owner, ...(table.userColumns ?? []).map((c) => table.columns.indexOf(c))];
        const rows = (copy.get(table.name) ?? [])
          .filter((row) => row[owner] === source)
          .map((row) =>
            row.map((value, index) =>
              named.includes(index) && value === source ? user.id : value,
            ),
          );
        // Someone else who once changed this data set and is not known here: an empty, inactive row stands for them.
        for (const id of new Set(named.flatMap((index) => rows.map((row) => row[index] ?? null)))) {
          if (id === null || known.has(id)) continue;
          known.add(id);
          await tx`INSERT INTO app_user (id, email, active) VALUES (${id}, ${placeholderEmail(id)}, false)`;
        }
        await insertRows(tx, table, rows);
        counts[table.name] = rows.length;
      }
    });
    const [reserved] = await tx<{ n: number }[]>`
      SELECT count(reserved_key)::int AS n FROM category WHERE owner_id = ${user.id}`;
    if (reserved?.n !== 3) throw new RestoreError("the copy lacks a reserved category");
    await tx`SELECT setval(pg_get_serial_sequence('audit_entry', 'id'),
      greatest((SELECT max(id) FROM audit_entry), (SELECT last_value FROM audit_entry_id_seq)))`;
    return counts;
  })) as Record<string, number>;
}
