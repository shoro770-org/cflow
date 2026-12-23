import type { Tx } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { ensureStarterData } from "../db/owner.js";

export interface VerifiedIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  name?: string | undefined;
}

export type Resolution =
  | { ok: true; userId: string; event?: "break_glass" | "google_account_moved" }
  | { ok: false; reason: string };

/** How long after a reset a Google account may bind to the user's existing data set. */
export const REBIND_MS = 24 * 60 * 60 * 1000;

/** Changes to who is on the list, and to who is the operator, run one at a time. */
export async function lockAllowList(tx: Tx): Promise<void> {
  await tx`SELECT pg_advisory_xact_lock(hashtext('allow-list'))`;
}

/**
 * Maps a validated Google identity to an allow-listed user (ADR 0004). The identity key is `sub`; the e-mail
 * only matches a row without a Google account: an invitation, or a reset that is still open. There is no sign-up:
 * an identity that is not on the list, or a deactivated user, gets nothing. The reason of a refusal is for the log
 * only. The bootstrap e-mail (owner-controlled host setting) makes its user the operator while there is none.
 */
export async function resolveIdentity(
  sql: Sql,
  identity: VerifiedIdentity,
  bootstrapEmail: string | undefined,
  now: Date,
): Promise<Resolution> {
  if (!identity.emailVerified) return { ok: false, reason: "email_not_verified" };
  return sql.begin(async (tx): Promise<Resolution> => {
    // The first sign-in opens an empty data set of the user's own (ADR 0023).
    const enter = async (userId: string): Promise<Resolution> => {
      await ensureStarterData(tx, userId);
      return { ok: true, userId };
    };
    const audit = (userId: string, action: string, entityId: string, details: object) =>
      tx`INSERT INTO audit_entry (occurred_at, actor_user_id, action, entity_type, entity_id, details)
         VALUES (${now}, ${userId}, ${action}, 'user', ${entityId}, ${tx.json(details as never)})`;
    const name = identity.name ?? null;

    // First installation and break-glass (ADR 0004): only while nobody else can manage the users.
    if (bootstrapEmail?.toLowerCase() === identity.email.toLowerCase()) {
      const [made] = await tx<{ id: string | null }[]>`
        SELECT cflow_break_glass(${identity.email}, ${identity.sub}, ${name}) AS id`;
      if (made?.id != null) {
        await enter(made.id);
        await audit(made.id, "user.bootstrap", made.id, { by: "host setting" });
        return { ok: true, userId: made.id, event: "break_glass" };
      }
    }

    const [known] = await tx<{ id: string; active: boolean }[]>`
      SELECT id, active FROM app_user WHERE google_sub = ${identity.sub}`;
    if (known?.active === true) return enter(known.id);

    const [listed] = await tx<
      { id: string; active: boolean; google_sub: string | null; open_until: Date | null }[]
    >`SELECT id, active, google_sub, binding_open_until AS open_until
      FROM app_user WHERE lower(email) = lower(${identity.email}) FOR UPDATE`;
    if (listed === undefined)
      return { ok: false, reason: known === undefined ? "not_allow_listed" : "inactive" };
    if (!listed.active) return { ok: false, reason: "inactive" };
    // Two first sign-ins at the same moment: the second one finds the row bound to itself.
    if (listed.google_sub === identity.sub) return enter(listed.id);
    if (listed.google_sub !== null) return { ok: false, reason: "other_google_account" };
    if (listed.open_until !== null && listed.open_until <= now)
      return { ok: false, reason: "reset_expired" };

    // The account of a removed user, invited again at another address: it moves to the new, empty data set. The old
    // row keeps its data and is closed, so that nobody can bind to it without a new reset.
    if (known !== undefined)
      await tx`UPDATE app_user SET google_sub = NULL, binding_open_until = ${now} WHERE id = ${known.id}`;
    await tx`UPDATE app_user SET google_sub = ${identity.sub}, binding_open_until = NULL,
               display_name = coalesce(display_name, ${name}) WHERE id = ${listed.id}`;
    await enter(listed.id);
    if (known === undefined) return { ok: true, userId: listed.id };
    await audit(listed.id, "user.reset", known.id, { by: "sign-in at a new address" });
    return { ok: true, userId: listed.id, event: "google_account_moved" };
  });
}
