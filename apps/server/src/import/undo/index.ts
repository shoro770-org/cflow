import { randomUUID } from "node:crypto";
import { run, type Actor, type AuditDraft, type CommandDeps } from "../../command/index.js";
import type { Sql } from "../../db/client.js";
import { lockOwned } from "../../db/owner.js";

// Undo of an import batch (FR-IMP-13, D-075). The preview is computed by the server from the stored rows;
// the removal needs the explicit confirmation of every number in it, is atomic, and leaves one audit entry per
// removed row plus one summary entry. The batch row stays in the history as "undone".

/**
 * "Manually modified" (FR-IMP-13: category, flag or notes changed by the user): the row's classification source
 * is manual, or it has a note. Every manual category or flag change (a direct edit, a bulk assignment, a restore)
 * marks the row manual, so a flag that a rule set at import is not manual work. Cleared marks are not listed
 * (the stored row no longer carries the mark).
 */
const MODIFIED = "(t.classification_source = 'manual' OR t.notes IS NOT NULL)";

export interface UndoRow {
  readonly id: string;
  readonly date: string;
  readonly description: string;
  readonly amountMinor: string;
  readonly direction: "debit" | "credit";
}
export interface UndoEffectiveRow extends UndoRow {
  readonly effectiveDate: string;
}

export interface UndoPreview {
  readonly batchId: string;
  readonly status: "committed" | "undone";
  /** Rows that will be removed (all rows of the batch). */
  readonly rowCount: number;
  /** Manually modified rows (category or flag changed by hand, or a note). */
  readonly modified: readonly UndoRow[];
  /** Approved rows; approved rows are removed too. */
  readonly approved: readonly UndoRow[];
  /** Rows with an effective date, with both dates. */
  readonly effectiveDated: readonly UndoEffectiveRow[];
  /** Later committed batches whose import skipped some of the rows that are removed now (D-075). */
  readonly alsoInLaterBatches: readonly { batchId: string; rows: number }[];
}

/** What the caller must echo back to confirm: the counts of the warning it was shown. */
export interface UndoConfirmation {
  readonly rows: number;
  readonly modified: number;
  readonly approved: number;
  readonly effectiveDated: number;
}

export class UndoError extends Error {
  constructor(
    readonly code: "not_found" | "already_undone" | "confirmation_required" | "confirmation_stale",
  ) {
    super(code);
  }
}

interface RawRow {
  id: string;
  date: string;
  description: string;
  amount: string;
  direction: "debit" | "credit";
  effective: string | null;
  is_modified: boolean;
  is_approved: boolean;
}

const toRow = (r: RawRow): UndoRow => ({
  id: r.id,
  date: r.date,
  description: r.description,
  amountMinor: r.amount,
  direction: r.direction,
});

type Reader = Sql | Parameters<Parameters<Sql["begin"]>[1]>[0];

async function computePreview(q: Reader, batchId: string, status: UndoPreview["status"]) {
  const rows = (await q.unsafe(
    `SELECT t.id, to_char(t.original_date, 'YYYY-MM-DD') AS date, t.description, t.amount_minor::text AS amount,
       t.direction, to_char(t.effective_date, 'YYYY-MM-DD') AS effective,
       ${MODIFIED} AS is_modified, (t.approval_state = 'approved') AS is_approved
     FROM transaction t WHERE t.import_batch_id = $1 ORDER BY t.original_date, t.id`,
    [batchId],
  )) as unknown as RawRow[];
  // A later batch recorded, in its report, which of its file rows matched an existing transaction (D-075).
  const later = await q<{ batch_id: string; rows: string }[]>`
    SELECT lb.id AS batch_id, count(*)::text AS rows
    FROM import_batch lb
    JOIN import_batch ob ON ob.id = ${batchId}
    CROSS JOIN LATERAL jsonb_array_elements(COALESCE(lb.report -> 'duplicates', '[]'::jsonb)) d
    JOIN transaction t ON t.id = d ->> 'existingId' AND t.import_batch_id = ob.id
    WHERE lb.status = 'committed' AND lb.id <> ob.id AND lb.committed_at >= ob.committed_at
    GROUP BY lb.id ORDER BY min(lb.committed_at), lb.id`;
  const preview: UndoPreview = {
    batchId,
    status,
    rowCount: rows.length,
    modified: rows.filter((r) => r.is_modified).map(toRow),
    approved: rows.filter((r) => r.is_approved).map(toRow),
    effectiveDated: rows
      .filter((r) => r.effective !== null)
      .map((r) => ({ ...toRow(r), effectiveDate: r.effective ?? "" })),
    alsoInLaterBatches: later.map((l) => ({ batchId: l.batch_id, rows: Number(l.rows) })),
  };
  return { preview, raw: rows };
}

