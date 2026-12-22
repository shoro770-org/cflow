import { createHash, timingSafeEqual } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { Limiter } from "../../auth/limiter.js";
import { RECONFIRM_MS } from "../../auth/sessions.js";
import { actorOf, NotPermittedError, run, type Policy } from "../../command/index.js";
import type { Config } from "../../config/index.js";
import type { Sql } from "../../db/client.js";
import { readAs } from "../../db/owner.js";
import type { AllowListLogger } from "../../logging/index.js";
import { backupStatus, runBackup } from "./index.js";
import { exportFullCopy } from "./export.js";
import { s3Store, type ObjectStore } from "./storage.js";

export interface BackupRouteDeps {
  config: Config;
  sql: Sql;
  /** The connection of the role that reads every owner's rows (ADR 0023); the scheduled backup needs it. */
  backupSql?: Sql | undefined;
  logger: AllowListLogger;
  now: () => Date;
  policy: Policy;
  store?: ObjectStore | undefined;
}

const TRIGGER_LIMIT = { max: 5, windowMs: 60 * 60 * 1000 };
const digest = (value: string) => createHash("sha256").update(value).digest();

export async function registerBackupRoutes(
  app: FastifyInstance,
  deps: BackupRouteDeps,
): Promise<void> {
  const { config, sql, backupSql, logger, now, policy } = deps;
  const limiter = new Limiter();
  // Users whose copy is being built right now: a copy is built whole in memory, so one at a time per user.
  const downloading = new Set<string>();
  const store =
    deps.store ??
    (config.BACKUP_S3_ENDPOINT !== undefined &&
    config.BACKUP_S3_BUCKET !== undefined &&
    config.BACKUP_S3_ACCESS_KEY_ID !== undefined &&
    config.BACKUP_S3_SECRET_ACCESS_KEY !== undefined
      ? s3Store({
          endpoint: config.BACKUP_S3_ENDPOINT,
          bucket: config.BACKUP_S3_BUCKET,
          accessKeyId: config.BACKUP_S3_ACCESS_KEY_ID,
          secretAccessKey: config.BACKUP_S3_SECRET_ACCESS_KEY,
        })
      : undefined);

  // The scheduler calls this once a day with the trigger token (ADR 0008). The token can only start a backup.
  app.post("/jobs/backup", { config: { action: "backup.run" } }, async (request, reply) => {
    const wait = limiter.hit("trigger", TRIGGER_LIMIT, now().getTime());
    if (wait > 0) {
      reply.header("retry-after", String(wait));
      return reply
        .status(429)
        .send({ error: { code: "too_many_requests", correlationId: request.id } });
    }
    const expected = config.BACKUP_TRIGGER_TOKEN;
    const given = (request.headers.authorization ?? "").replace(/^Bearer /, "");
    if (expected === undefined || !timingSafeEqual(digest(given), digest(expected))) {
      return reply
        .status(401)
        .send({ error: { code: "unauthenticated", correlationId: request.id } });
    }
    if (
      store === undefined ||
      backupSql === undefined ||
      config.BACKUP_AGE_PUBLIC_KEY === undefined
    ) {
      return reply
        .status(503)
        .send({ error: { code: "backup_not_configured", correlationId: request.id } });
    }
    const result = await runBackup({
      sql: backupSql,
      store,
      publicKey: config.BACKUP_AGE_PUBLIC_KEY,
      now,
    });
    logger.log("backup", { requestId: request.id, reason: result.failure ?? "ok" });
    return reply.status(result.ok ? 200 : 502).send({ ok: result.ok });
  });

  app.get("/api/backup/status", async (request) =>
    readAs(sql, request, (db) => backupStatus(db, now())),
  );

  // In-app copy of the user's own data (sensitive action: Google re-confirmation within 15 minutes, ADR 0022).
  app.get("/api/backup/download", async (request, reply) => {
    const session = request.session;
    if (session === null)
      return reply
        .status(401)
        .send({ error: { code: "unauthenticated", correlationId: request.id } });
    if (now().getTime() - session.lastSignInAt.getTime() > RECONFIRM_MS) {
      return reply
        .status(403)
        .send({ error: { code: "reconfirm_required", correlationId: request.id } });
    }
    const actor = actorOf(request);
    if (!(await policy.authorize(actor, "backup.download")))
      throw new NotPermittedError("backup.download");
    if (downloading.has(session.userId)) {
      reply.header("retry-after", "10");
      return reply
        .status(429)
        .send({ error: { code: "too_many_requests", correlationId: request.id } });
    }
    const at = now();
    downloading.add(session.userId);
    let zip: Uint8Array;
    try {
      // First the copy, then its record: a request that holds one database connection and waits for a second one
      // stops the whole server once a few of them run together.
      const bytes = await exportFullCopy(sql, at, session.ownerId);
      zip = await run({ sql, policy, now }, actor, "backup.download", async (tx) => {
        await tx`INSERT INTO backup_run (kind, started_at, finished_at, ok, size_bytes) VALUES ('download', ${at}, ${at}, true, ${bytes.length})`;
        return { result: bytes, audit: [{ entityType: "backup", entityId: "full-copy" }] };
      });
    } finally {
      downloading.delete(session.userId);
    }
    return reply
      .header("content-type", "application/zip")
      .header(
        "content-disposition",
        `attachment; filename="cflow-full-copy-${at.toISOString().slice(0, 10)}.zip"`,
      )
      .send(Buffer.from(zip));
  });
}
