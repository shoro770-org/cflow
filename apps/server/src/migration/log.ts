import { randomUUID } from "node:crypto";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { parseDateCell } from "../import/cells.js";
import type { Cell, FileErrorCode, RawTable } from "../import/types.js";
import type { AllowListLogger, LogField } from "../logging/index.js";
import type { HistoryErrorCode, HistoryLoadRefusedError } from "./history-load.js";
import { text, type LegacyRowErrorCode } from "./legacy-reader.js";
import type { CleanupCode, PlanIssueCode, RulesPlan, RulesPlanInput } from "./rules-plan.js";
import type { TableIssue } from "./rules-reader.js";
import {
  DIRECTION_EXPENSE_WORD,
  DIRECTION_INCOME_WORD,
  FLAG_YES_WORD,
  TEMPLATE_HEADERS,
} from "./vocabulary.js";

// The log of the history migration (docs/operations/migration-log.md): enough to follow one attempt from the first file to the
// last step and to see what the person tried to do, without a word of what the files say. Every value here is a
// count, a row number, or a word of the closed lists below. A line is written per file and per kind of problem,
// never per row, because the host drops lines beyond a limit.

export type MigrationAction =
  | "rules_preview"
  | "rules_apply"
  | "history_preview"
  | "history_load"
  | "compat_check"
  | "accept"
  | "undo";

declare module "fastify" {
  interface FastifyContextConfig {
    /** The step of the history migration that this route is, for the log. */
    migration?: MigrationAction;
  }
}

/** The file fields of the wizard; `export` is the provider's file of the compatibility check. */
export const SHEET_FILES = ["expenseRules", "incomeRules", "mapping", "dataSheet"] as const;
export type SheetFile = (typeof SHEET_FILES)[number];
type FileName = SheetFile | "export";

type RowCode = TableIssue["code"] | LegacyRowErrorCode | HistoryErrorCode;
type Problem = RowCode | PlanIssueCode | FileErrorCode;

/** Every code that an answer of the wizard may carry. A code that is missing here does not compile. */
const CODES: Record<Exclude<Problem, RowCode> | HistoryLoadRefusedError["code"], true> &
  Record<string, true> = {
  empty_file: true,
  too_large: true,
  too_many_rows: true,
  too_many_columns: true,
  unsupported_type: true,
  invalid_encoding: true,
  parse_failed: true,
  parse_timeout: true,
  resource_limit: true,
  template_invalid: true,
  header_not_found: true,
  column_missing: true,
  column_repeated: true,
  column_moved: true,
  unknown_category: true,
  category_ambiguous: true,
  sub_in_two_parents: true,
  sub_kind_conflict: true,
  parent_kind_conflict: true,
  charity_rule_flagged: true,
  account_unusable: true,
  source_known: true,
  source_migrated: true,
  name_invalid: true,
  name_has_number: true,
  name_taken: true,
  provider_unknown: true,
  too_many_accounts: true,
  // Of the whole answer.
  unreadable_rows: true,
  migration_blocked: true,
  compat_check_failed: true,
  no_migration: true,
  not_found: true,
  already_undone: true,
  confirmation_required: true,
  confirmation_stale: true,
  invalid_request: true,
  unauthenticated: true,
  csrf: true,
  not_permitted: true,
  too_many_requests: true,
  too_many_uploads: true,
  busy: true,
  previous_upload: true,
  internal_error: true,
};

/** What a person may try to upload; anything else is "other", because the end of a file name can say something. */
const EXTENSIONS = ["csv", "xlsx", "xls", "xlsm", "ods", "numbers", "pdf", "txt"];

const HEADERS: Record<SheetFile, readonly (readonly string[])[]> = {
  expenseRules: TEMPLATE_HEADERS.rules,
  incomeRules: TEMPLATE_HEADERS.rules,
  mapping: TEMPLATE_HEADERS.mapping,
  dataSheet: TEMPLATE_HEADERS.dataSheet,
};

/** The first row, which the readers skip: the titles of our template, a row of data by mistake, or other titles. */
function headerOf(file: SheetFile, first: readonly Cell[] | undefined): string {
  if (first === undefined) return "none";
  if (HEADERS[file].some((titles) => titles.every((title, i) => text(first[i]) === title)))
    return "template";
  const isData =
    file === "dataSheet"
      ? parseDateCell(first[1] ?? null, "DD/MM/YYYY", 2000).ok ||
        [DIRECTION_EXPENSE_WORD, DIRECTION_INCOME_WORD].includes(text(first[6]))
      : file !== "mapping" && text(first[2]) === FLAG_YES_WORD;
  return isData ? "data" : "other";
}

/** The last column that holds anything, over the whole table. */
function widthOf(rows: RawTable["rows"]): number {
  let width = 0;
  for (const row of rows)
    for (let column = row.length; column > width; column -= 1)
      if (text(row[column - 1]) !== "") width = column;
  return width;
}

/** An attempt ends after an hour without a request of the wizard, or with a restart of the server. */
const ATTEMPT_IDLE_MS = 60 * 60_000;

