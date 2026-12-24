import type { FastifyInstance, FastifyReply } from "fastify";
import { actorOf, run, type CommandDeps, type Tx } from "../command/index.js";
import type { Sql } from "../db/client.js";
import { readAs } from "../db/owner.js";

// The acceptance gate of the history migration (M8-07, FR-MIG-07, migration spec sections 9 and 11): the owner
// accepts the migration only when no account that has a sample export (its provider has a template) carries a
// FAILED latest compatibility check. An account that was never checked has no sample yet; it is listed as
// skipped and does not block (spec section 9: providers without samples are skipped and listed).

export interface AcceptanceRouteDeps extends CommandDeps {
  sql: Sql;
  /** The template of a provider code; undefined while the provider has none. */
  templates: (provider: string) => unknown;
  fail: (reply: FastifyReply, status: number, code: string, requestId: string) => FastifyReply;
}

interface AccountCheck {
  key: string;
  displayName: string;
  provider: string;
  /** null: never checked. */
  passed: boolean | null;
}

interface Gate {
  /** The latest committed migration batch, or null while nothing was migrated. */
  batchId: string | null;
  accepted: { acceptedAt: string } | null;
  /** Accounts whose latest check failed: they block the acceptance. */
  blocking: { key: string; displayName: string }[];
  /** Accounts that could be checked (a template exists) but never were: skipped, listed. */
  unchecked: { key: string; displayName: string }[];
  canAccept: boolean;
}

async function readGate(deps: AcceptanceRouteDeps, db: Sql | Tx): Promise<Gate> {
  const sql = db as Sql;
  const [batch] = await sql<{ id: string }[]>`
    SELECT id FROM import_batch WHERE kind = 'migration' AND status = 'committed'
    ORDER BY committed_at DESC LIMIT 1`;
  const rows = await sql<AccountCheck[]>`
    SELECT a.key, a.display_name AS "displayName", a.provider_code AS provider, c.passed
    FROM account a
    LEFT JOIN LATERAL (
      SELECT passed FROM migration_check
      WHERE account_id = a.id ORDER BY checked_at DESC, id DESC LIMIT 1
    ) c ON true
    WHERE a.active ORDER BY a.display_name, a.key`;
  const checkable = rows.filter((r) => deps.templates(r.provider) !== undefined);
  const blocking = checkable.filter((r) => r.passed === false);
  const unchecked = checkable.filter((r) => r.passed === null);
  const accepted =
    batch === undefined
      ? undefined
      : (
          await sql<{ acceptedAt: Date }[]>`
            SELECT accepted_at AS "acceptedAt" FROM migration_acceptance
            WHERE batch_id = ${batch.id} ORDER BY accepted_at DESC LIMIT 1`
        )[0];
  const pick = (r: AccountCheck) => ({ key: r.key, displayName: r.displayName });
  return {
    batchId: batch?.id ?? null,
    accepted: accepted === undefined ? null : { acceptedAt: accepted.acceptedAt.toISOString() },
    blocking: blocking.map(pick),
    unchecked: unchecked.map(pick),
    canAccept: batch !== undefined && blocking.length === 0,
  };
}

const publicGate = (gate: Gate) => ({
  accepted: gate.accepted,
  blocking: gate.blocking,
  unchecked: gate.unchecked,
  canAccept: gate.canAccept,
});

export function registerAcceptanceRoutes(app: FastifyInstance, deps: AcceptanceRouteDeps): void {
  const { sql, fail } = deps;

  app.get("/api/migration/acceptance", async (request) => {
    return publicGate(await readAs(sql, request, (db) => readGate(deps, db)));
  });

  app.post(
    "/api/migration/accept",
    { config: { action: "migration.accept", migration: "accept" } },
    async (request, reply) => {
      const session = request.session;
      if (session === null) return fail(reply, 401, "unauthenticated", request.id);
      const outcome = await run(deps, actorOf(request), "migration.accept", async (tx) => {
        // The gate is read inside the transaction that records the acceptance.
        const gate = await readGate(deps, tx);
        if (gate.batchId === null) return { result: "no_migration" as const, audit: [] };
        if (gate.blocking.length > 0) return { result: "compat_check_failed" as const, audit: [] };
        if (gate.accepted !== null) return { result: "accepted" as const, audit: [] };
        const [row] = await tx<{ id: string }[]>`
        INSERT INTO migration_acceptance (batch_id, accepted_by, accepted_at, skipped_accounts)
        VALUES (${gate.batchId}, ${session.userId}, ${deps.now()},
          ${gate.unchecked.map((a) => a.key)}) RETURNING id`;
        return {
          result: "accepted" as const,
          audit: [
            {
              entityType: "import_batch",
              entityId: gate.batchId,
              details: { acceptance: row?.id ?? "", skipped: gate.unchecked.length },
            },
          ],
        };
      });
      if (outcome !== "accepted") return fail(reply, 409, outcome, request.id);
      return publicGate(await readAs(sql, request, (db) => readGate(deps, db)));
    },
  );
}
