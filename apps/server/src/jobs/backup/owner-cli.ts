import { loadConfig } from "../../config/index.js";
import { connect } from "../../db/client.js";
import { readBackupFile } from "./backup-file.js";
import { operatorCommand, OperatorError } from "./operator-command.js";
import { deleteOwner, restoreOwner } from "./owner-data.js";

// Operator commands for the data set of one user (operations runbook section 9).
const USAGE = `Usage:
  owner delete <e-mail or user id> --yes-delete-everything [--not-in-use]
  owner restore <e-mail> <file> [--identity-file <file>] [--yes-replace]`;

await operatorCommand(async () => {
  const args = process.argv.slice(2).filter((arg) => arg !== "--");
  const [command, who, file] = args;
  const config = loadConfig(process.env);
  // Both need the role that owns the tables (ADR 0023); the running server never has it.
  if (config.RELEASE_DATABASE_URL === undefined)
    throw new OperatorError("RELEASE_DATABASE_URL is required");
  if (who === undefined || who.startsWith("--")) throw new OperatorError(USAGE);
  const sql = connect(config.RELEASE_DATABASE_URL);
  const print = (what: string, result: unknown) =>
    process.stdout.write(`${what}: ${JSON.stringify(result)}\n`);
  try {
    if (command === "delete" && args.includes("--yes-delete-everything")) {
      const result = await deleteOwner(sql, who, { notInUse: args.includes("--not-in-use") });
      print("deleted", result);
      process.stdout.write(
        `Write down outside the database: user ${result.userId}, ${new Date().toISOString()} (runbook section 9)\n`,
      );
      if (result.rowsLeft > 0)
        throw new OperatorError(
          `${result.rowsLeft} rows were saved during the deletion: run it again with the user id`,
        );
    } else if (command === "restore" && file !== undefined && !file.startsWith("--")) {
      const bytes = await readBackupFile(file, args);
      print(
        "restored",
        await restoreOwner(sql, bytes, who, { replace: args.includes("--yes-replace") }),
      );
    } else throw new OperatorError(USAGE);
  } finally {
    await sql.end();
  }
});