interface Attempt {
  readonly id: string;
  lastAt: number;
  readonly tries: Map<MigrationAction, number>;
  /** The problems of the last try of each step, to see whether a corrected file still has them. */
  readonly problems: Map<string, Set<string>>;
}

/** The two rules steps read the same files, and so do the two history steps. */
const stepOf = (action: MigrationAction): string => action.replace(/_(preview|apply|load)$/, "");

type Counts = Partial<Record<LogField, number>>;
type Fields = Partial<Record<LogField, unknown>>;

/** What one request of the wizard did, gathered while it runs and written when its answer has gone. */
export class MigrationTrace {
  private readonly files = new Map<FileName, Fields>();
  private readonly found = new Map<string, { file: FileName; code: string; rows: number[] }>();
  private readonly left = new Map<string, { file: FileName; code: string; rows: number[] }>();
  private readonly counts: Counts = {};
  private stage = "receiving";
  private code: string | undefined;
  /** An undo is of any import; it is written only when it turns out to be the migration. */
  private belongs: boolean;

  constructor(
    private readonly logger: AllowListLogger,
    private readonly ids: Fields,
    private readonly attempt: Attempt,
    private readonly action: MigrationAction,
  ) {
    this.belongs = action !== "undo";
  }

  /** How far the request came: receiving, reading, checking, saving. */
  at(stage: "reading" | "checking" | "saving"): void {
    this.stage = stage;
  }

  /** The files as they came, before anything is read: so a refused one is in the log too. */
  received(file: FileName, extension: unknown, bytes: number): void {
    const known = typeof extension === "string" ? extension.toLowerCase() : "";
    this.files.set(file, {
      extension: EXTENSIONS.includes(known) ? known : "other",
      // Whole kilobytes, rounded up by the shift.
      sizeKb: (bytes + 1023) >> 10,
    });
  }

  /** The same for the files of a request body, where each is base64 text under its own name. */
  receivedIn(body: unknown): void {
    for (const file of SHEET_FILES) {
      const field = (body as Record<string, { ext?: unknown; data?: unknown } | null> | null)?.[
        file
      ];
      if (typeof field !== "object" || field === null) continue;
      const { ext, data } = field;
      this.received(file, ext, typeof data === "string" ? (data.length * 3) >> 2 : 0);
    }
  }

  /** The shape of a file that was read. */
  table(file: SheetFile, table: RawTable | undefined): void {
    if (table === undefined) return;
    this.files.set(file, {
      ...this.files.get(file),
      fileRows: table.rows.length,
      columns: widthOf(table.rows),
      header: headerOf(file, table.rows[0]),
    });
  }

  /** Something the person has to fix, once per kind with its rows (none for a problem of the whole file). */
  problem(file: FileName, code: Problem, row?: number): void {
    MigrationTrace.add(this.found, file, code, row);
  }

  /** Rules that the clean-up leaves out: not a problem, but often a question. */
  leftOut(file: FileName, code: CleanupCode, row?: number): void {
    MigrationTrace.add(this.left, file, code, row);
  }

  /** The numbers and the problems of a rules plan. */
  plan(plan: RulesPlan, input: Omit<RulesPlanInput, "existing">): void {
    const { counts } = plan;
    this.count({
      rulesRead: counts.rulesRead.expense + counts.rulesRead.income,
      rulesAdded: counts.rulesAdded,
      rulesPresent: counts.rulesAlreadyPresent,
      categoriesAdded: counts.parentsCreated + counts.subsCreated,
      categoriesPresent: counts.subsAlreadyPresent,
    });
    this.planProblems(plan.issues, input);
    for (const { list, position, code } of plan.cleanup)
      this.leftOut(...MigrationTrace.ruleRow(list, position, input, code));
  }

  planProblems(issues: RulesPlan["issues"], input: Omit<RulesPlanInput, "existing">): void {
    for (const { code, name, list, position } of issues) {
      if (list !== undefined && position !== undefined) {
        this.problem(...MigrationTrace.ruleRow(list, position, input, code));
        continue;
      }
      // Of a category: the rows of the mapping that name it. The name itself stays out.
      const same = (other: string) => other.toLowerCase() === name.toLowerCase();
      const rows = input.mapping.filter((m) =>
        same(code === "parent_kind_conflict" ? m.parent : m.sub),
      );
      for (const { line } of rows) this.problem("mapping", code, line);
      if (rows.length === 0) this.problem("mapping", code);
    }
  }

  count(counts: Counts): void {
    Object.assign(this.counts, counts);
  }

  /** The code of an answer that refuses. */
  refused(code: unknown): void {
    this.code = typeof code === "string" && Object.hasOwn(CODES, code) ? code : "other";
  }

  /** The import that is undone is the migration. */
  isMigration(): void {
    this.belongs = true;
  }

