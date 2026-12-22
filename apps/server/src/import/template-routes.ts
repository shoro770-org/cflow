import type { FastifyInstance, FastifyReply } from "fastify";
import { checkFile } from "./file-check.js";
import { parseUpload } from "./parse-upload.js";
import { templateSchema } from "./template.js";
import type { UploadGuard } from "./upload-guard.js";
import { DEFAULT_LIMITS, FileError, type ImportLimits } from "./types.js";

export interface TemplateRouteOptions {
  /** One file is read at a time, and each user has a number of uploads (ADR 0022). */
  uploads: UploadGuard;
  /** Provider codes that have a template, in display order. */
  providers: () => string[];
  /** The stored template of a provider code (data); undefined for an unknown provider. */
  templates: (provider: string) => unknown;
  limits?: Partial<ImportLimits>;
  /** Writes the standard error body (ADR 0006). */
  fail: (reply: FastifyReply, status: number, code: string, requestId: string) => FastifyReply;
}

/** Rows shown by "test against a sample" (provider-templates screen, section 2). */
export const SAMPLE_PREVIEW_ROWS = 10;

/** Dotted path of a validation issue: template field names only, never a value. */
function issuePaths(input: unknown): string[] | null {
  const parsed = templateSchema.safeParse(input);
  if (parsed.success) return null;
  return [...new Set(parsed.error.issues.map((issue) => issue.path.join(".")))];
}

/**
 * Template editor endpoints (M6-02, FR-IMP-04, FR-MGT-03). Nothing is stored: validation and the
 * sample test run in memory over the M2 schema and mapping engine, and the sample is dropped when the
 * response is sent (FR-IMP-11). Existing templates and ledger rows are never touched.
 */
export function registerTemplateRoutes(app: FastifyInstance, options: TemplateRouteOptions): void {
  const { fail } = options;
  const limits: ImportLimits = { ...DEFAULT_LIMITS, ...options.limits };

  app.get("/api/templates", async (request, reply) => {
    if (request.session === null) return fail(reply, 401, "unauthenticated", request.id);
    const items = options.providers().flatMap((provider) => {
      const template = options.templates(provider) as { kind?: unknown } | undefined;
      return template === undefined ? [] : [{ provider, kind: template.kind, status: "ready" }];
    });
    return { templates: items };
  });

  app.get<{ Params: { provider: string } }>("/api/templates/:provider", async (request, reply) => {
    if (request.session === null) return fail(reply, 401, "unauthenticated", request.id);
    const template = options.templates(request.params.provider);
    if (template === undefined) return fail(reply, 404, "not_found", request.id);
    return { provider: request.params.provider, template };
  });

  app.post<{ Body: { template?: unknown } | null }>(
    "/api/templates/validate",
    { config: { action: "template.validate" } },
    async (request, reply) => {
      if (request.session === null) return fail(reply, 401, "unauthenticated", request.id);
      const paths = issuePaths(request.body?.template);
      if (paths !== null)
        return reply.status(422).send({ error: { code: "template_invalid", paths } });
      return { valid: true };
    },
  );

  app.post<{ Body: { template?: unknown; ext?: unknown; sample?: unknown } | null }>(
    "/api/templates/test",
    {
      config: { action: "template.validate" },
      bodyLimit: limits.maxBytes * 2 + 4096,
      onRequest: options.uploads.limit("files"),
    },
    async (request, reply) => {
      if (request.session === null) return fail(reply, 401, "unauthenticated", request.id);
      const { template, ext, sample } = request.body ?? {};
      if (typeof ext !== "string" || !/^[a-z0-9]{1,5}$/.test(ext) || typeof sample !== "string") {
        return fail(reply, 400, "invalid_request", request.id);
      }
      const paths = issuePaths(template);
      if (paths !== null)
        return reply.status(422).send({ error: { code: "template_invalid", paths } });
      const bytes = Buffer.from(sample, "base64");
      try {
        checkFile(bytes, ext, limits);
        const result = await options.uploads.read(request.session.userId, () =>
          parseUpload({ bytes, extension: ext, template, limits }),
        );
        return {
          rows: result.rows.slice(0, SAMPLE_PREVIEW_ROWS).map((row) => ({
            line: row.line,
            date: row.originalDate,
            description: row.description,
            direction: row.direction,
            amountMinor: row.amountMinor.toString(),
            account: row.account,
            warnings: row.warnings,
          })),
          rowCount: result.rows.length,
          errors: result.errors,
          note: "next_import_only",
        };
      } catch (error) {
        // A refused sample keeps nothing and answers with a code (and the template's column label) only.
        if (error instanceof FileError) {
          return reply.status(422).send({
            error: { code: error.code, ...(error.column ? { column: error.column } : {}) },
          });
        }
        throw error;
      }
    },
  );
}
