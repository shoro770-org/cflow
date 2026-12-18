import { loadConfig } from "../config/index.js";
import { connect } from "../db/client.js";
import { createLogger } from "../logging/index.js";
import { releaseStep } from "./index.js";

// Runs before the new version starts (Docker command): pnpm --filter @cflow/server release
const config = loadConfig(process.env);
if (config.DATABASE_URL === undefined) throw new Error("DATABASE_URL is required for a release");
const logger = createLogger(process.stdout);
const sql = connect(config.DATABASE_URL);
try {
  // The off-site backup job arrives with F-08 and replaces this no-op; until then the release is not used on real data.
  const result = await releaseStep(sql, { backup: async () => undefined });
  logger.log("release", {
    count: result.applied.length,
    reason: result.unexpectedChanges.length > 0 ? "control_total_mismatch" : "ok",
  });
  if (result.unexpectedChanges.length > 0) process.exitCode = 1;
} finally {
  await sql.end();
}
