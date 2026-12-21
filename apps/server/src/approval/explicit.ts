import type { ApprovedChangePreview, ApprovedChangeRow } from "@cflow/contracts";
import type { Tx } from "../command/index.js";
import { ApprovalError } from "./errors.js";

// The explicit paths that may change the category or flag of an approved row (FR-APR-04/06, ADR 0003). The
// database guard (migration 0006) refuses such a change unless the same database transaction set the variable
// below; nothing else sets it. A bulk caller (re-apply with "include approved", M3-06) previews the approved
// rows it would change, asks for confirmation, then enables the change; approved rows stay approved.

/** Lets this database transaction change the category and flag of approved rows; ends with the transaction. */
export async function allowApprovedChange(tx: Tx): Promise<void> {
  await tx`SELECT set_config('cflow.allow_approved_change', 'on', true)`;
}

export interface ProposedClassification {
  id: string;
  categoryId: string;
  maaserFlag: boolean;
}

/** The approved rows among the proposals whose category or flag would really change, before and after. */
export async function previewApprovedChanges(
  tx: Tx,
  proposals: readonly ProposedClassification[],
): Promise<ApprovedChangePreview> {
  if (proposals.length === 0) return { count: 0, rows: [] };
  const byId = new Map(proposals.map((p) => [p.id, p]));
  const current = await tx<{ id: string; category_id: string; maaser_flag: boolean }[]>`
    SELECT id, category_id, maaser_flag FROM transaction
    WHERE approval_state = 'approved' AND id IN ${tx([...byId.keys()])}
    ORDER BY original_date, id`;
  const rows: ApprovedChangeRow[] = [];
  for (const row of current) {
    const next = byId.get(row.id);
    if (next === undefined) continue;
    if (next.categoryId === row.category_id && next.maaserFlag === row.maaser_flag) continue;
    rows.push({
      id: row.id,
      before: { categoryId: row.category_id, maaserFlag: row.maaser_flag },
      after: { categoryId: next.categoryId, maaserFlag: next.maaserFlag },
    });
  }
  return { count: rows.length, rows };
}

export interface IncludeApprovedChoice {
  /** The explicit option; off by default every time and never remembered. */
  includeApproved?: boolean;
  confirm?: boolean;
  /** The count the user saw in the preview. */
  expectedCount?: number;
}

/**
 * Decides whether approved rows join a bulk change. Without the option they never do. With it, the change needs
 * confirmation and the previewed count must still hold (the preview count equals the rows changed); then the
 * guard is opened for this transaction. Returns true when approved rows are included.
 */
export async function resolveIncludeApproved(
  tx: Tx,
  preview: ApprovedChangePreview,
  choice: IncludeApprovedChoice,
): Promise<boolean> {
  if (choice.includeApproved !== true) return false;
  if (choice.confirm !== true)
    throw new ApprovalError(
      "confirmation_required",
      "Changing approved rows needs explicit confirmation",
    );
  if (choice.expectedCount !== preview.count)
    throw new ApprovalError("preview_stale", "The approved rows changed since the preview");
  if (preview.count > 0) await allowApprovedChange(tx);
  return true;
}