/** Read-only warning of an undo; an undone batch has no rows and reports its status. */
export async function previewUndo(sql: Sql, batchId: string): Promise<UndoPreview | undefined> {
  const [batch] = await sql<{ status: UndoPreview["status"] }[]>`
    SELECT status FROM import_batch WHERE id = ${batchId}`;
  if (batch === undefined) return undefined;
  return (await computePreview(sql, batchId, batch.status)).preview;
}

const countsOf = (p: UndoPreview): UndoConfirmation => ({
  rows: p.rowCount,
  modified: p.modified.length,
  approved: p.approved.length,
  effectiveDated: p.effectiveDated.length,
});

/** True when the input carries all four counts as non-negative integers. */
export function isConfirmation(value: unknown): value is UndoConfirmation {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return ["rows", "modified", "approved", "effectiveDated"].every(
    (k) => Number.isInteger(v[k]) && (v[k] as number) >= 0,
  );
}

export interface UndoResult {
  readonly batchId: string;
  readonly removed: number;
}

/**
 * Removes the rows of one batch (FR-IMP-13, D-075) as the action `import.undo`. The batch is locked with the
 * same advisory lock as the commit (data set and provider), so a concurrent import and undo serialize (QR-09). Refused:
 * unknown batch, a batch already undone (nothing changes, no audit entry), a missing confirmation, or a
 * confirmation that does not match the rows as they are now (a stale warning).
 */
export async function undoImport(
  deps: CommandDeps,
  actor: Actor,
  batchId: string,
  input: { reason: string | null; confirm: UndoConfirmation | undefined },
): Promise<UndoResult> {
  return run(deps, actor, "import.undo", async (tx) => {
    const [peek] = await tx<{ provider_code: string | null }[]>`
      SELECT provider_code FROM import_batch WHERE id = ${batchId}`;
    if (peek === undefined) throw new UndoError("not_found");
    await lockOwned(tx, `import:${peek.provider_code ?? ""}`);
    const [batch] = await tx<{ status: UndoPreview["status"] }[]>`
      SELECT status FROM import_batch WHERE id = ${batchId} FOR UPDATE`;
    if (batch === undefined) throw new UndoError("not_found");
    if (batch.status === "undone") throw new UndoError("already_undone");
    if (input.confirm === undefined) throw new UndoError("confirmation_required");

    const { preview, raw } = await computePreview(tx, batchId, batch.status);
    const now = countsOf(preview);
    const given = input.confirm;
    if (
      given.rows !== now.rows ||
      given.modified !== now.modified ||
      given.approved !== now.approved ||
      given.effectiveDated !== now.effectiveDated
    ) {
      throw new UndoError("confirmation_stale");
    }

    // Old values of the rows whose work is lost, for the audit entries (ids and values only).
    const detail = await tx<
      { id: string; category_id: string; maaser_flag: boolean; notes: string | null }[]
    >`SELECT id, category_id, maaser_flag, notes FROM transaction WHERE import_batch_id = ${batchId}`;
    const detailOf = new Map(detail.map((d) => [d.id, d]));

    await tx`DELETE FROM transaction WHERE import_batch_id = ${batchId}`;
    await tx`UPDATE import_batch SET status = 'undone', undone_at = ${deps.now()}, undone_by = ${actor.userId},
      undo_reason = ${input.reason} WHERE id = ${batchId}`;

    const operationId = randomUUID();
    const audit: AuditDraft[] = raw.map((r) => {
      const d = detailOf.get(r.id);
      const entry: AuditDraft = {
        entityType: "transaction",
        entityId: r.id,
        operationId,
        reason: input.reason,
        details: {
          importBatchId: batchId,
          removed: true,
          modified: r.is_modified,
          approved: r.is_approved,
        },
      };
      if ((r.is_modified || r.is_approved) && d !== undefined) {
        entry.changes = [
          { field: "category_id", old: d.category_id, new: null },
          { field: "maaser_flag", old: d.maaser_flag, new: null },
          { field: "notes", old: d.notes, new: null },
          { field: "approval_state", old: r.is_approved ? "approved" : "unapproved", new: null },
        ];
      }
      return entry;
    });
    audit.push({
      entityType: "import_batch",
      entityId: batchId,
      operationId,
      reason: input.reason,
      details: {
        removed: raw.length,
        modifiedIds: preview.modified.map((r) => r.id),
        approvedIds: preview.approved.map((r) => r.id),
        alsoInLaterBatches: preview.alsoInLaterBatches,
      },
    });
    return { result: { batchId, removed: raw.length }, audit };
  });
}
