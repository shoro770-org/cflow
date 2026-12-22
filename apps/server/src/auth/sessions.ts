import { createHash, randomBytes } from "node:crypto";
import type { Tx } from "../command/index.js";
import type { Sql } from "../db/client.js";

// ADR 0022 option B (D-069): 8 hours idle, 30 days absolute, Google re-confirmation within 15 minutes.
export const IDLE_MS = 8 * 60 * 60 * 1000;
export const ABSOLUTE_SECONDS = 30 * 24 * 60 * 60;
export const ABSOLUTE_MS = ABSOLUTE_SECONDS * 1000;
export const RECONFIRM_MS = 15 * 60 * 1000;

export interface SessionInfo {
  sessionId: string;
  userId: string;
  /** Whose data set this session has open: always the user's own until sharing exists (ADR 0023). */
  ownerId: string;
  /** Manages the other users (ADR 0023 decision 8); no access to their data. */
  isOperator: boolean;
  displayName: string | null;
  csrfToken: string;
  lastSignInAt: Date;
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(db: Sql | Tx, userId: string, now: Date) {
  const sql = db as Sql;
  const token = randomBytes(32).toString("base64url");
  const csrfToken = randomBytes(32).toString("base64url");
  await sql`
    INSERT INTO auth_session (user_id, token_hash, csrf_token, created_at, last_seen_at, absolute_expires_at, last_signin_at)
    VALUES (${userId}, ${hashToken(token)}, ${csrfToken}, ${now}, ${now}, ${new Date(now.getTime() + ABSOLUTE_MS)}, ${now})`;
  return { token, csrfToken };
}

/** Returns the session for a valid token, or null (unknown, tampered, expired, revoked or deactivated user). */
export async function findSession(sql: Sql, token: string, now: Date): Promise<SessionInfo | null> {
  const rows = await sql<
    {
      id: string;
      user_id: string;
      role: string;
      display_name: string | null;
      csrf_token: string;
      last_signin_at: Date;
    }[]
  >`
    UPDATE auth_session s SET last_seen_at = ${now}
    FROM app_user u
    WHERE s.token_hash = ${hashToken(token)} AND u.id = s.user_id AND u.active
      AND s.revoked_at IS NULL
      AND s.absolute_expires_at > ${now}
      AND s.last_seen_at > ${new Date(now.getTime() - IDLE_MS)}
    RETURNING s.id, s.user_id, u.role, u.display_name, s.csrf_token, s.last_signin_at`;
  const row = rows[0];
  if (row === undefined) return null;
  return {
    sessionId: row.id,
    userId: row.user_id,
    ownerId: row.user_id,
    isOperator: row.role === "operator",
    displayName: row.display_name,
    csrfToken: row.csrf_token,
    lastSignInAt: row.last_signin_at,
  };
}

export async function revokeSession(db: Sql | Tx, sessionId: string, now: Date) {
  const sql = db as Sql;
  await sql`UPDATE auth_session SET revoked_at = ${now} WHERE id = ${sessionId} AND revoked_at IS NULL`;
}

/** "Sign out everywhere": ends every session of the user, for example after a credential change. */
export async function revokeAllSessions(sql: Sql, userId: string, now: Date) {
  await sql`UPDATE auth_session SET revoked_at = ${now} WHERE user_id = ${userId} AND revoked_at IS NULL`;
}
