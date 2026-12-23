import { ACTIONS, type ActionName } from "@cflow/contracts";
import type { Sql } from "../db/client.js";
import { setOwner } from "../db/owner.js";

// The command layer (ADR 0004, ADR 0009): authorize, change and audit in ONE database transaction. A change
// without its audit entry cannot commit, and a refused action changes nothing and leaves no entry.
export interface Actor {
  /** Who acts: the audit entry names this user. */
  userId: string;
  /** Whose data set is open (ADR 0023). Defaults to the user's own; a data set shared with them comes later. */
  ownerId?: string;
}

/** The actor of a request: the session says who acts and whose data is open. */
export function actorOf(request: {
  session: { userId: string; ownerId: string } | null;
}): Required<Actor> {
  if (request.session === null) throw new Error("A change needs a session");
  return { userId: request.session.userId, ownerId: request.session.ownerId };
}

export const ownerOf = (actor: Actor): string => actor.ownerId ?? actor.userId;

export interface AuditDraft {
  entityType: string;
  entityId: string;
  changes?: readonly { field: string; old: unknown; new: unknown }[];
  reason?: string | null;
  operationId?: string | null;
  details?: Record<string, unknown>;
}

export type Tx = Parameters<Parameters<Sql["begin"]>[1]>[0];

/** The permission seam: V1 lets every household member do everything; a later policy plugs in here. */
export interface Policy {
  authorize(actor: Actor, action: ActionName): Promise<boolean> | boolean;
}

export const allowEverything: Policy = { authorize: () => true };

export class NotPermittedError extends Error {
  constructor(readonly action: ActionName) {
    super("Not permitted");
  }
}

export interface CommandDeps {
  sql: Sql;
  policy: Policy;
  now: () => Date;
}

const AUDIT_CHUNK = 1000;

export async function run<T>(
  deps: CommandDeps,
  actor: Actor,
  action: ActionName,
  change: (tx: Tx) => Promise<{ result: T; audit: readonly AuditDraft[] }>,
): Promise<T> {
  if (!Object.hasOwn(ACTIONS, action)) throw new Error("Unknown action");
  if (!(await deps.policy.authorize(actor, action))) throw new NotPermittedError(action);
  const occurredAt = deps.now();
  return (await deps.sql.begin(async (tx) => {
    await setOwner(tx, ownerOf(actor));
    const { result, audit } = await change(tx);
    // Bulk entries (an import of thousands of rows) go in chunks of one statement each.
    for (let from = 0; from < audit.length; from += AUDIT_CHUNK) {
      const rows = audit.slice(from, from + AUDIT_CHUNK).map((entry) => ({
        occurred_at: occurredAt,
        actor_user_id: actor.userId,
        action,
        entity_type: entry.entityType,
        entity_id: entry.entityId,
        changes: tx.json((entry.changes ?? []) as never),
        reason: entry.reason ?? null,
        operation_id: entry.operationId ?? null,
        details: tx.json((entry.details ?? {}) as never),
      }));
      await tx`INSERT INTO audit_entry ${tx(rows)}`;
    }
    return result;
  })) as T;
}
