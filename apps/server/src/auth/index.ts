import { randomUUID } from "node:crypto";
import fastifyCookie from "@fastify/cookie";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Config } from "../config/index.js";
import type { Sql } from "../db/client.js";
import { readAs } from "../db/owner.js";
import type { AllowListLogger } from "../logging/index.js";
import { run, type Policy } from "../command/index.js";
import { readSettings } from "../settings/routes.js";
import { resolveIdentity } from "./allow-list.js";
import { Limiter } from "./limiter.js";
import { OidcFlow, type OidcTransaction } from "./oidc.js";
import {
  createSession,
  findSession,
  revokeSession,
  ABSOLUTE_SECONDS,
  type SessionInfo,
} from "./sessions.js";

declare module "fastify" {
  interface FastifyRequest {
    session: SessionInfo | null;
  }
}

export interface AuthOptions {
  config: Config;
  sql: Sql;
  logger: AllowListLogger;
  now: () => Date;
  policy: Policy;
  // Called on a generic failure body: keeps the error format owned by the HTTP layer.
  fail: (reply: FastifyReply, status: number, code: string, requestId: string) => FastifyReply;
}

const SIGN_IN_LIMIT = { max: 10, windowMs: 10 * 60 * 1000 };
const DENIED_LIMIT = { max: 5, windowMs: 60 * 60 * 1000 };
const DENIED_BLOCK_MS = 15 * 60 * 1000;
const API_LIMIT = { max: 600, windowMs: 60 * 1000 };
const TRANSACTION_TTL_MS = 10 * 60 * 1000;
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** Paths that need no session: sign-in itself, the health probe and the static web app. */
function needsSession(url: string): boolean {
  const path = url.split("?")[0] ?? "";
  return path.startsWith("/api/") && !path.startsWith("/api/auth/");
}

