import { DELETED_USER_EMAIL, type HistoryEntry } from "@cflow/contracts";
import type { Sql } from "../db/client.js";

// The change history of one audited item (FR-HIS-01, D-077): its audit entries oldest first, with who, when, the
// action, the previous and new value of each field and the reason. One reader for every item that has a history
// (M3-09 transactions; rules and categories); the screen filters and sorts the list like every list (FR-XC-01).

/** The items whose history can be read; the value is the audit trail's `entity_type`. */
export type HistoryEntity = "transaction" | "rule" | "category";

/** Fields whose values are category ids; they are also shown by the category's current name. */
const CATEGORY_FIELDS = new Set(["category", "target_category_id", "parent_id", "replacement_id"]);

/** The audited changes of one item in time order; category ids are shown by their current names. */
export async function entityHistory(
  sql: Sql,
  entityType: HistoryEntity,
  entityId: string,
): Promise<HistoryEntry[]> {
  const rows = await sql<
    {
      id: string;
      occurred_at: Date;
      actor_user_id: string;
      actor_name: string | null;
      action: string;
      reason: string | null;
      changes: { field: string; old: unknown; new: unknown }[];
    }[]
  >`
    SELECT e.id::text, e.occurred_at, e.actor_user_id, coalesce(u.display_name,
             CASE WHEN u.email NOT LIKE ${DELETED_USER_EMAIL} THEN u.email END) AS actor_name,
           e.action, e.reason, e.changes
    FROM audit_entry e LEFT JOIN app_user u ON u.id = e.actor_user_id
    WHERE e.entity_type = ${entityType} AND e.entity_id = ${entityId}
    ORDER BY e.occurred_at, e.id`;
  const ids = new Set<string>();
  for (const r of rows)
    for (const c of r.changes)
      if (CATEGORY_FIELDS.has(c.field))
        for (const v of [c.old, c.new]) if (typeof v === "string") ids.add(v);
  const names = new Map<string, string>();
  if (ids.size > 0) {
    const cats = await sql<{ id: string; label: string }[]>`
      SELECT c.id, CASE WHEN p.name IS NULL THEN c.name ELSE p.name || ' > ' || c.name END AS label
      FROM category c LEFT JOIN category p ON p.id = c.parent_id WHERE c.id IN ${sql([...ids])}`;
    for (const c of cats) names.set(c.id, c.label);
  }
  const label = (v: unknown): string | undefined =>
    typeof v === "string" ? names.get(v) : undefined;
  return rows.map((r) => ({
    id: r.id,
    occurredAt: r.occurred_at.toISOString(),
    actorId: r.actor_user_id,
    actorName: r.actor_name ?? "",
    action: r.action,
    reason: r.reason,
    changes: r.changes.map((c) =>
      CATEGORY_FIELDS.has(c.field)
        ? {
            ...c,
            ...(label(c.old) === undefined ? {} : { oldLabel: label(c.old) as string }),
            ...(label(c.new) === undefined ? {} : { newLabel: label(c.new) as string }),
          }
        : c,
    ),
  }));
}
