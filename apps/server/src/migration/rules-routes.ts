import type { FastifyInstance, FastifyReply } from "fastify";
import type { CommandDeps } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { DEFAULT_LIMITS, FileError } from "../import/types.js";
import { readLegacySheet } from "./legacy-reader.js";
import { applyRulesMigration, loadExistingState, MigrationBlockedError } from "./rules-apply.js";
import { planRulesMigration, type RulesPlan, type RulesPlanInput } from "./rules-plan.js";
import { readLegacyMapping, readLegacyRules } from "./rules-reader.js";

// HTTP surface of the rules and mapping migration (M8-02, FR-MIG-03): the owner uploads the two rule lists and
// the mapping (and, optionally, the data sheet so that income categories can be told from expense ones). The
// preview writes nothing and leaves no audit entry; the run writes in one transaction. Both are admin work
// under the catalog action `rule.change`. Files travel as base64 inside one JSON body (no multipart, no
// temporary file); counts, positions, codes and category names come back, and the keyword of a rule only where the
// report or a problem points at that rule. The keywords are not kept in the audit entry of the run.

export interface MigrationRouteDeps extends CommandDeps {
  sql: Sql;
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

function decode(
  field: FileField | undefined,
  required: boolean,
): { bytes: Buffer; ext: string } | null {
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
  return { bytes: Buffer.from(field.data, "base64"), ext: field.ext };
}

export function registerMigrationRulesRoutes(app: FastifyInstance, deps: MigrationRouteDeps): void {
  const config = { action: "rule.change" as const };
  const maxBytes = DEFAULT_LIMITS.maxBytes;
  // Four files, each a third larger as base64.
  const bodyLimit = maxBytes * 6 + 4096;
  const actor = (request: { session: { userId: string } | null }) => ({
    userId: request.session?.userId ?? "",
  });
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
  ): Promise<Omit<RulesPlanInput, "existing"> | null> {
    const expense = decode(body?.expenseRules, true);
    const income = decode(body?.incomeRules, true);
    const mapping = decode(body?.mapping, true);
    const sheet = decode(body?.dataSheet, false);
    if (expense === null || income === null || mapping === null) throw bad();
    // The file in hand, so that a refusal names it: the person chose up to four.
    let file: keyof Body = "expenseRules";
    try {
      const expenseRules = await readLegacyRules(expense.bytes, expense.ext);
      file = "incomeRules";
      const incomeRules = await readLegacyRules(income.bytes, income.ext);
      file = "mapping";
      const mapRead = await readLegacyMapping(mapping.bytes, mapping.ext);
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
      if (sheet !== null) {
        file = "dataSheet";
        const data = await readLegacySheet(sheet.bytes, sheet.ext);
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
        error(reply, 422, caught.code, requestId, { file });
        return null;
      }
      throw caught;
    }
  }

  /** The rules that the clean-up report and the problems point at, as the person wrote them. */
  const namedRules = (plan: RulesPlan, input: Omit<RulesPlanInput, "existing">) =>
    (["expense", "income"] as const).flatMap((list) => {
      const named = new Set(
        [
          ...plan.cleanup.flatMap((c) => (c.list === list ? [c.position, c.duplicateOf] : [])),
          ...plan.issues.map((i) => (i.list === list ? i.position : undefined)),
        ].filter((position) => position !== undefined),
      );
      return (list === "expense" ? input.expenseRules : input.incomeRules)
        .filter((r) => named.has(r.position))
        .map(({ position, line, keyword, category }) => ({
          list,
          position,
          line,
          keyword,
          category,
        }));
    });

  const summary = (plan: RulesPlan, input: Omit<RulesPlanInput, "existing">) => ({
    counts: plan.counts,
    cleanup: plan.cleanup,
    issues: plan.issues,
    rules: namedRules(plan, input),
    createParents: plan.createParents,
    createSubs: plan.createSubs,
  });

  app.post<{ Body: Body }>(
    "/api/migration/rules/preview",
    { config, bodyLimit },
    async (request, reply) => {
      const input = await read(request.body, reply, request.id);
      if (input === null) return reply;
      const plan = planRulesMigration({ ...input, existing: await loadExistingState(deps.sql) });
      return summary(plan, input);
    },
  );

  app.post<{ Body: Body }>(
    "/api/migration/rules/apply",
    { config, bodyLimit },
    async (request, reply) => {
      const input = await read(request.body, reply, request.id);
      if (input === null) return reply;
      try {
        const { plan } = await applyRulesMigration(deps, actor(request), input);
        return summary(plan, input);
      } catch (caught) {
        if (caught instanceof MigrationBlockedError) {
          return error(reply, 409, "migration_blocked", request.id, { issues: caught.issues });
        }
        throw caught;
      }
    },
  );
}
