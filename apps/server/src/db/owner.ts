import type { Sql } from "./client.js";

// Whose data a database transaction works on (ADR 0023 decision 3). The value lives in the database transaction
// only, so it can never leak to the next request that gets the same pooled connection. Row-level security, the
// default of every `owner_id` column and the import locks all read it.
export const OWNER_SETTING = "cflow.owner_id";

type Tx = Parameters<Parameters<Sql["begin"]>[1]>[0];

/** Opens a data set for the rest of the transaction. An empty owner is a mistake of the caller, never "nobody". */
export async function setOwner(tx: Tx, ownerId: string): Promise<void> {
  if (ownerId === "") throw new Error("A data set is opened by its owner's id");
  await tx`SELECT set_config(${OWNER_SETTING}, ${ownerId}, true)`;
}

/** Gives a data set its reserved categories, system rules and default settings, once (migration 0010). */
export async function ensureStarterData(tx: Tx, ownerId: string): Promise<void> {
  await setOwner(tx, ownerId);
  await tx`SELECT cflow_starter_data(${ownerId}::uuid)`;
}

/**
 * Serializes work of one kind inside the open data set until the transaction ends. The owner is part of the lock,
 * so two users never wait for each other. Without an open data set it fails: a lock on nothing would protect nothing.
 */
export async function lockOwned(tx: Tx, name: string): Promise<void> {
  await tx`SELECT pg_advisory_xact_lock(
    hashtextextended(current_setting(${OWNER_SETTING})::uuid || ':' || ${name}, 0))`;
}

/** Runs read-only work on the data of one owner, in one database transaction on one snapshot: a change that commits
 * between two of its queries is seen by neither, so a list and its total always agree. */
export async function readOwner<T>(
  sql: Sql,
  ownerId: string,
  read: (db: Sql) => Promise<T>,
): Promise<T> {
  return (await sql.begin("isolation level repeatable read read only", async (tx) => {
    await setOwner(tx, ownerId);
    return read(tx as unknown as Sql);
  })) as T;
}

/** The part of a request that says whose data is open: the session decides it, never a value the browser sends. */
export interface OwnerRequest {
  session: { ownerId: string } | null;
}

/** Every read route goes through here: the ledger of the signed-in session's owner, read-only. */
export async function readAs<T>(
  sql: Sql,
  request: OwnerRequest,
  read: (db: Sql) => Promise<T>,
): Promise<T> {
  if (request.session === null) throw new Error("A ledger read needs a session");
  return readOwner(sql, request.session.ownerId, read);
}