  write(status: number, durationMs: number): void {
    if (!this.belongs) return;
    const step = stepOf(this.action);
    const before = this.attempt.problems.get(step);
    for (const [file, fields] of this.files)
      this.logger.log("migration_file", { ...this.ids, file, ...fields });
    const lines = (event: string, items: MigrationTrace["found"]) => {
      let total = 0;
      for (const [key, { file, code, rows }] of items) {
        const count = Math.max(rows.length, 1);
        total += count;
        this.logger.log(event, {
          ...this.ids,
          file,
          code,
          count,
          rows,
          ...(event === "migration_problem"
            ? { repeated: before?.has(key) === true ? "yes" : "no" }
            : {}),
        });
      }
      return total;
    };
    const problems = lines("migration_problem", this.found);
    const leftOut = lines("migration_left_out", this.left);
    const done = status < 400;
    // A request that never got to the files says nothing about them.
    if (this.stage !== "receiving") this.attempt.problems.set(step, new Set(this.found.keys()));
    this.logger.log("migration_result", {
      ...this.ids,
      outcome: done ? "ok" : status === 500 ? "failed" : "refused",
      stage: done ? "done" : this.stage,
      status,
      code: this.code,
      durationMs,
      problems,
      leftOut,
      ...this.counts,
    });
  }

  private static add(
    into: MigrationTrace["found"],
    file: FileName,
    code: string,
    row: number | undefined,
  ): void {
    const key = `${file} ${code}`;
    const entry = into.get(key) ?? { file, code, rows: [] };
    if (row !== undefined) entry.rows.push(row);
    into.set(key, entry);
  }

  /** A rule by the row it has in the person's file, which is what they can look up. */
  private static ruleRow<C>(
    list: "expense" | "income",
    position: number,
    input: Omit<RulesPlanInput, "existing">,
    code: C,
  ): [SheetFile, C, number | undefined] {
    const rules = list === "expense" ? input.expenseRules : input.incomeRules;
    // Positions count from 1 over the rules as they were read.
    return [`${list}Rules`, code, rules[position - 1]?.line];
  }
}

const STEPS = ["intro", "rules", "transactions", "reconciliation", "compat"];
const MOVES = ["open", "next", "back", "skip", "files"];

export class MigrationLog {
  private readonly attempts = new Map<string, Attempt>();
  private readonly traces = new WeakMap<FastifyRequest, MigrationTrace>();

  constructor(
    private readonly logger: AllowListLogger,
    private readonly now: () => Date,
  ) {}

  /** The hooks, for the routes that name their step (`migration`). To add after the session check. */
  register(app: FastifyInstance): void {
    app.addHook("onRequest", async (request) => {
      const action = request.routeOptions.config.migration;
      if (action === undefined || request.session === null) return;
      const attempt = this.attemptOf(request.session.userId);
      const tryNumber = (attempt.tries.get(action) ?? 0) + 1;
      attempt.tries.set(action, tryNumber);
      const ids = { ...this.idsOf(request, attempt), action, tryNumber };
      this.traces.set(request, new MigrationTrace(this.logger, ids, attempt, action));
      // Without a result after it, the answer never went out: the server stopped or the browser left.
      if (action !== "undo") this.logger.log("migration_started", ids);
    });
    app.addHook("onSend", async (request, reply, payload) => {
      const trace = this.traces.get(request);
      if (trace === undefined || reply.statusCode < 400 || typeof payload !== "string") return;
      try {
        trace.refused((JSON.parse(payload) as { error?: { code?: unknown } }).error?.code);
      } catch {
        trace.refused(undefined);
      }
    });
    app.addHook("onResponse", async (request, reply) => {
      this.traces.get(request)?.write(reply.statusCode, reply.elapsedTime | 0);
    });
    // The page tells where the person is and which files they chose, by name of the field. Nothing is stored.
    app.post(
      "/api/migration/step",
      { config: { action: "migration.load" }, bodyLimit: 1024 },
      async (request, reply) => {
        const { step, move, files } = (request.body ?? {}) as Record<string, unknown>;
        const chosen = SHEET_FILES.filter((file) => Array.isArray(files) && files.includes(file));
        if (
          request.session !== null &&
          STEPS.includes(String(step)) &&
          MOVES.includes(String(move))
        )
          this.logger.log("migration_step", {
            ...this.idsOf(request, this.attemptOf(request.session.userId)),
            step,
            move,
            files: chosen,
          });
        return reply.status(204).send();
      },
    );
  }

  /** The trace of a request of a migration route. */
  of(request: FastifyRequest): MigrationTrace {
    const trace = this.traces.get(request);
    if (trace === undefined) throw new Error("A migration route names no step for the log");
    return trace;
  }

  private idsOf(request: FastifyRequest, attempt: Attempt): Fields {
    return { requestId: request.id, attemptId: attempt.id, userId: request.session?.userId };
  }

  private attemptOf(userId: string): Attempt {
    const now = this.now().getTime();
    for (const [user, { lastAt }] of this.attempts)
      if (now - lastAt > ATTEMPT_IDLE_MS) this.attempts.delete(user);
    const attempt = this.attempts.get(userId) ?? {
      id: randomUUID(),
      lastAt: now,
      tries: new Map(),
      problems: new Map(),
    };
    attempt.lastAt = now;
    this.attempts.set(userId, attempt);
    return attempt;
  }
}
