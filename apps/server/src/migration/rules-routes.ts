import type { FastifyInstance, FastifyReply } from "fastify";
import { actorOf, type CommandDeps } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { readAs } from "../db/owner.js";
import type { TableFile } from "../import/parse-core.js";
import { parseTables } from "../import/parse-upload.js";
import { FileError } from "../import/types.js";
import type { UploadGuard } from "../import/upload-guard.js";
import { interpretLegacyTable, LEGACY_BODY_LIMIT } from "./legacy-reader.js";
import { applyRulesMigration, loadExistingState, MigrationBlockedError } from "./rules-apply.js";
import { planRulesMigration, type RulesPlan, type RulesPlanInput } from "./rules-plan.js";
import { interpretMapping, interpretRules } from "./rules-reader.js";

// HTTP surface of the rules and mapping migration (M8-02, FR-MIG-03): the owner uploads the two rule lists and
// the mapping (and, optionally, the data sheet so that income categories can be told from expense ones). The
// preview writes nothing and leaves no audit entry; the run writes in one transaction. Both are admin work
// under the catalog action `rule.change`. Files travel as base64 inside one JSON body (no multipart, no
// temporary file); only counts, positions, codes and category names come back, never a rule's keyword.

export interface MigrationRouteDeps extends CommandDeps {
  sql: Sql;
  /** One file is read at a time, and each user has a number of uploads (ADR 0022). */
  uploads: UploadGuard;
}

interface FileField {
  ext?: unknown;
  data?: unknown;
}

interface Body {
  expenseRules?: FileField;
  incomeRules?: FileField;
  mapping?: FileField;
  dataSheet?: FileField;
}

const EXTENSION = /^[a-z0-9]{1,5}$/;
const bad = (): Error => Object.assign(new Error("invalid request"), { statusCode: 400 });

function decode(field: FileField | undefined, required: boolean): TableFile | null {
  if (field === undefined) {
    if (required) throw bad();
    return null;
  }
  if (
    typeof field.ext !== "string" ||
    !EXTENSION.test(field.ext) ||
    typeof field.data !== "string"
  ) {
    throw bad();
  }
  return { bytes: Buffer.from(field.data, "base64"), extension: field.ext };
}

export function registerMigrationRulesRoutes(app: FastifyInstance, deps: MigrationRouteDeps): void {
  const config = { action: "rule.change" as const, upload: "sheets" as const };
  const bodyLimit = LEGACY_BODY_LIMIT;
  const error = (
    reply: FastifyReply,
    status: number,
    code: string,
    requestId: string,
    extra = {},
  ) =>
    reply
      .status(status)
      .send({ error: { code, message: code, correlationId: requestId, ...extra } });

  /** Reads the uploaded files; null after the error reply was sent. */
  async function read(
    body: Body | undefined,
    reply: FastifyReply,
    requestId: string,
    gone: AbortSignal,
  ): Promise<Omit<RulesPlanInput, "existing"> | null> {
    const expense = decode(body?.expenseRules, true);
    const income = decode(body?.incomeRules, true);
    const mapping = decode(body?.mapping, true);
    const sheet = decode(body?.dataSheet, false);
    if (expense === null || income === null || mapping === null) throw bad();
    try {
      const files = [expense, income, mapping, ...(sheet === null ? [] : [sheet])];
      const [t1, t2, t3, t4] = await parseTables(files, {}, gone);
      const expenseRules = interpretRules(t1?.rows ?? [], t1?.lines ?? []);
      const incomeRules = interpretRules(t2?.rows ?? [], t2?.lines ?? []);
      const mapRead = interpretMapping(t3?.rows ?? [], t3?.lines ?? []);
      const errors = [
        ...expenseRules.errors.map((e) => ({ file: "expenseRules", ...e })),
        ...incomeRules.errors.map((e) => ({ file: "incomeRules", ...e })),
        ...mapRead.errors.map((e) => ({ file: "mapping", ...e })),
      ];
      if (errors.length > 0) {
        error(reply, 422, "unreadable_rows", requestId, { rows: errors });
        return null;
      }
      const sheetUse = new Map<string, { debit: number; credit: number }>();
      if (t4 !== undefined) {
        const data = interpretLegacyTable(t4.rows, t4.lines);
        for (const row of data.rows) {
          if (row.categoryName === null) continue;
          const use = sheetUse.get(row.categoryName) ?? { debit: 0, credit: 0 };
          sheetUse.set(row.categoryName, {
            debit: use.debit + (row.direction === "debit" ? 1 : 0),
            credit: use.credit + (row.direction === "credit" ? 1 : 0),
          });
        }
      }
      return {
        expenseRules: expenseRules.rows,
        incomeRules: incomeRules.rows,
        mapping: mapRead.rows,
        ...(sheet === null ? {} : { sheetUse }),
      };
    } catch (caught) {
      if (caught instanceof FileError) {
        error(reply, 422, caught.code, requestId);
        return null;
      }
      throw caught;
    }
  }

  const summary = (plan: RulesPlan) => ({
    counts: plan.counts,
    cleanup: plan.cleanup,
    issues: plan.issues,
    createParents: plan.createParents,
    createSubs: plan.createSubs,
  });

  app.post<{ Body: Body }>(
    "/api/migration/rules/preview",
    { config, bodyLimit },
    async (request, reply) => {
      const input = await deps.uploads.read(request, (gone) =>
        read(request.body, reply, request.id, gone),
      );
      if (input === null) return reply;
      const existing = await readAs(deps.sql, request, (db) => loadExistingState(db));
      const plan = planRulesMigration({ ...input, existing });
      return summary(plan);
    },
  );

  app.post<{ Body: Body }>(
    "/api/migration/rules/apply",
    { config, bodyLimit },
    async (request, reply) => {
      const input = await deps.uploads.read(request, (gone) =>
        read(request.body, reply, request.id, gone),
      );
      if (input === null) return reply;
      try {
        const { plan } = await applyRulesMigration(deps, actorOf(request), input);
        return summary(plan);
      } catch (caught) {
        if (caught instanceof MigrationBlockedError) {
          return error(reply, 409, "migration_blocked", request.id, { issues: caught.issues });
        }
        throw caught;
      }
    },
  );
}
