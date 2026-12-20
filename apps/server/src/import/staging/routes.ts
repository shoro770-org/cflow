import type { FastifyInstance, FastifyReply } from "fastify";
import type { Sql } from "../../db/client.js";
import { parseUpload } from "../parse-upload.js";
import { DEFAULT_LIMITS, FileError, type ImportLimits } from "../types.js";
import { sqlLedgerReader, type LedgerReader } from "./ledger-reader.js";
import { buildPreview } from "./preview.js";
import { StagingStore } from "./store.js";

export interface ImportRouteOptions {
  sql: Sql;
  now: () => Date;
  store: StagingStore;
  /** The template of a provider code, as data (M2-03 supplies the real ones); undefined for an unknown provider. */
  templates: (provider: string) => unknown;
  limits?: Partial<ImportLimits>;
  /** Writes the standard error body (ADR 0006). */
  fail: (reply: FastifyReply, status: number, code: string, requestId: string) => FastifyReply;
  /** Overrides the ledger reader (tests only). */
  ledger?: LedgerReader;
}

const EXTENSION = /^[a-z0-9]{1,5}$/;
const TOKEN = /^[A-Za-z0-9_-]{20,64}$/;

/** Purge sweep period; expired entries are also dropped on every access. */
const SWEEP_MS = 60 * 1000;

/**
 * Preview endpoints of the import (FR-IMP-05, ADR 0006, ADR 0017 stage 5). The upload is a raw body
 * (no multipart, no temporary file); the file name never reaches the server in this step.
 */
export function registerImportRoutes(app: FastifyInstance, options: ImportRouteOptions): void {
  const { sql, store, templates, fail } = options;
  const limits: ImportLimits = { ...DEFAULT_LIMITS, ...options.limits };
  const ledger = options.ledger ?? sqlLedgerReader(sql);

  const sweep = setInterval(() => store.purgeExpired(), SWEEP_MS);
  sweep.unref();
  app.addHook("onClose", async () => clearInterval(sweep));

  // Logout drops everything staged in that session.
  app.addHook("onResponse", async (request, reply) => {
    if (
      request.routeOptions.url === "/api/auth/logout" &&
      reply.statusCode === 204 &&
      request.session !== null
    ) {
      store.purgeSession(request.session.sessionId);
    }
  });

  app.register(async (scope) => {
    scope.addContentTypeParser(
      "application/octet-stream",
      { parseAs: "buffer", bodyLimit: limits.maxBytes + 1 },
      (_request, body, done) => done(null, body),
    );

    scope.post<{ Querystring: { provider?: string; account?: string; ext?: string } }>(
      "/api/import/preview",
      { config: { action: "import.stage" }, bodyLimit: limits.maxBytes + 1 },
      async (request, reply) => {
        const session = request.session;
        if (session === null) return fail(reply, 401, "unauthenticated", request.id);
        const { provider, account, ext } = request.query;
        const body: unknown = request.body;
        if (
          typeof provider !== "string" ||
          typeof account !== "string" ||
          typeof ext !== "string" ||
          !EXTENSION.test(ext) ||
          !Buffer.isBuffer(body)
        ) {
          return fail(reply, 400, "invalid_request", request.id);
        }
        const template = templates(provider);
        if (template === undefined || (await ledger.accountProvider(account)) !== provider) {
          return fail(reply, 400, "invalid_request", request.id);
        }
        let parsed;
        try {
          parsed = await parseUpload({ bytes: body, extension: ext, template, limits });
        } catch (error) {
          // A refused file keeps nothing: no staging entry, no copy, only a code (FR-IMP-11).
          if (error instanceof FileError) return fail(reply, 422, error.code, request.id);
          throw error;
        }
        const staged = { provider, accountKey: account, parsed };
        const preview = await buildPreview(staged, ledger);
        const { token, expiresAt } = store.put(
          { userId: session.userId, sessionId: session.sessionId },
          staged,
        );
        return { token, expiresAt: expiresAt.toISOString(), preview };
      },
    );

    scope.get<{ Params: { token: string } }>(
      "/api/import/preview/:token",
      async (request, reply) => {
        const session = request.session;
        if (session === null) return fail(reply, 401, "unauthenticated", request.id);
        const staged = TOKEN.test(request.params.token)
          ? store.get(request.params.token, session.userId)
          : undefined;
        if (staged === undefined) return fail(reply, 404, "expired", request.id);
        return { preview: await buildPreview(staged, ledger) };
      },
    );

    scope.delete<{ Params: { token: string } }>(
      "/api/import/preview/:token",
      { config: { action: "import.cancel" } },
      async (request, reply) => {
        const session = request.session;
        if (session === null) return fail(reply, 401, "unauthenticated", request.id);
        const removed = TOKEN.test(request.params.token)
          ? store.cancel(request.params.token, session.userId)
          : false;
        if (!removed) return fail(reply, 404, "expired", request.id);
        return reply.status(204).send();
      },
    );
  });
}
