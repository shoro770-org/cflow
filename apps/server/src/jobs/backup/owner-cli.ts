import { loadConfig } from "../../config/index.js";
import { connect } from "../../db/client.js";
import { readBackupFile } from "./backup-file.js";
import { deleteOwner, restoreOwner } from "./owner-data.js";

// Operator commands for the data set of one user (operations runbook section 9):
//   pnpm --filter @cflow/server owner -- delete <e-mail> --yes-delete-everything
//   pnpm --filter @cflow/server owner -- restore <e-mail> <file> [--identity-file <file>]
const USAGE =
  "Usage: owner delete <e-mail> --yes-delete-everything | owner restore <e-mail> <file> [--identity-file <file>]";
const args = process.argv.slice(2).filter((arg) => arg !== "--");
const [command, email, file] = args;
const config = loadConfig(process.env);
// Both need the role that owns the tables (ADR 0023); the running server never has it.
if (config.RELEASE_DATABASE_URL === undefined) throw new Error("RELEASE_DATABASE_URL is required");
if (email === undefined) throw new Error(USAGE);
const sql = connect(config.RELEASE_DATABASE_URL);
try {
  if (command === "delete" && args.includes("--yes-delete-everything")) {
    process.stdout.write(`deleted: ${JSON.stringify(await deleteOwner(sql, email))}\n`);
  } else if (command === "restore" && file !== undefined) {
    const bytes = await readBackupFile(file, args);
    process.stdout.write(`restored: ${JSON.stringify(await restoreOwner(sql, bytes, email))}\n`);
  } else throw new Error(USAGE);
} finally {
  await sql.end();
}
