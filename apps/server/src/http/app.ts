import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import type { Config } from "../config/index.js";
import { createLogger, type LogSink } from "../logging/index.js";

export interface AppOptions {
  config: Config;
  logSink: LogSink;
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
};

function errorBody(code: keyof typeof GENERIC_MESSAGES, correlationId: string): ErrorBody {
  return { error: { code, message: GENERIC_MESSAGES[code] ?? "", correlationId } };
}

export async function buildApp({ config, logSink }: AppOptions): Promise<FastifyInstance> {
  const logger = createLogger(logSink);
  const app = Fastify({
    logger: false,
    genReqId: () => randomUUID(),
  });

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
    const status =
      typeof error.statusCode === "number" && error.statusCode < 500 ? error.statusCode : 500;
    const code = status === 500 ? "internal_error" : "invalid_request";
    logger.log("request_error", { requestId: request.id, status, code });
    return reply.status(status).send(errorBody(code, request.id));
  });

  app.get("/health", async () => ({ status: "ok" }));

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
