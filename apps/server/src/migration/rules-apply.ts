import { normalizeDescription } from "@cflow/domain/identity";
import { run, type Actor, type AuditDraft, type CommandDeps, type Tx } from "../command/index.js";
import { lockOwned } from "../db/owner.js";
import type { Sql } from "../db/client.js";
import { insertRule, lockList, readIncomeCounts } from "../rules/repository.js";
import {
  planRulesMigration,
  type ExistingState,
  type RulesPlan,
  type RulesPlanInput,
  type PlanIssue,
} from "./rules-plan.js";

type Q = Tx | Sql;

/** The database state the plan needs: active categories, the seeded system rules and the other rules. */
export async function loadExistingState(q: Q): Promise<ExistingState> {
  const categories = await q<
    {
      id: string;
      name: string;
      kind: "income" | "expense" | "transfer" | "unclassified";
      parentId: string | null;
      reservedKey: string | null;
    }[]
  >`SELECT id, name, kind, parent_id AS "parentId", reserved_key AS "reservedKey"
    FROM category WHERE status = 'active'`;
  const rules = await q<
    {
      list: "expense" | "income";
      keywordNorm: string;
      isSystem: boolean;
      targetName: string;
      targetReservedKey: string | null;
      maaserFlag: boolean;
    }[]
  >`SELECT r.list, r.keyword_norm AS "keywordNorm", r.is_system AS "isSystem",
           c.name AS "targetName", c.reserved_key AS "targetReservedKey", r.maaser_flag AS "maaserFlag"
    FROM rule r JOIN category c ON c.id = r.target_category_id`;
  const migrated = await q<
    { list: "expense" | "income"; sourcePosition: number; keywordNorm: string }[]
  >`SELECT details->>'list' AS list, (details->>'sourcePosition')::int AS "sourcePosition",
           details->>'sourceKeyword' AS "keywordNorm"
    FROM audit_entry
    WHERE entity_type = 'rule' AND details->>'migration' = 'true' AND details ? 'sourceKeyword'`;
  return {
    incomeCounts: await readIncomeCounts(q),
    migratedRules: migrated,
    categories,
    systemRules: rules.filter((r) => r.isSystem),
    rules: rules.filter((r) => !r.isSystem),
  };
}

/** The plan cannot run: something in the sheets must be fixed first (nothing was written). */
export class MigrationBlockedError extends Error {
  constructor(readonly issues: readonly PlanIssue[]) {
    super("migration_blocked");
  }
}

export interface RulesApplyResult {
  readonly plan: RulesPlan;
}

/**
 * Creates the missing parent and sub categories and adds the cleaned-up rules after the system rules, in the
 * legacy order, in ONE transaction (FR-MIG-03, FR-MIG-05). The plan is computed again inside the transaction
 * from the current state, so a re-run adds only what is missing. Rules never touch ledger rows.
 */
export function applyRulesMigration(
  deps: CommandDeps,
  actor: Actor,
  input: Omit<RulesPlanInput, "existing">,
): Promise<RulesApplyResult> {
  return run(deps, actor, "rule.change", async (tx) => {
    await lockOwned(tx, "migration:rules");
    const plan = planRulesMigration({ ...input, existing: await loadExistingState(tx) });
    if (plan.issues.length > 0) throw new MigrationBlockedError(plan.issues);

    const audit: AuditDraft[] = [];
    const parentIds = new Map<string, string>();
    const parentKey = (name: string, kind: string): string => `${kind}:${name.toLowerCase()}`;
    const existingParents = await tx<{ id: string; name: string; kind: string }[]>`
      SELECT id, name, kind FROM category WHERE status = 'active' AND parent_id IS NULL`;
    for (const p of existingParents) parentIds.set(parentKey(p.name, p.kind), p.id);

    for (const parent of plan.createParents) {
      const [row] = await tx<{ id: string }[]>`
        INSERT INTO category (name, kind) VALUES (${parent.name}, ${parent.kind}) RETURNING id`;
      const id = row?.id ?? "";
      parentIds.set(parentKey(parent.name, parent.kind), id);
      audit.push({
        entityType: "category",
        entityId: id,
        changes: [{ field: "created", old: null, new: { name: parent.name, kind: parent.kind } }],
        details: { migration: true },
      });
    }
    for (const sub of plan.createSubs) {
      const parentId = parentIds.get(parentKey(sub.parent, sub.kind)) ?? "";
      const [row] = await tx<{ id: string }[]>`
        INSERT INTO category (name, kind, parent_id) VALUES (${sub.name}, ${sub.kind}, ${parentId})
        RETURNING id`;
      const id = row?.id ?? "";
      audit.push({
        entityType: "category",
        entityId: id,
        changes: [{ field: "created", old: null, new: { name: sub.name, parentId } }],
        details: { migration: true },
      });
    }

    const targets = await tx<
      { id: string; name: string; reservedKey: string | null; parentId: string | null }[]
    >`SELECT id, name, reserved_key AS "reservedKey", parent_id AS "parentId"
      FROM category WHERE status = 'active'`;
    const targetId = (name: string, reserved: string | null): string => {
      const found =
        reserved !== null
          ? targets.find((t) => t.reservedKey === reserved)
          : targets.find((t) => t.parentId !== null && t.name.toLowerCase() === name.toLowerCase());
      if (found === undefined) throw new Error("planned target vanished");
      return found.id;
    };

    for (const list of ["expense", "income"] as const) {
      const existing = await lockList(tx, list);
      let position = existing.length;
      for (const rule of plan.rules.filter((r) => r.list === list)) {
        position += 1;
        const row = await insertRule(tx, {
          list,
          position,
          keyword: rule.keyword,
          wholeWord: false,
          targetCategoryId: targetId(rule.category, rule.targetReservedKey),
          maaserFlag: rule.maaserFlag,
          at: deps.now(),
          by: actor.userId,
        });
        audit.push({
          entityType: "rule",
          entityId: row.id,
          changes: [
            { field: "list", old: null, new: list },
            { field: "position", old: null, new: position },
            { field: "target_category_id", old: null, new: row.target_category_id },
            { field: "maaser_flag", old: null, new: row.maaser_flag },
          ],
          details: {
            migration: true,
            list,
            sourcePosition: rule.sourcePosition,
            sourceKeyword: normalizeDescription(rule.keyword),
          },
        });
      }
    }
    audit.push({
      entityType: "migration",
      entityId: "rules",
      details: { counts: plan.counts, cleanup: plan.cleanup },
    });
    return { result: { plan }, audit };
  });
}
