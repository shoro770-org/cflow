import pino from "pino";

// ADR 0006 "Logs": an allow-list logger. Only these fields can reach a log line, and only when the value
// is a short identifier-like token or a number. Anything else is dropped (fail safe), so a description,
// amount, note, file name, query string or token can never be logged by accident.
const ALLOWED_FIELDS = [
  "requestId",
  "userId",
  "route",
  "method",
  "status",
  "durationMs",
  "count",
  "rowNumber",
  "reason",
  "code",
] as const;

export type LogField = (typeof ALLOWED_FIELDS)[number];
export type LogFields = Partial<Record<LogField, string | number>>;

const SAFE_TOKEN = /^[A-Za-z0-9_.:/*-]{1,80}$/;

export interface LogSink {
  write(line: string): void;
}

export interface AllowListLogger {
  log(event: string, fields?: Readonly<Record<string, unknown>>): void;
}

export function createLogger(sink: LogSink): AllowListLogger {
  const base = pino(
    { base: null, messageKey: "event", timestamp: pino.stdTimeFunctions.isoTime },
    sink,
  );
  return {
    log(event, fields = {}) {
      const safe: Record<string, string | number> = {};
      for (const name of ALLOWED_FIELDS) {
        const value = fields[name];
        if (typeof value === "number" && Number.isFinite(value)) safe[name] = value;
        else if (typeof value === "string" && SAFE_TOKEN.test(value)) safe[name] = value;
      }
      base.info(safe, SAFE_TOKEN.test(event) ? event : "invalid_event");
    },
  };
}
