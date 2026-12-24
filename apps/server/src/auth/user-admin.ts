import type { Tx } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { lockAllowList, REBIND_MS } from "./allow-list.js";
import { revokeAllSessions } from "./sessions.js";

// Operator commands on the list of users (user-cli.ts, operations runbook section 10), run as the role that owns
// the tables. The running server has neither a route nor the right for them: it can change no address and no role.

/** A refusal in our own words: safe to print. */
export class UserCommandError extends Error {}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}$/;

interface User {
  id: string;
  active: boolean;
  bound: boolean;
}

async function userAt(tx: Tx, email: string): Promise<User | undefined> {
  const [user] = await tx<User[]>`
    SELECT id, active, google_sub IS NOT NULL AS bound FROM app_user
    WHERE lower(email) = lower(${email}) FOR UPDATE`;
  return user;
}

/** In the trail of the operator, or of the user themselves when there is no operator. Ids only, no address. */
async function record(tx: Tx, action: string, userId: string, now: Date): Promise<void> {
  const [operator] = await tx<{ id: string }[]>`
    SELECT id FROM app_user WHERE role = 'operator' AND active ORDER BY created_at LIMIT 1`;
  const by = operator?.id ?? userId;
  await tx`INSERT INTO audit_entry (owner_id, occurred_at, actor_user_id, action, entity_type, entity_id, details)
    VALUES (${by}, ${now}, ${by}, ${action}, 'user', ${userId}, ${tx.json({ by: "operator command" })})`;
}

/**
 * For a lost or changed Google account: the user keeps their data set and signs in with the new address. Everything
 * the old account could do ends, and the next Google account with the new address gets the data (24 hours, as after
 * a reset). The same address twice opens it again.
 */
export async function changeAddress(
  sql: Sql,
  from: string,
  to: string,
  now: Date,
): Promise<{ userId: string; active: boolean }> {
  if (!EMAIL.test(to)) throw new UserCommandError("the new address is not an e-mail address");
  return (await sql.begin(async (tx) => {
    await lockAllowList(tx);
    const user = await userAt(tx, from);
    if (user === undefined) throw new UserCommandError("no user has the old address");
    const other = await userAt(tx, to);
    if (other !== undefined && other.id !== user.id)
      throw new UserCommandError(
        "another user already has the new address: remove and delete that user first (runbook section 10)",
      );
    await tx`UPDATE app_user SET email = ${to}, google_sub = NULL,
      binding_open_until = ${new Date(now.getTime() + REBIND_MS)} WHERE id = ${user.id}`;
    await revokeAllSessions(tx as unknown as Sql, user.id, now);
    await record(tx, "user.change_address", user.id, now);
    return { userId: user.id, active: user.active };
  })) as { userId: string; active: boolean };
}

/** The user becomes the only operator; whoever was one stays as an ordinary user with their own data. */
export async function handOver(sql: Sql, email: string, now: Date): Promise<{ userId: string }> {
  return (await sql.begin(async (tx) => {
    await lockAllowList(tx);
    const user = await userAt(tx, email);
    if (user === undefined) throw new UserCommandError("no user has this address");
    if (!user.active || !user.bound)
      throw new UserCommandError("the new operator must be an active user who has signed in");
    await record(tx, "user.hand_over", user.id, now);
    await tx`UPDATE app_user SET role = 'member' WHERE role = 'operator' AND id <> ${user.id}`;
    await tx`UPDATE app_user SET role = 'operator' WHERE id = ${user.id}`;
    return { userId: user.id };
  })) as { userId: string };
}
