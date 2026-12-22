import { loadConfig } from "../config/index.js";
import { connect } from "../db/client.js";
import { runBackup } from "../jobs/backup/index.js";
import { s3Store } from "../jobs/backup/storage.js";
import { createLogger } from "../logging/index.js";
import { backupPolicy, releaseStep } from "./index.js";
import { enableRoleLogins } from "./roles.js";

// Runs before the new version starts (Docker command): pnpm --filter @cflow/server release
const config = loadConfig(process.env);
// The release runs as the role that owns the tables; the server itself uses DATABASE_URL (ADR 0023).
const releaseUrl = config.RELEASE_DATABASE_URL ?? config.DATABASE_URL;
if (releaseUrl === undefined) throw new Error("RELEASE_DATABASE_URL is required for a release");
const logger = createLogger(process.stdout);
const sql = connect(releaseUrl);

// The pre-release backup (ADR 0008 layer 4). In production a release without a working backup does not migrate.
async function backup(): Promise<void> {
  const policy = backupPolicy(config);
  if (policy === "refuse") throw new Error("Backup is not configured: refusing to release");
  if (policy === "skip") {
    logger.log("release_without_backup", { reason: "off_site_backup_not_configured" });
    return;
  }
  const {
    BACKUP_S3_ENDPOINT,
    BACKUP_S3_BUCKET,
    BACKUP_S3_ACCESS_KEY_ID,
    BACKUP_S3_SECRET_ACCESS_KEY,
    BACKUP_AGE_PUBLIC_KEY,
  } = config;
  if (
    BACKUP_S3_ENDPOINT === undefined ||
    BACKUP_S3_BUCKET === undefined ||
    BACKUP_S3_ACCESS_KEY_ID === undefined ||
    BACKUP_S3_SECRET_ACCESS_KEY === undefined ||
    BACKUP_AGE_PUBLIC_KEY === undefined
  ) {
    throw new Error("Backup is not configured: refusing to release");
  }
  const store = s3Store({
    endpoint: BACKUP_S3_ENDPOINT,
    bucket: BACKUP_S3_BUCKET,
    accessKeyId: BACKUP_S3_ACCESS_KEY_ID,
    secretAccessKey: BACKUP_S3_SECRET_ACCESS_KEY,
  });
  const result = await runBackup({
    sql,
    store,
    publicKey: BACKUP_AGE_PUBLIC_KEY,
    now: () => new Date(),
  });
  if (!result.ok)
    throw new Error(`Pre-release backup failed (${result.failure ?? "?"}): refusing to release`);
}

try {
  const result = await releaseStep(sql, {
    backup,
    settings: {
      "cflow.main_user_email": config.MAIN_USER_EMAIL,
      "cflow.other_users": config.OTHER_USERS,
    },
  });
  await enableRoleLogins(sql, [config.DATABASE_URL, config.BACKUP_DATABASE_URL]);
  logger.log("release", {
    count: result.applied.length,
    reason: result.unexpectedChanges.length > 0 ? "control_total_mismatch" : "ok",
  });
  if (result.unexpectedChanges.length > 0) process.exitCode = 1;
} finally {
  await sql.end();
}
