import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import { isActionName, type ActionName } from "@cflow/contracts";
import { registerAuth } from "../auth/index.js";
import { registerUserRoutes } from "../auth/users.js";
import { NotPermittedError, operatorManagesUsers, type Policy } from "../command/index.js";
import type { Config } from "../config/index.js";
import type { Sql } from "../db/client.js";
import { registerBackupRoutes } from "../jobs/backup/routes.js";
import type { ImportLimits, UploadLimits } from "../import/index.js";
import type { ObjectStore } from "../jobs/backup/storage.js";
import {
  BUSY_RETRY_SECONDS,
  registerHistoryRoutes,
  registerImportRoutes,
  StagingStore,
  UploadBusyError,
  UploadGuard,
  type UploadKind,
} from "../import/index.js";
import { registerTemplateRoutes } from "../import/template-routes.js";
import { MAX_TEMPLATE } from "../import/templates/max.js";
import { registerCategoryRoutes } from "../categories/routes.js";
import { registerRuleRoutes } from "../rules/routes.js";
import { registerReapplyRoutes } from "../rules/reapply-routes.js";
import { registerAcceptanceRoutes } from "../migration/acceptance.js";
import { registerCompatibilityRoutes } from "../migration/compat-check.js";
import { MigrationLog } from "../migration/log.js";
import { registerMigrationHistoryRoutes } from "../migration/history-routes.js";
import { registerMigrationRulesRoutes } from "../migration/rules-routes.js";
import { registerApprovalRoutes } from "../approval/routes.js";
import { dbRuleStore } from "../rules/store.js";
import { registerTransactionRoutes } from "../transactions/routes.js";
import { registerSettingsRoutes } from "../settings/routes.js";
import { registerCharitySettingsRoutes } from "../settings/charity-routes.js";
import { registerCharityRoutes, registerQueryRoutes } from "../query/index.js";
import { createLogger, failureFields, type LogSink } from "../logging/index.js";

declare module "fastify" {
  interface FastifyInstance {
    routeInventory: readonly string[];
    /** Mutating route -> catalog action (ADR 0004: a mutating route without an action fails registration). */
    actionRoutes: ReadonlyMap<string, ActionName>;
    /** Route that takes a file -> what it takes (a large body without `upload` fails registration). */
    uploadRoutes: ReadonlyMap<string, UploadKind>;
    /** The line of the uploads; null without a database. */
    uploads: UploadGuard | null;
  }
}

declare module "fastify" {
  interface FastifyContextConfig {
    action?: ActionName;
  }
}

export interface AppOptions {
  config: Config;
  logSink: LogSink;
  // With a database, sign-in and the session gate are active; tests inject a clock.
  db?: Sql;
  now?: () => Date;
  // The permission seam of the command layer (NFR-EXT-01); managing users is the operator's.
  policy?: Policy;
  // The connection of the backup job, as the role that reads every owner's rows; the job is off without it.
  backupDb?: Sql;
  // Off-site storage for the backup job; built from the configuration when omitted.
  backupStore?: ObjectStore;
  // Import templates by provider code (data, FR-IMP-04); the import preview is off without them.
  importTemplates?: (provider: string) => unknown;
  // Provider codes listed by the templates editor (default: max only).
  importProviders?: string[];
  // Upload limits override (tests only).
  importLimits?: Partial<ImportLimits>;
  // Overrides of the uploads per user and of the reading line (tests only).
  uploadLimits?: Partial<UploadLimits>;
}

// Error format (ADR 0006): a stable code, a generic message and a correlation id. Never a stack trace,
// SQL, file name, description, amount or path.
export interface ErrorBody {
  error: { code: string; message: string; correlationId: string };
}

const GENERIC_MESSAGES: Record<string, string> = {
  not_found: "Not found.",
  invalid_request: "The request is not valid.",
  internal_error: "Something went wrong.",
  unauthenticated: "Sign in is required.",
  csrf: "The request was refused.",
  not_permitted: "You are not permitted to do this.",
  too_many_requests: "Too many attempts. Try again later.",
  too_many_uploads: "Too many uploads. Try again later.",
  busy: "Other files are being read. Try again in a moment.",
  previous_upload: "Your previous file is still being read. Try again in a moment.",
  already_undone: "This import was already undone.",
  confirmation_required: "The undo needs the explicit confirmation of the full warning.",
  confirmation_stale: "The rows changed since the warning was shown. Review it again.",
};

