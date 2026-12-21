import type { ActionName, ApprovalAction } from "@cflow/contracts";
import type { FastifyInstance, FastifyReply } from "fastify";
import type { CommandDeps } from "../command/index.js";
import { ApprovalError, applyApproval, parseScope, previewApproval } from "./index.js";

// HTTP surface of approval (M3-07). One preview and one apply route per action, each under its catalog action;
// a preview writes nothing and leaves no audit entry. Thin: validate the shape, call the service, map its errors.

const STATUS: Record<string, number> = {
  invalid_scope: 400,
  not_found: 404,
  unclassified: 409,
  confirmation_required: 409,
  preview_stale: 409,
};

function fail(reply: FastifyReply, requestId: string, error: ApprovalError) {
  return reply.status(STATUS[error.code] ?? 400).send({
    error: { code: error.code, message: error.message, correlationId: requestId },
  });
}

const bad = (): Error => Object.assign(new Error("invalid request"), { statusCode: 400 });

interface Body {
  scope?: unknown;
  confirm?: unknown;
  expectedCount?: unknown;
}

export function registerApprovalRoutes(app: FastifyInstance, deps: CommandDeps): void {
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
      if (error instanceof ApprovalError) return fail(reply, request.id, error);
      throw error;
    }
  };

  for (const action of ["approve", "unapprove"] as const satisfies readonly ApprovalAction[]) {
    const name: ActionName = action === "approve" ? "transaction.approve" : "transaction.unapprove";
    const config = { action: name };

    app.post<{ Body: Body }>(
      `/api/approval/${action}/preview`,
      { config },
      async (request, reply) =>
        guarded(request, reply, () =>
          previewApproval(deps, actor(request), action, parseScope(request.body?.scope)),
        ),
    );

    app.post<{ Body: Body }>(`/api/approval/${action}`, { config }, async (request, reply) => {
      const { confirm, expectedCount } = request.body ?? {};
      if (confirm !== undefined && typeof confirm !== "boolean") throw bad();
      if (
        expectedCount !== undefined &&
        (typeof expectedCount !== "number" || !Number.isInteger(expectedCount) || expectedCount < 0)
      )
        throw bad();
      return guarded(request, reply, () =>
        applyApproval(deps, actor(request), {
          action,
          scope: parseScope(request.body?.scope),
          ...(confirm === undefined ? {} : { confirm }),
          ...(expectedCount === undefined ? {} : { expectedCount }),
        }),
      );
    });
  }
}
