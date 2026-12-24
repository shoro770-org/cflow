import pino from "pino";

// ADR 0006 "Logs": an allow-list logger. Only these fields can reach a log line, and only when the value has the
// shape of its field. Anything else is dropped (fail safe), so a description, amount, note, file name, query
// string or token can never be logged by accident.

type Shape = (value: unknown) => string | number | undefined;

const matching =
  (pattern: RegExp): Shape =>
  (value) =>
    typeof value === "string" && pattern.test(value) ? value : undefined;

const SAFE_TOKEN = /^[A-Za-z0-9_.:/*-]{1,80}$/;
/** A short identifier-like token or a number. */
const token: Shape = (value) =>
  typeof value === "number" && Number.isFinite(value) ? value : matching(SAFE_TOKEN)(value);

/** A word of our own code, such as a step or a reason: no digits, so never an amount or an account number. */
const WORD = /^[a-z][A-Za-z]*(_[a-z]+)*$/;
const word: Shape = (value) =>
  typeof value === "string" && value.length <= 40 && WORD.test(value) ? value : undefined;

/** Several such words: "expenseRules,mapping". */
const words: Shape = (value) =>
  Array.isArray(value) && value.length <= 10 && value.every((item) => word(item) !== undefined)
    ? value.join(",") || "none"
    : undefined;

/** Larger than any file the server reads; a larger number is not a count of ours. */
const MAX_COUNT = 100_000;
const isCount = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_COUNT;
const count: Shape = (value) => (isCount(value) ? value : undefined);

const MAX_RANGES = 20;
/** Row numbers of a file, as ranges: "2-7,10", with ",more" when there are too many to list. */
const rows: Shape = (value) => {
  if (!Array.isArray(value) || value.length === 0 || !value.every(isCount)) return undefined;
  const ranges: [number, number][] = [];
  for (const row of [...new Set(value)].sort((a, b) => a - b)) {
    const last = ranges[ranges.length - 1];
    if (last !== undefined && last[1] === row - 1) last[1] = row;
    else ranges.push([row, row]);
  }
  const listed = ranges.slice(0, MAX_RANGES).map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`));
  return [...listed, ...(ranges.length > MAX_RANGES ? ["more"] : [])].join(",");
};

/** Every field a log line may carry, with the shape of its value. A new field also goes into TC-SEC-010. */
const FIELDS = {
  requestId: token,
  userId: token,
  route: token,
  method: token,
  status: token,
  durationMs: token,
  count: token,
  rowNumber: token,
  reason: token,
  code: token,
  // An unexpected failure (`failureFields`).
  errorType: word,
  errorCode: matching(/^([0-9A-Z]{5}|E[A-Z]{3,20})$/),
  constraint: matching(/^[a-z][a-z0-9_]{0,62}$/),
  where: matching(/^[A-Za-z0-9-][A-Za-z0-9/-]*\.ts:[0-9]{1,5}$/),
  // One attempt at the history migration (migration/log.ts).
  attemptId: token,
  action: word,
  tryNumber: count,
  outcome: word,
  stage: word,
  step: word,
  move: word,
  files: words,
  file: word,
  extension: word,
  sizeKb: count,
  columns: count,
  fileRows: count,
  header: word,
  rows,
  repeated: word,
  problems: count,
  leftOut: count,
  rulesRead: count,
  rulesAdded: count,
  rulesPresent: count,
  categoriesAdded: count,
  categoriesPresent: count,
  rowsRead: count,
  rowsKept: count,
  otherYears: count,
  skippedLines: count,
  unclassified: count,
  unknownCategories: count,
  sources: count,
  sourcesKnown: count,
  accountsNew: count,
  accountsExisting: count,
  renamedCategories: count,
  added: count,
  duplicate: count,
  unparseable: count,
  missing: count,
  differing: count,
  differences: count,
} satisfies Record<string, Shape>;

export type LogField = keyof typeof FIELDS;
export const LOG_FIELDS = Object.keys(FIELDS) as readonly LogField[];

export interface LogSink {
  write(line: string): void;
}

export interface AllowListLogger {
  log(event: string, fields?: Readonly<Partial<Record<LogField, unknown>>>): void;
}

export function createLogger(sink: LogSink): AllowListLogger {
  const base = pino(
    { base: null, messageKey: "event", timestamp: pino.stdTimeFunctions.isoTime },
    sink,
  );
  return {
    log(event, fields = {}) {
      const safe: Record<string, string | number> = {};
      for (const name of LOG_FIELDS) {
        const value = FIELDS[name](fields[name]);
        if (value !== undefined) safe[name] = value;
      }
      base.info(safe, SAFE_TOKEN.test(event) ? event : "invalid_event");
    },
  };
}

/**
 * What may be logged of an unexpected failure: the class of the error, the code of the database or the system, the
 * name of the database rule that refused, and the place in our own code. Never the message: it can hold values.
 */
export function failureFields(error: unknown): Partial<Record<LogField, unknown>> {
  if (!(error instanceof Error)) return { errorType: "unknown" };
  const { code, constraint_name: constraint } = error as Error & {
    code?: unknown;
    constraint_name?: unknown;
  };
  const type = /^[A-Za-z]{1,30}$/.test(error.name) ? error.name : "Error";
  // The stack starts with the message, which can hold anything, so only what follows it is searched.
  const [, frames] = (error.stack ?? "").split(error.message === "" ? "\n" : error.message, 2);
  const place = /\/apps\/server\/src\/([A-Za-z0-9/-]+\.ts:[0-9]{1,5})/.exec(frames ?? "");
  return {
    errorType: type.charAt(0).toLowerCase() + type.slice(1),
    errorCode: code,
    constraint,
    where: place?.[1],
  };
}
