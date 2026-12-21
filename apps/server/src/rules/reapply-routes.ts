import type { FastifyInstance, FastifyReply } from "fastify";
import type { CommandDeps } from "../command/index.js";
import { applyReapply, parseReapplyScope, previewReapply, ReapplyError } from "./reapply.js";

// HTTP surface of re-apply (M3-06). A preview writes nothing and leaves no audit entry; the confirm carries the
// preview's counts. Both routes are under the catalog action `rule.reapply`. Thin: validate the shape, call the
// service, map its errors.

const STATUS: Record<string, number> = {
  invalid_scope: 400,
  not_found: 404,
  confirmation_required: 409,
  preview_stale: 409,
};

function fail(reply: FastifyReply, requestId: string, error: ReapplyError) {
  return reply.status(STATUS[error.code] ?? 400).send({
    error: { code: error.code, message: error.message, correlationId: requestId },
  });
}

const bad = (): Error => Object.assign(new Error("invalid request"), { statusCode: 400 });

const optionalBoolean = (value: unknown): boolean | undefined => {
  if (value !== undefined && typeof value !== "boolean") throw bad();
  return value;
};

const optionalCount = (value: unknown): number | undefined => {
  if (value === undefined) return undefined;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) throw bad();
  return value;
};

interface Body {
  scope?: unknown;
  includeApproved?: unknown;
  confirm?: unknown;
  expectedCount?: unknown;
  expectedApprovedCount?: unknown;
}

export function registerReapplyRoutes(app: FastifyInstance, deps: CommandDeps): void {
  const config = { action: "rule.reapply" as const };
  const actor = (request: { session: { userId: string } | null }) => ({
    userId: request.session?.userId ?? "",
  });
  const guarded = async <T>(
    request: { id: string },
    reply: FastifyReply,
    call: () => Promise<T>,
  ) => {
    try {
      return await call();
    } catch (error) {
      if (error instanceof ReapplyError) return fail(reply, request.id, error);
      throw error;
    }
  };

  app.post<{ Body: Body }>("/api/rules/reapply/preview", { config }, async (request, reply) => {
    const includeApproved = optionalBoolean(request.body?.includeApproved) ?? false;
    return guarded(request, reply, () =>
      previewReapply(deps, actor(request), parseReapplyScope(request.body?.scope), includeApproved),
    );
  });

  app.post<{ Body: Body }>("/api/rules/reapply", { config }, async (request, reply) => {
    const body = request.body ?? {};
    const includeApproved = optionalBoolean(body.includeApproved);
    const confirm = optionalBoolean(body.confirm);
    const expectedCount = optionalCount(body.expectedCount);
    const expectedApprovedCount = optionalCount(body.expectedApprovedCount);
    return guarded(request, reply, () =>
      applyReapply(deps, actor(request), {
        scope: parseReapplyScope(body.scope),
        ...(includeApproved === undefined ? {} : { includeApproved }),
        ...(confirm === undefined ? {} : { confirm }),
        ...(expectedCount === undefined ? {} : { expectedCount }),
        ...(expectedApprovedCount === undefined ? {} : { expectedApprovedCount }),
      }),
    );
  });
}
