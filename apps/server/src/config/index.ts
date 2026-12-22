import { z } from "zod";

/**
 * A database address that the driver can read: user, host and database, and no broken escape. An address that does
 * not parse is refused here, by name, because the error of the URL parser repeats the whole value, password included.
 */
function isDatabaseUrl(value: string): boolean {
  try {
    const url = new URL(value);
    decodeURIComponent(url.password);
    return (
      ["postgres:", "postgresql:"].includes(url.protocol) &&
      decodeURIComponent(url.username) !== "" &&
      url.hostname !== "" &&
      /^\/[^/]+$/.test(url.pathname)
    );
  } catch {
    return false;
  }
}
const databaseUrl = z.string().refine(isDatabaseUrl);
/** A setting that was added at the host and left empty counts as not set. */
const emptyIsUnset = (value: unknown) => (value === "" ? undefined : value);

const ConfigSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().min(1).default("0.0.0.0"),
  // Directory of the built web app; absent in development and tests.
  WEB_DIST_DIR: z.string().min(1).optional(),
  // The running server connects as `cflow_app`, a role that owns no table (ADR 0023).
  DATABASE_URL: databaseUrl.optional(),
  // The role that owns the tables: migrations, the release step and a restore. The server never uses it.
  RELEASE_DATABASE_URL: databaseUrl.optional(),
  // The role `cflow_backup`, which reads every owner's rows: the backup job only.
  BACKUP_DATABASE_URL: databaseUrl.optional(),
  // Read by the release that gives the existing data an owner (migration 0010, runbook section 8): whose data it
  // is, and what happens to the other active users. Nothing is guessed: without them that release stops.
  MAIN_USER_EMAIL: z.preprocess(emptyIsUnset, z.string().trim().email().optional()),
  OTHER_USERS: z.preprocess(emptyIsUnset, z.enum(["deactivate", "empty-ledger"]).optional()),
  // Public address of the app (exact redirect URI base). Required whenever sign-in is configured.
  PUBLIC_BASE_URL: z.string().url().optional(),
  // Sign in with Google (ADR 0004). The client secret comes only from the environment (ADR 0005).
  OIDC_ISSUER: z.string().url().default("https://accounts.google.com"),
  OIDC_CLIENT_ID: z.string().min(1).optional(),
  OIDC_CLIENT_SECRET: z.string().min(1).optional(),
  // One-time setting that lets the first user in; also the owner's break-glass path (ADR 0004).
  BOOTSTRAP_EMAIL: z.string().email().optional(),
  // How many active users the operator may have at once (ADR 0023 decision 8).
  MAX_ACTIVE_USERS: z.preprocess(
    emptyIsUnset,
    z.coerce.number().int().min(1).max(1000).default(10),
  ),
  // Backups (ADR 0008): the trigger token only starts a backup; the age PUBLIC key encrypts it; the storage key is
  // write-only. No decryption key is ever configured here.
  BACKUP_TRIGGER_TOKEN: z.string().min(32).optional(),
  BACKUP_AGE_PUBLIC_KEY: z.string().startsWith("age1").optional(),
  BACKUP_S3_ENDPOINT: z.string().url().optional(),
  BACKUP_S3_BUCKET: z.string().min(1).optional(),
  BACKUP_S3_ACCESS_KEY_ID: z.string().min(1).optional(),
  BACKUP_S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  // Trust X-Forwarded-For (behind the host's proxy) so throttling sees the real client address. Defaults to on in production.
  TRUST_PROXY: z.enum(["true", "false"]).optional(),
  // Owner decision (first production deploys): a release may run without the off-site backup. Off by default.
  ALLOW_RELEASE_WITHOUT_BACKUP: z.enum(["true", "false"]).optional(),
  // Secure cookies, HSTS and the HTTP-to-HTTPS redirect. Defaults to on in production.
  COOKIE_SECURE: z.enum(["true", "false"]).optional(),
});

export type Config = z.infer<typeof ConfigSchema> & {
  secure: boolean;
  trustProxy: boolean;
  allowReleaseWithoutBackup: boolean;
};

export class ConfigError extends Error {}

/** Validates the environment at start-up. The message names the failing variables, never their values. */
export function loadConfig(env: Record<string, string | undefined>): Config {
  const parsed = ConfigSchema.safeParse(env);
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => issue.path.join(".")))];
    throw new ConfigError(`Invalid configuration: ${names.join(", ")}`);
  }
  return {
    ...parsed.data,
    allowReleaseWithoutBackup: parsed.data.ALLOW_RELEASE_WITHOUT_BACKUP === "true",
    trustProxy:
      (parsed.data.TRUST_PROXY ?? String(parsed.data.NODE_ENV === "production")) === "true",
    secure: (parsed.data.COOKIE_SECURE ?? String(parsed.data.NODE_ENV === "production")) === "true",
  };
}
