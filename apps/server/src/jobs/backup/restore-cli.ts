import { loadConfig } from "../../config/index.js";
import { connect } from "../../db/client.js";
import { migrate } from "../../db/migrate.js";
import { readBackupFile } from "./backup-file.js";
import { readFullCopy, restoreFullCopy } from "./export.js";
import { operatorCommand, OperatorError } from "./operator-command.js";

// Restore runbook (docs/runbooks/restore.md). An `.age` file needs the owner's identity file (the private key stays
// with the owner, never on the host).
const USAGE = "Usage: restore <backup.zip|backup.zip.age> [--identity-file <file>] [--one-user]";

await operatorCommand(async () => {
  const args = process.argv.slice(2).filter((arg) => arg !== "--");
  const file = args[0];
  if (file === undefined || file.startsWith("--")) throw new OperatorError(USAGE);
  const config = loadConfig(process.env);
  // The restore runs as the role that owns the tables (ADR 0023).
  const targetUrl = config.RELEASE_DATABASE_URL ?? config.DATABASE_URL;
  if (targetUrl === undefined)
    throw new OperatorError("RELEASE_DATABASE_URL must point at the new, empty database");
  const bytes = await readBackupFile(file, args);
  const { scope, createdAt } = readFullCopy(bytes);
  process.stdout.write(
    `the file holds ${scope === "one-user" ? "ONE user" : "the whole database"}, copied ${createdAt}\n`,
  );
  const sql = connect(targetUrl);
  try {
    await migrate(sql, { atomic: true });
    const counts = await restoreFullCopy(sql, bytes, { oneUser: args.includes("--one-user") });
    process.stdout.write(
      `restored: ${JSON.stringify(counts)}\nDelete again the users deleted after ${createdAt} (restore runbook step 3)\n`,
    );
  } finally {
    await sql.end();
  }
});
