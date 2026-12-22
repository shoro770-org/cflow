import { readFile } from "node:fs/promises";
import { loadConfig } from "../../config/index.js";
import { connect } from "../../db/client.js";
import { migrate } from "../../db/migrate.js";
import { decryptBackup } from "./encrypt.js";
import { restoreFullCopy } from "./export.js";

// Restore runbook (docs/runbooks/restore.md): pnpm --filter @cflow/server restore -- <file> [--identity-file <file>]
// An `.age` file needs the owner's identity file (the private key stays with the owner, never on the host).
const args = process.argv.slice(2).filter((arg) => arg !== "--");
const file = args[0];
const identityFlag = args.indexOf("--identity-file");
const identityFile = identityFlag >= 0 ? args[identityFlag + 1] : undefined;
if (file === undefined)
  throw new Error("Usage: restore <backup.zip|backup.zip.age> [--identity-file <file>]");

const config = loadConfig(process.env);
// The restore runs as the role that owns the tables (ADR 0023).
const targetUrl = config.RELEASE_DATABASE_URL ?? config.DATABASE_URL;
if (targetUrl === undefined)
  throw new Error("RELEASE_DATABASE_URL must point at the new, empty database");
let bytes: Uint8Array = await readFile(file);
if (file.endsWith(".age")) {
  if (identityFile === undefined) throw new Error("An .age file needs --identity-file");
  bytes = await decryptBackup(
    bytes,
    (await readFile(identityFile, "utf8"))
      .trim()
      .split("\n")
      .filter((l) => l.startsWith("AGE-SECRET-KEY-"))[0] ?? "",
  );
}
const sql = connect(targetUrl);
try {
  await migrate(sql, { atomic: true });
  const counts = await restoreFullCopy(sql, bytes);
  process.stdout.write(`restored: ${JSON.stringify(counts)}\n`);
} finally {
  await sql.end();
}
