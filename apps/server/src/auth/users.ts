import { DELETED_USER_EMAIL, type ActionName } from "@cflow/contracts";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { actorOf, NotPermittedError, run, type Policy } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { lockAllowList, REBIND_MS } from "./allow-list.js";
import { RECONFIRM_MS, revokeAllSessions } from "./sessions.js";

export interface UserRouteDeps {
  sql: Sql;
  now: () => Date;
  policy: Policy;
  /** How many active users the operator may have (setting MAX_ACTIVE_USERS). */
  maxActive: number;
  fail: (reply: FastifyReply, status: number, code: string, requestId: string) => FastifyReply;
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface UserListResponse {
  users: UserListItem[];
  /** The signed-in user may invite, remove and reset. */
  canManage: boolean;
  maxActive: number;
}

export interface UserListItem {
  id: string;
  email: string;
  displayName: string | null;
  active: boolean;
  /**
   * `bound`: a Google account is known. `invited`: has not signed in yet. After a reset, `open`: the next Google
   * account with this address gets the user's data; `expired`: too late for that, a new reset is needed.
   */
  signIn: "bound" | "invited" | "open" | "expired";
  activeSessions: number;
  isSelf: boolean;
}

/**
 * User management (M6-04, M10-06): the operator invites, removes and resets users and sees the list; everyone else
 * sees only themselves and can end their own sessions. Who may do what is the policy's rule (command/index.ts).
 * Every change is an Action and is audited.
 */
export function registerUserRoutes(app: FastifyInstance, deps: UserRouteDeps): void {
  const { sql, now, policy, maxActive, fail } = deps;
  const command = { sql, policy, now };

  // Asked before anything is looked up: the answer is the same for a user id that does not exist. What touches
  // another user also needs a Google sign-in within the last 15 minutes (ADR 0022).
  const refuse = async (
    request: FastifyRequest,
    reply: FastifyReply,
    action: ActionName,
    targetUserId?: string,
  ) => {
    if (request.session === null) return fail(reply, 401, "unauthenticated", request.id);
    if (!(await policy.authorize(actorOf(request), action, targetUserId)))
      return fail(reply, 403, "not_permitted", request.id);
    const own = action === "user.revoke_sessions" && targetUserId === request.session.userId;
    if (!own && now().getTime() - request.session.lastSignInAt.getTime() > RECONFIRM_MS)
      return fail(reply, 403, "reconfirm_required", request.id);
    return undefined;
  };

  app.get("/api/users", async (request): Promise<UserListResponse> => {
    const self = request.session?.userId ?? null;
    const all = request.session?.isOperator === true;
    const rows = await sql<
      {
        id: string;
        email: string;
        display_name: string | null;
        active: boolean;
        sign_in: UserListItem["signIn"];
        sessions: number;
      }[]
    >`
      SELECT u.id, u.email, u.display_name, u.active,
             CASE WHEN u.google_sub IS NOT NULL THEN 'bound' WHEN u.binding_open_until IS NULL THEN 'invited'
                  WHEN u.binding_open_until > ${now()} THEN 'open' ELSE 'expired' END AS sign_in,
             (SELECT count(*)::int FROM auth_session s
               WHERE s.user_id = u.id AND s.revoked_at IS NULL
                 AND s.absolute_expires_at > ${now()}) AS sessions
      FROM app_user u
      WHERE (${all} AND u.email NOT LIKE ${DELETED_USER_EMAIL}) OR u.id = ${self} ORDER BY u.created_at, u.email`;
    return {
      canManage: all,
      maxActive,
      users: rows.map((row) => ({
        id: row.id,
        email: row.email,
        displayName: row.display_name,
        active: row.active,
        signIn: row.sign_in,
        activeSessions: row.sessions,
        isSelf: row.id === self,
      })),
    };
  });

  app.post("/api/users", { config: { action: "user.add" } }, async (request, reply) => {
    const refused = await refuse(request, reply, "user.add");
    if (refused !== undefined) return refused;
    const email = (request.body as { email?: unknown } | null)?.email;
    if (typeof email !== "string" || !EMAIL.test(email.trim()))
      return fail(reply, 400, "invalid_request", request.id);
    const address = email.trim();
    const outcome = await run(command, actorOf(request), "user.add", async (tx) => {
      // Serialize concurrent additions so the limit cannot be passed by two requests at once.
      await lockAllowList(tx);
      const active = await tx<
        { n: number }[]
      >`SELECT count(*)::int AS n FROM app_user WHERE active`;
      if ((active[0]?.n ?? 0) >= maxActive) return { result: "full" as const, audit: [] };
      const existing = await tx<{ id: string; active: boolean }[]>`
        SELECT id, active FROM app_user WHERE lower(email) = lower(${address}) FOR UPDATE`;
      const known = existing[0];
      if (known?.active === true) return { result: "exists" as const, audit: [] };
      let id = known?.id ?? "";
      if (known !== undefined) {
        // Someone who was removed comes back with their data and their Google account, as a member. A reset that was
        // not used starts again.
        await tx`SELECT cflow_make_member(${known.id})`;
        await tx`UPDATE app_user SET active = true, binding_open_until =
            CASE WHEN binding_open_until IS NOT NULL THEN ${rebindUntil()}::timestamptz END
          WHERE id = ${known.id}`;
      } else
        id =
          (
            await tx<
              { id: string }[]
            >`INSERT INTO app_user (email) VALUES (${address}) RETURNING id`
          )[0]?.id ?? "";
      return {
        result: known === undefined ? ("added" as const) : ("reactivated" as const),
        audit: [
          {
            entityType: "user",
            entityId: id,
            ...(known === undefined ? {} : { details: { reactivated: true } }),
          },
        ],
      };
    });
    if (outcome === "full") return fail(reply, 409, "allow_list_full", request.id);
    if (outcome === "exists") return fail(reply, 409, "already_listed", request.id);
    return reply.status(201).send({ ok: true, reactivated: outcome === "reactivated" });
  });

  const rebindUntil = () => new Date(now().getTime() + REBIND_MS);

  const target = (request: FastifyRequest): string | null => {
    const id = (request.params as { id?: string }).id;
    // Lower case, as the database writes it: a comparison with the own id must not depend on the spelling.
    return typeof id === "string" && UUID.test(id) ? id.toLowerCase() : null;
  };

  app.delete("/api/users/:id", { config: { action: "user.remove" } }, async (request, reply) => {
    const session = request.session;
    const id = target(request);
    if (session === null) return fail(reply, 401, "unauthenticated", request.id);
    if (id === null) return fail(reply, 400, "invalid_request", request.id);
    const refused = await refuse(request, reply, "user.remove", id);
    if (refused !== undefined) return refused;
    // The operator never removes themselves: nobody could manage the list then.
    if (id === session.userId) return fail(reply, 409, "cannot_remove_self", request.id);
    const done = await run(command, actorOf(request), "user.remove", async (tx) => {
      // Two operators who remove each other at the same moment: the second one is no operator any more.
      await lockAllowList(tx);
      const me = await tx`
        SELECT 1 FROM app_user WHERE id = ${session.userId} AND active AND role = 'operator'`;
      if (me.length === 0) throw new NotPermittedError("user.remove");
      const rows = await tx<{ id: string }[]>`
        UPDATE app_user SET active = false WHERE id = ${id} AND active RETURNING id`;
      if (rows.length === 0) return { result: false, audit: [] };
      await revokeAllSessions(tx as unknown as Sql, id, now());
      return { result: true, audit: [{ entityType: "user", entityId: id }] };
    });
    return done ? reply.status(204).send() : fail(reply, 404, "not_found", request.id);
  });

  app.post("/api/users/:id/reset", { config: { action: "user.reset" } }, async (request, reply) => {
    const session = request.session;
    const id = target(request);
    if (session === null) return fail(reply, 401, "unauthenticated", request.id);
    if (id === null) return fail(reply, 400, "invalid_request", request.id);
    const refused = await refuse(request, reply, "user.reset", id);
    if (refused !== undefined) return refused;
    // The operator who resets themselves and has another address by now could never come back (runbook section 10).
    if (id === session.userId) return fail(reply, 409, "cannot_reset_self", request.id);
    // Reset: drop the Google binding and end every session; for a limited time the next sign-in with the listed
    // e-mail binds again and gets this user's data.
    const done = await run(command, actorOf(request), "user.reset", async (tx) => {
      const rows = await tx<{ id: string }[]>`
          UPDATE app_user SET google_sub = NULL, binding_open_until = ${rebindUntil()}
          WHERE id = ${id} AND active RETURNING id`;
      if (rows.length === 0) return { result: false, audit: [] };
      await revokeAllSessions(tx as unknown as Sql, id, now());
      return { result: true, audit: [{ entityType: "user", entityId: id }] };
    });
    return done ? reply.status(204).send() : fail(reply, 404, "not_found", request.id);
  });

  app.post(
    "/api/users/:id/sessions/revoke",
    { config: { action: "user.revoke_sessions" } },
    async (request, reply) => {
      const session = request.session;
      const id = target(request);
      if (session === null) return fail(reply, 401, "unauthenticated", request.id);
      if (id === null) return fail(reply, 400, "invalid_request", request.id);
      const refused = await refuse(request, reply, "user.revoke_sessions", id);
      if (refused !== undefined) return refused;
      const done = await run(
        command,
        actorOf(request),
        "user.revoke_sessions",
        async (tx) => {
          const rows = await tx<{ id: string }[]>`SELECT id FROM app_user WHERE id = ${id}`;
          if (rows.length === 0) return { result: false, audit: [] };
          await revokeAllSessions(tx as unknown as Sql, id, now());
          return { result: true, audit: [{ entityType: "user", entityId: id }] };
        },
        id,
      );
      return done ? reply.status(204).send() : fail(reply, 404, "not_found", request.id);
    },
  );
}