/** The framework's own limit of a request body, for every route that names none. */
const DEFAULT_BODY_LIMIT = 1024 * 1024;

function errorBody(code: keyof typeof GENERIC_MESSAGES, correlationId: string): ErrorBody {
  return { error: { code, message: GENERIC_MESSAGES[code] ?? "", correlationId } };
}

function errorBodyFor(code: string, correlationId: string): ErrorBody {
  return {
    error: { code, message: GENERIC_MESSAGES[code] ?? "The request was refused.", correlationId },
  };
}

export async function buildApp({
  config,
  logSink,
  db,
  now = () => new Date(),
  policy = operatorManagesUsers,
  backupDb,
  backupStore,
  importTemplates,
  importProviders,
  importLimits,
  uploadLimits,
}: AppOptions): Promise<FastifyInstance> {
  const logger = createLogger(logSink);
  const inventory: string[] = [];
  const app = Fastify({
    logger: false,
    trustProxy: config.trustProxy,
    genReqId: () => randomUUID(),
  });

  // The application's own route registry (used by the access and action checks).
  const actionRoutes = new Map<string, ActionName>();
  const uploadRoutes = new Map<string, UploadKind>();
  app.addHook("onRoute", (route) => {
    for (const method of [route.method].flat()) {
      if (
        ["POST", "PUT", "PATCH", "DELETE"].includes(method) &&
        (route.url.startsWith("/api/") || route.url.startsWith("/jobs/"))
      ) {
        const action: unknown = route.config?.action;
        if (!isActionName(action)) {
          throw new Error(`Mutating route ${method} ${route.url} has no registered action`);
        }
        actionRoutes.set(`${method} ${route.url}`, action);
      }
      if (route.config?.upload !== undefined) {
        uploadRoutes.set(`${method} ${route.url}`, route.config.upload);
      } else if ((route.bodyLimit ?? 0) > DEFAULT_BODY_LIMIT) {
        // Many large bodies at once would fill the memory of the one instance (ADR 0022).
        throw new Error(`Route ${method} ${route.url} takes a large body without an upload kind`);
      }
      inventory.push(`${method} ${route.url}`);
    }
  });
  app.decorate("routeInventory", inventory);
  app.decorate("actionRoutes", actionRoutes);
  app.decorate("uploadRoutes", uploadRoutes);

  app.addHook("onResponse", async (request, reply) => {
    logger.log("request", {
      requestId: request.id,
      method: request.method,
      route: request.routeOptions.url ?? "unmatched",
      status: reply.statusCode,
      // Whole milliseconds of the request duration (truncated with a bit-or; not money).
      durationMs: reply.elapsedTime | 0,
    });
  });

  app.setErrorHandler(async (error: FastifyError, request, reply) => {
    if (error instanceof NotPermittedError) {
      logger.log("request_error", { requestId: request.id, status: 403, code: "not_permitted" });
      return reply.status(403).send(errorBodyFor("not_permitted", request.id));
    }
    if (error instanceof UploadBusyError) {
      reply.header("retry-after", String(BUSY_RETRY_SECONDS));
      return reply.status(503).send(errorBodyFor(error.code, request.id));
    }
    const status =
      typeof error.statusCode === "number" && error.statusCode < 500 ? error.statusCode : 500;
    const code = status === 500 ? "internal_error" : "invalid_request";
    logger.log("request_error", {
      requestId: request.id,
      status,
      code,
      ...(status === 500 ? failureFields(error) : {}),
    });
    return reply.status(status).send(errorBody(code, request.id));
  });

  if (db !== undefined) {
    await registerAuth(app, {
      config,
      sql: db,
      logger,
      now,
      policy,
      fail: (reply, status, code, requestId) =>
        reply.status(status).send(errorBodyFor(code, requestId)),
    });
  }

  app.get("/health", async () => ({ status: "ok" }));

  const uploads =
    db === undefined
      ? null
      : new UploadGuard(
          now,
          (reply, status, code, requestId) =>
            reply.status(status).send(errorBodyFor(code, requestId)),
          uploadLimits,
        );
  app.decorate("uploads", uploads);
  if (db !== undefined && uploads !== null) {
    // Before the line of the uploads, so that the log has the uploads that it refuses.
    const log = new MigrationLog(logger, now);
    log.register(app);
    // After the session check above, before any route: hooks run in the order they are added.
    app.addHook("onRequest", uploads.enter);
    app.addHook("onSend", uploads.leave);
    await registerBackupRoutes(app, {
      config,
      sql: db,
      backupSql: backupDb,
      logger,
      now,
      policy,
      store: backupStore,
    });
    registerUserRoutes(app, {
      sql: db,
      now,
      policy,
      maxActive: config.MAX_ACTIVE_USERS,
      fail: (reply, status, code, requestId) =>
        reply.status(status).send(errorBodyFor(code, requestId)),
    });
    registerQueryRoutes(app, { sql: db });
    registerCharityRoutes(app, { sql: db });
    registerCategoryRoutes(app, { sql: db, policy, now, rules: dbRuleStore });
    registerRuleRoutes(app, { sql: db, policy, now });
    registerReapplyRoutes(app, { sql: db, policy, now });
    registerMigrationRulesRoutes(app, { sql: db, policy, now, uploads, log });
    registerMigrationHistoryRoutes(app, { sql: db, policy, now, uploads, log });
    registerApprovalRoutes(app, { sql: db, policy, now });
    registerTransactionRoutes(app, { sql: db, policy, now });
    // The templates editor (M6-02) works in memory over the stored templates; Max is the first one (M2-03).
    const stored = (provider: string): unknown =>
      importTemplates === undefined
        ? provider === "max"
          ? MAX_TEMPLATE
          : undefined
        : importTemplates(provider);
    registerTemplateRoutes(app, {
      uploads,
      providers: () => (importProviders === undefined ? ["max"] : importProviders),
      templates: stored,
      ...(importLimits === undefined ? {} : { limits: importLimits }),
      fail: (reply, status, code, requestId) =>
        reply.status(status).send(errorBodyFor(code, requestId)),
    });
    registerCompatibilityRoutes(app, {
      log,
      uploads,
      sql: db,
      policy,
      now,
      templates: stored,
      ...(importLimits === undefined ? {} : { limits: importLimits }),
      fail: (reply, status, code, requestId) =>
        reply.status(status).send(errorBodyFor(code, requestId)),
    });
    registerAcceptanceRoutes(app, {
      sql: db,
      policy,
      now,
      templates: stored,
      fail: (reply, status, code, requestId) =>
        reply.status(status).send(errorBodyFor(code, requestId)),
    });
    registerSettingsRoutes(app, { sql: db, policy, now });
    registerHistoryRoutes(app, {
      log,
      sql: db,
      now,
      policy,
      fail: (reply, status, code, requestId) =>
        reply.status(status).send(errorBodyFor(code, requestId)),
    });
    registerCharitySettingsRoutes(app, { sql: db, policy, now });
    if (importTemplates !== undefined) {
      registerImportRoutes(app, {
        uploads,
        sql: db,
        now,
        store: new StagingStore(now),
        policy,
        templates: importTemplates,
        ...(importLimits === undefined ? {} : { limits: importLimits }),
        fail: (reply, status, code, requestId) =>
          reply.status(status).send(errorBodyFor(code, requestId)),
      });
    }
  }

  const staticRoot =
    config.WEB_DIST_DIR !== undefined && existsSync(config.WEB_DIST_DIR)
      ? resolve(config.WEB_DIST_DIR)
      : undefined;
  if (staticRoot !== undefined) await app.register(fastifyStatic, { root: staticRoot });
  // Single-page app: unknown non-API paths serve the shell; API paths keep the JSON error format.
  app.setNotFoundHandler(async (request, reply) => {
    if (staticRoot !== undefined && request.method === "GET" && !request.url.startsWith("/api/")) {
      return reply.sendFile("index.html");
    }
    return reply.status(404).send(errorBody("not_found", request.id));
  });

  return app;
}
