import { loadConfig } from "./config/index.js";
import { connect } from "./db/client.js";
import { migrate } from "./db/migrate.js";
import { buildApp } from "./http/app.js";
import { MAX_TEMPLATE } from "./import/index.js";
import { assertLimitedRole, enableRoleLogins, needsLimitedRole } from "./release/roles.js";

const config = loadConfig(process.env);
const ownerUrl = config.RELEASE_DATABASE_URL ?? config.DATABASE_URL;
// Migrations run in the release step (`pnpm release`); local development may set RUN_MIGRATIONS=true.
if (ownerUrl !== undefined && process.env["RUN_MIGRATIONS"] === "true") {
  const owner = connect(ownerUrl);
  await migrate(owner);
  await enableRoleLogins(owner, [config.DATABASE_URL, config.BACKUP_DATABASE_URL]);
  await owner.end();
}
const db = config.DATABASE_URL === undefined ? undefined : connect(config.DATABASE_URL);
// Except on a developer's own computer, the server refuses to start as a role that could see another user's rows.
if (db !== undefined && needsLimitedRole(config)) await assertLimitedRole(db);
const backupDb =
  config.BACKUP_DATABASE_URL === undefined ? undefined : connect(config.BACKUP_DATABASE_URL);
const app = await buildApp({
  config,
  logSink: process.stdout,
  // Provider templates by code (data, FR-IMP-04); only Max is ready in M2 (Q-091).
  importTemplates: (provider) => (provider === "max" ? MAX_TEMPLATE : undefined),
  ...(db === undefined ? {} : { db }),
  ...(backupDb === undefined ? {} : { backupDb }),
});
await app.listen({ port: config.PORT, host: config.HOST });
