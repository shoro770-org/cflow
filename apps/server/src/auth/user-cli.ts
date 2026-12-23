import { ConfigError, loadConfig } from "../config/index.js";
import { connect } from "../db/client.js";
import { changeAddress, handOver, UserCommandError } from "./user-admin.js";

// Operator commands on the list of users (operations runbook section 10).
const USAGE = `Usage:
  user change-address <old e-mail> <new e-mail>
  user hand-over <e-mail of the new operator>`;

try {
  const [command, first, second] = process.argv.slice(2).filter((arg) => arg !== "--");
  const { RELEASE_DATABASE_URL } = loadConfig(process.env);
  // The role that owns the tables (ADR 0023); the running server never has it.
  if (RELEASE_DATABASE_URL === undefined)
    throw new UserCommandError("RELEASE_DATABASE_URL is required");
  const changes = command === "change-address" && first !== undefined && second !== undefined;
  if (!changes && !(command === "hand-over" && first !== undefined))
    throw new UserCommandError(USAGE);
  const sql = connect(RELEASE_DATABASE_URL);
  try {
    if (changes) {
      const { active } = await changeAddress(sql, first, second, new Date());
      process.stdout.write(
        active
          ? "changed: sign in with the new address within 24 hours\n"
          : "changed: the user is removed, invite them at the new address in the application\n",
      );
    } else {
      await handOver(sql, first ?? "", new Date());
      process.stdout.write("changed: this user is the operator now\n");
    }
  } finally {
    await sql.end();
  }
} catch (error) {
  // A database error can carry a whole row: only our own words and a code are printed.
  const code = (error as { code?: unknown } | null)?.code;
  const text =
    error instanceof UserCommandError || error instanceof ConfigError
      ? error.message
      : `error ${typeof code === "string" ? code : "unknown"}`;
  process.stderr.write(`failed: ${text}\n`);
  process.exitCode = 1;
}