export async function registerAuth(app: FastifyInstance, options: AuthOptions): Promise<void> {
  const { config, sql, logger, now, policy, fail } = options;
  const deps = { sql, policy, now };
  const secure = config.secure;
  const sessionCookie = secure ? "__Host-session" : "session";
  const limiter = new Limiter();
  const oidc = new OidcFlow(config);
  const transactions = new Map<
    string,
    { transaction: OidcTransaction; expires: number; reconfirm: boolean }
  >();

  await app.register(fastifyCookie);
  app.decorateRequest("session", null);

  // Security headers (ADR 0004): strict CSP without inline script, HSTS, no sniffing, no framing, no referrer.
  app.addHook("onSend", async (request, reply) => {
    // Figures and pages are never kept by the browser: after a sign-out nothing is left to show again.
    if (request.url.startsWith("/api/") || String(reply.getHeader("content-type")).includes("html"))
      reply.header("cache-control", "no-store");
    reply.header(
      "content-security-policy",
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    reply.header("x-content-type-options", "nosniff");
    reply.header("x-frame-options", "DENY");
    reply.header("referrer-policy", "no-referrer");
    if (secure) reply.header("strict-transport-security", "max-age=31536000");
  });

  // Plain HTTP is redirected to HTTPS behind the host's TLS terminator (ADR 0022 "Transport").
  app.addHook("onRequest", async (request, reply) => {
    if (secure && request.headers["x-forwarded-proto"] === "http" && request.url !== "/health") {
      const host = request.headers.host ?? "";
      return reply.redirect(`https://${host}${request.url}`, 308);
    }
    return undefined;
  });

  // Session gate: no data without a valid session; unsafe methods also need the anti-forgery proof.
  app.addHook("onRequest", async (request, reply) => {
    const token = request.cookies[sessionCookie];
    request.session = token === undefined ? null : await findSession(sql, token, now());
    if (!needsSession(request.url)) return undefined;
    if (request.session === null) return fail(reply, 401, "unauthenticated", request.id);
    const wait = limiter.hit(`api:${request.session.sessionId}`, API_LIMIT, now().getTime());
    if (wait > 0) return tooMany(reply, request, wait);
    return enforceCsrf(request, reply);
  });

  function tooMany(reply: FastifyReply, request: FastifyRequest, wait: number) {
    reply.header("retry-after", String(wait));
    return fail(reply, 429, "too_many_requests", request.id);
  }

  function enforceCsrf(request: FastifyRequest, reply: FastifyReply) {
    if (!UNSAFE_METHODS.has(request.method) || request.session === null) return undefined;
    const origin = request.headers.origin;
    const own =
      config.PUBLIC_BASE_URL === undefined ? undefined : new URL(config.PUBLIC_BASE_URL).origin;
    const foreign = origin !== undefined && own !== undefined && origin !== own;
    if (foreign || request.headers["x-csrf-token"] !== request.session.csrfToken) {
      return fail(reply, 403, "csrf", request.id);
    }
    return undefined;
  }

  app.get("/api/auth/google/start", async (request, reply) => {
    const wait = limiter.hit(`signin:${request.ip}`, SIGN_IN_LIMIT, now().getTime());
    if (wait > 0) return tooMany(reply, request, wait);
    // `reconfirm=1` asks Google to authenticate again (sensitive actions, ADR 0022) and returns to the settings.
    const reconfirm = (request.query as { reconfirm?: string }).reconfirm === "1";
    const { url, transaction } = await oidc.begin(reconfirm);
    const id = randomUUID();
    transactions.set(id, {
      transaction,
      expires: now().getTime() + TRANSACTION_TTL_MS,
      reconfirm,
    });
    reply.setCookie("oidc_tx", id, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/api/auth",
      maxAge: 600,
    });
    return reply.redirect(url.toString(), 303);
  });

  app.get("/api/auth/google/callback", async (request, reply) => {
    const wait = limiter.hit(`signin:${request.ip}`, SIGN_IN_LIMIT, now().getTime());
    if (wait > 0) return tooMany(reply, request, wait);
    const id = request.cookies["oidc_tx"];
    const pending = id === undefined ? undefined : transactions.get(id);
    if (id !== undefined) transactions.delete(id);
    reply.clearCookie("oidc_tx", { path: "/api/auth" });
    if (pending === undefined || pending.expires < now().getTime()) {
      logger.log("sign_in_failed", { requestId: request.id, reason: "no_transaction" });
      return reply.redirect("/login?error=failed", 303);
    }
    let resolution;
    try {
      const callbackUrl = new URL(request.url, config.PUBLIC_BASE_URL);
      const identity = await oidc.complete(callbackUrl, pending.transaction);
      resolution = await resolveIdentity(sql, identity, config.BOOTSTRAP_EMAIL, now());
    } catch {
      // Provider errors, a cancelled consent, a bad state or token: a plain message, no details.
      logger.log("sign_in_failed", { requestId: request.id, reason: "provider_error" });
      return reply.redirect("/login?error=failed", 303);
    }
    if (!resolution.ok) {
      const blocked = limiter.hit(
        `denied:${request.ip}`,
        DENIED_LIMIT,
        now().getTime(),
        DENIED_BLOCK_MS,
      );
      logger.log("sign_in_denied", { requestId: request.id, reason: resolution.reason });
      if (blocked > 0) return tooMany(reply, request, blocked);
      return reply.redirect("/login?error=not_allowed", 303);
    }
    if (resolution.event !== undefined)
      logger.log(resolution.event, { requestId: request.id, userId: resolution.userId });
    const session = await run(deps, { userId: resolution.userId }, "auth.sign_in", async (tx) => ({
      result: await createSession(tx, resolution.userId, now()),
      audit: [{ entityType: "user", entityId: resolution.userId }],
    }));
    reply.setCookie(sessionCookie, session.token, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: ABSOLUTE_SECONDS,
    });
    logger.log("sign_in", { requestId: request.id, userId: resolution.userId });
    return reply.redirect(pending.reconfirm ? "/settings/users" : "/", 303);
  });

  app.get("/api/session", async (request) => {
    const session = request.session;
    // The gate guarantees a session on /api/ routes. The charity choice comes along, because the menu depends on it.
    const { charityTracking } = await readAs(sql, request, readSettings);
    return {
      user: { id: session?.userId, displayName: session?.displayName ?? null },
      csrfToken: session?.csrfToken,
      charityTracking,
    };
  });

  app.post("/api/auth/logout", { config: { action: "auth.sign_out" } }, async (request, reply) => {
    const session = request.session;
    if (session === null) return fail(reply, 401, "unauthenticated", request.id);
    const refused = enforceCsrf(request, reply);
    if (refused !== undefined) return refused;
    await run(deps, { userId: session.userId }, "auth.sign_out", async (tx) => ({
      result: await revokeSession(tx, session.sessionId, now()),
      audit: [{ entityType: "session", entityId: session.sessionId }],
    }));
    reply.clearCookie(sessionCookie, { path: "/" });
    return reply.status(204).send();
  });
}
