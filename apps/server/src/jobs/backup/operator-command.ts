import { ConfigError } from "../../config/index.js";

// What the operator's commands (owner-cli.ts, restore-cli.ts) and the backup job may say about a failure. A
// database error can carry the whole row that broke a rule, amount and description included, and the runbook asks
// the owner to pass messages on: only text written here, names of tables and rules, and codes get out.

/** A refusal in our own words: safe to print. `kind` is the short form for the log. */
export class OperatorError extends Error {
  constructor(
    message: string,
    readonly kind = "refused",
  ) {
    super(message);
  }
}

const field = (error: unknown, name: string): string | undefined => {
  const value = (error as Record<string, unknown> | null | undefined)?.[name];
  return typeof value === "string" ? value : undefined;
};

/** One word for the log: our own kind, the code of the database or the system, or the class of the error. */
export function errorKind(error: unknown): string {
  if (error instanceof OperatorError) return error.kind;
  return field(error, "code") ?? (error instanceof Error ? error.name : "unknown");
}

export function safeMessage(error: unknown): string {
  // A system error (no such file, no connection) names the file or address that the operator typed.
  if (
    error instanceof OperatorError ||
    error instanceof ConfigError ||
    (error instanceof Error && field(error, "syscall") !== undefined)
  )
    return error.message;
  const table = field(error, "table_name");
  const rule = field(error, "constraint_name");
  return [
    `error ${errorKind(error)}`,
    ...(table === undefined ? [] : [`table ${table}`]),
    ...(rule === undefined ? [] : [`rule ${rule}`]),
  ].join(", ");
}

/** Runs a command; a failure prints the safe message and ends the process with an error. */
export async function operatorCommand(work: () => Promise<void>): Promise<void> {
  try {
    await work();
  } catch (error) {
    process.stderr.write(`failed: ${safeMessage(error)}\n`);
    process.exitCode = 1;
  }
}
