import { loadConfig } from "./config/index.js";
import { connect } from "./db/client.js";
import { migrate } from "./db/migrate.js";
import { buildApp } from "./http/app.js";
import { MAX_TEMPLATE } from "./import/index.js";

const config = loadConfig(process.env);
const db = config.DATABASE_URL === undefined ? undefined : connect(config.DATABASE_URL);
// Migrations run in the release step (`pnpm release`); local development may set RUN_MIGRATIONS=true.
if (db !== undefined && process.env["RUN_MIGRATIONS"] === "true") await migrate(db);
const app = await buildApp({
  config,
  logSink: process.stdout,
  // Provider templates by code (data, FR-IMP-04); only Max is ready in M2 (Q-091).
  importTemplates: (provider) => (provider === "max" ? MAX_TEMPLATE : undefined),
  ...(db === undefined ? {} : { db }),
});
await app.listen({ port: config.PORT, host: config.HOST });
