import type { Sql } from "../db/client.js";
import { ensureStarterData } from "../db/owner.js";

export interface VerifiedIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  name?: string | undefined;
}

export type Resolution = { ok: true; userId: string } | { ok: false; reason: string };

/**
 * Maps a validated Google identity to an allow-listed user (ADR 0004). The identity key is `sub`; the e-mail
 * only matches a pre-registered row the first time. There is no sign-up: an identity that is not on the list,
 * or a deactivated user, gets nothing. The bootstrap e-mail (owner-controlled host setting) creates its user when none exists, as an operator.
 */
export async function resolveIdentity(
  sql: Sql,
  identity: VerifiedIdentity,
  bootstrapEmail: string | undefined,
): Promise<Resolution> {
  if (!identity.emailVerified) return { ok: false, reason: "email_not_verified" };
  return sql.begin(async (tx): Promise<Resolution> => {
    const enter = async (userId: string): Promise<Resolution> => {
      // The first sign-in opens an empty data set of the user's own (ADR 0023).
      await ensureStarterData(tx, userId);
      return { ok: true, userId };
    };
    const bySub = await tx<{ id: string; active: boolean }[]>`
      SELECT id, active FROM app_user WHERE google_sub = ${identity.sub}`;
    const known = bySub[0];
    if (known !== undefined)
      return known.active ? enter(known.id) : { ok: false, reason: "inactive" };

    const byEmail = await tx<{ id: string; active: boolean; google_sub: string | null }[]>`
      SELECT id, active, google_sub FROM app_user WHERE lower(email) = lower(${identity.email}) FOR UPDATE`;
    const pre = byEmail[0];
    if (pre !== undefined) {
      if (!pre.active) return { ok: false, reason: "inactive" };
      if (pre.google_sub !== null) return { ok: false, reason: "not_allow_listed" };
      await tx`UPDATE app_user SET google_sub = ${identity.sub}, display_name = coalesce(display_name, ${identity.name ?? null})
               WHERE id = ${pre.id}`;
      return enter(pre.id);
    }

    // Bootstrap and break-glass (ADR 0004): the e-mail set by the owner in the host settings may always enter.
    // Its use is audited once the audit trail exists (F-05).
    if (
      bootstrapEmail !== undefined &&
      bootstrapEmail.toLowerCase() === identity.email.toLowerCase()
    ) {
      const created = await tx<{ id: string }[]>`
        INSERT INTO app_user (email, google_sub, display_name, role)
        VALUES (${identity.email}, ${identity.sub}, ${identity.name ?? null}, 'operator')
        RETURNING id`;
      return enter(created[0]?.id ?? "");
    }
    return { ok: false, reason: "not_allow_listed" };
  });
}
