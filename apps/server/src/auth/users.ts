import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { run, type Policy } from "../command/index.js";
import type { Sql } from "../db/client.js";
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
  signedUpBefore: boolean;
  activeSessions: number;
  isSelf: boolean;
}

/**
 * User management (M6-04, M10-06): the operator invites, removes and resets users and sees the list; everyone else
 * sees only themselves and can end their own sessions. Every change is an Action and is audited.
 */
export function registerUserRoutes(app: FastifyInstance, deps: UserRouteDeps): void {
  const { sql, now, policy, maxActive, fail } = deps;
  const command = { sql, policy, now };

  // Sensitive actions need a Google sign-in within the last 15 minutes (ADR 0022).
  const needsReconfirm = (request: FastifyRequest, reply: FastifyReply) =>
    request.session !== null &&
    now().getTime() - request.session.lastSignInAt.getTime() > RECONFIRM_MS
      ? fail(reply, 403, "reconfirm_required", request.id)
      : undefined;

  // Managing other users belongs to the operator; the answer is the same for a user id that does not exist.
  const needsOperator = (request: FastifyRequest, reply: FastifyReply) =>
    request.session?.isOperator === true
      ? undefined
      : fail(reply, 403, "not_permitted", request.id);

  app.get("/api/users", async (request): Promise<UserListResponse> => {
    const self = request.session?.userId ?? null;
    const all = request.session?.isOperator === true;
    const rows = await sql<
      {
        id: string;
        email: string;
        display_name: string | null;
        active: boolean;
        bound: boolean;
        sessions: number;
      }[]
    >`
      SELECT u.id, u.email, u.display_name, u.active, u.google_sub IS NOT NULL AS bound,
             (SELECT count(*)::int FROM auth_session s
               WHERE s.user_id = u.id AND s.revoked_at IS NULL
                 AND s.absolute_expires_at > ${now()}) AS sessions
      FROM app_user u WHERE ${all} OR u.id = ${self} ORDER BY u.created_at, u.email`;
    return {
      canManage: all,
      maxActive,
      users: rows.map((row) => ({
        id: row.id,
        email: row.email,
        displayName: row.display_name,
        active: row.active,
        signedUpBefore: row.bound,
        activeSessions: row.sessions,
        isSelf: row.id === self,
      })),
    };
  });

  app.post("/api/users", { config: { action: "user.add" } }, async (request, reply) => {
    const session = request.session;
    if (session === null) return fail(reply, 401, "unauthenticated", request.id);
    const refused = needsOperator(request, reply) ?? needsReconfirm(request, reply);
    if (refused !== undefined) return refused;
    const email = (request.body as { email?: unknown } | null)?.email;
    if (typeof email !== "string" || !EMAIL.test(email.trim()))
      return fail(reply, 400, "invalid_request", request.id);
    const address = email.trim();
    const outcome = await run(command, { userId: session.userId }, "user.add", async (tx) => {
      // Serialize concurrent additions so the limit cannot be passed by two requests at once.
      await tx`SELECT pg_advisory_xact_lock(hashtext('allow-list'))`;
      const active = await tx<
        { n: number }[]
      >`SELECT count(*)::int AS n FROM app_user WHERE active`;
      if ((active[0]?.n ?? 0) >= maxActive) return { result: "full" as const, audit: [] };
      const existing = await tx<{ id: string; active: boolean }[]>`
        SELECT id, active FROM app_user WHERE lower(email) = lower(${address}) FOR UPDATE`;
      const known = existing[0];
      if (known?.active === true) return { result: "exists" as const, audit: [] };
      let id = known?.id ?? "";
      if (known !== undefined) await tx`UPDATE app_user SET active = true WHERE id = ${known.id}`;
      else
        id =
          (
            await tx<
              { id: string }[]
            >`INSERT INTO app_user (email) VALUES (${address}) RETURNING id`
          )[0]?.id ?? "";
      return {
        result: "added" as const,
        audit: [{ entityType: "user", entityId: id }],
      };
    });
    if (outcome === "full") return fail(reply, 409, "allow_list_full", request.id);
    if (outcome === "exists") return fail(reply, 409, "already_listed", request.id);
    return reply.status(201).send({ ok: true });
  });

  const target = (request: FastifyRequest): string | null => {
    const id = (request.params as { id?: string }).id;
    return typeof id === "string" && UUID.test(id) ? id : null;
  };

  app.delete("/api/users/:id", { config: { action: "user.remove" } }, async (request, reply) => {
    const session = request.session;
    const id = target(request);
    if (session === null) return fail(reply, 401, "unauthenticated", request.id);
    if (id === null) return fail(reply, 400, "invalid_request", request.id);
    const refused = needsOperator(request, reply) ?? needsReconfirm(request, reply);
    if (refused !== undefined) return refused;
    // The operator never removes themselves: nobody could manage the list then.
    if (id === session.userId) return fail(reply, 409, "cannot_remove_self", request.id);
    const done = await run(command, { userId: session.userId }, "user.remove", async (tx) => {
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
    const refused = needsOperator(request, reply) ?? needsReconfirm(request, reply);
    if (refused !== undefined) return refused;
    // Reset: drop the Google binding and end every session; the next sign-in with the listed e-mail binds again.
    const done = await run(command, { userId: session.userId }, "user.reset", async (tx) => {
      const rows = await tx<{ id: string }[]>`
          UPDATE app_user SET google_sub = NULL WHERE id = ${id} AND active RETURNING id`;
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
      if (id !== session.userId) {
        const refused = needsOperator(request, reply);
        if (refused !== undefined) return refused;
      }
      const done = await run(
        command,
        { userId: session.userId },
        "user.revoke_sessions",
        async (tx) => {
          const rows = await tx<{ id: string }[]>`SELECT id FROM app_user WHERE id = ${id}`;
          if (rows.length === 0) return { result: false, audit: [] };
          await revokeAllSessions(tx as unknown as Sql, id, now());
          return { result: true, audit: [{ entityType: "user", entityId: id }] };
        },
      );
      return done ? reply.status(204).send() : fail(reply, 404, "not_found", request.id);
    },
  );
}
