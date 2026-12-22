import type { UploadGuard } from "../upload-guard.js";
import type { FastifyInstance, FastifyReply } from "fastify";
import type { Sql } from "../../db/client.js";
import { readAs } from "../../db/owner.js";
import { actorOf, allowEverything, type Policy } from "../../command/index.js";
import { CommitRefusedError, commitImport, type AdoptionChoice } from "../commit.js";
import { parseUpload } from "../parse-upload.js";
import { DEFAULT_LIMITS, FileError, type ImportLimits } from "../types.js";
import { sqlLedgerReader } from "./ledger-reader.js";
import { buildPreview } from "./preview.js";
import { StagingStore } from "./store.js";

export interface ImportRouteOptions {
  sql: Sql;
  /** One file is read at a time, and each user has a number of uploads (ADR 0022). */
  uploads: UploadGuard;
  now: () => Date;
  store: StagingStore;
  /** The template of a provider code, as data (M2-03 supplies the real ones); undefined for an unknown provider. */
  templates: (provider: string) => unknown;
  limits?: Partial<ImportLimits>;
  /** Writes the standard error body (ADR 0006). */
  fail: (reply: FastifyReply, status: number, code: string, requestId: string) => FastifyReply;
  /** Permission seam of the command layer (default: every member may do everything, V1). */
  policy?: Policy;
}

/** A file name for the history record: visible text, bounded (it is shown, never used as a path). */
const validFileName = (name: string): boolean =>
  name.length >= 1 && name.length <= 255 && ![...name].some((c) => c < " " || c === "\u007f");
const EXTENSION = /^[a-z0-9]{1,5}$/;
const TOKEN = /^[A-Za-z0-9_-]{20,64}$/;
const LEGACY_ID = /^t1_[0-9a-f]{32}$/;

/** The owner's confirmed adoption pairs from the commit body, or null when the shape is wrong. */
function adoptionChoices(value: unknown): AdoptionChoice[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 100_000) return null;
  const out: AdoptionChoice[] = [];
  for (const item of value as unknown[]) {
    const { line, legacyId } = (item ?? {}) as { line?: unknown; legacyId?: unknown };
    if (
      typeof line !== "number" ||
      !Number.isInteger(line) ||
      typeof legacyId !== "string" ||
      !LEGACY_ID.test(legacyId)
    ) {
      return null;
    }
    out.push({ line, legacyId });
  }
  return out;
}

/** Purge sweep period; expired entries are also dropped on every access. */
const SWEEP_MS = 60 * 1000;

/**
 * Preview endpoints of the import (FR-IMP-05, ADR 0006, ADR 0017 stage 5). The upload is a raw body
 * (no multipart, no temporary file); the file name never reaches the server in this step.
 */
export function registerImportRoutes(app: FastifyInstance, options: ImportRouteOptions): void {
  const { sql, store, templates, fail } = options;
  const limits: ImportLimits = { ...DEFAULT_LIMITS, ...options.limits };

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

    // What step 1 of the import screen offers: the providers (with whether their template is ready) and the
    // household's accounts. Nicknames only; account identifiers are never sent (FR-IMP-02, NFR-SEC-03).
    scope.get("/api/import/options", async (request, reply) => {
      if (request.session === null) return fail(reply, 401, "unauthenticated", request.id);
      const { providers, accounts } = await readAs(sql, request, async (db) => ({
        providers: await db<{ code: string; kind: "bank" | "card" }[]>`
          SELECT code, kind FROM provider WHERE NOT history_only ORDER BY kind DESC, code`,
        accounts: await db<{ key: string; displayName: string; provider: string }[]>`
          SELECT key, display_name AS "displayName", provider_code AS provider
          FROM account WHERE active ORDER BY display_name, key`,
      }));
      return {
        providers: providers.map((p) => ({ ...p, ready: templates(p.code) !== undefined })),
        accounts,
      };
    });

    scope.post<{ Querystring: { provider?: string; account?: string; ext?: string } }>(
      "/api/import/preview",
      {
        config: { action: "import.stage" },
        bodyLimit: limits.maxBytes + 1,
        onRequest: options.uploads.limit("files"),
      },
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
        if (
          template === undefined ||
          (await readAs(sql, request, (db) => sqlLedgerReader(db).accountProvider(account))) !==
            provider
        ) {
          return fail(reply, 400, "invalid_request", request.id);
        }
        let parsed;
        try {
          parsed = await options.uploads.read(session.userId, () =>
            parseUpload({ bytes: body, extension: ext, template, limits }),
          );
        } catch (error) {
          // A refused file keeps nothing: no staging entry, no copy, only a code (FR-IMP-11).
          if (error instanceof FileError) return fail(reply, 422, error.code, request.id);
          throw error;
        }
        const staged = { provider, accountKey: account, parsed };
        const preview = await readAs(sql, request, (db) =>
          buildPreview(staged, sqlLedgerReader(db)),
        );
        const { token, expiresAt } = store.put(
          { userId: session.userId, sessionId: session.sessionId },
          staged,
        );
        return { token, expiresAt: expiresAt.toISOString(), preview };
      },
    );

    scope.post<{ Body: { token?: unknown; fileName?: unknown; adoptions?: unknown } | null }>(
      "/api/import/commit",
      { config: { action: "import.commit" } },
      async (request, reply) => {
        const session = request.session;
        if (session === null) return fail(reply, 401, "unauthenticated", request.id);
        const { token, fileName } = request.body ?? {};
        const adoptions = adoptionChoices(request.body?.adoptions);
        if (
          adoptions === null ||
          typeof token !== "string" ||
          !TOKEN.test(token) ||
          (fileName !== undefined &&
            fileName !== null &&
            (typeof fileName !== "string" || !validFileName(fileName)))
        ) {
          return fail(reply, 400, "invalid_request", request.id);
        }
        // The token is single-use: taking it removes the staged rows, whatever happens next.
        const staged = store.take(token, session.userId);
        if (staged === undefined) return fail(reply, 404, "expired", request.id);
        try {
          const result = await commitImport(
            { sql, policy: options.policy ?? allowEverything, now: options.now },
            actorOf(request),
            staged,
            { fileName: fileName ?? null, templateSnapshot: templates(staged.provider) },
            adoptions,
          );
          return result;
        } catch (error) {
          if (error instanceof CommitRefusedError && error.code === "adoption_changed") {
            // The ledger changed since the preview: nothing was written; the staged file is gone, so the
            // owner uploads it again and reviews the new proposals.
            return fail(reply, 409, "adoption_changed", request.id);
          }
          if (error instanceof CommitRefusedError) {
            return fail(reply, 400, "invalid_request", request.id);
          }
          throw error;
        }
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
        return {
          preview: await readAs(sql, request, (db) => buildPreview(staged, sqlLedgerReader(db))),
        };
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
