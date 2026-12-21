// Shapes of the approval endpoints (M3-07, FR-APR-01..05, D-027). A transaction is unapproved or approved;
// approving or unapproving changes only the approval state, never the category, flag, manual mark or dates.

export type ApprovalAction = "approve" | "unapprove";

/**
 * What an approval acts on. A single row applies at once; a selection, a period or a batch needs a preview and
 * explicit confirmation (FR-APR-02). A period is by ORIGINAL date, whatever date basis the screen shows; both
 * ends are inclusive ISO dates (YYYY-MM-DD).
 */
export type ApprovalScope =
  | { kind: "single"; id: string }
  | { kind: "selection"; ids: string[] }
  | { kind: "period"; from: string; to: string }
  | { kind: "batch"; batchId: string };

export const APPROVAL_SELECTION_MAX = 10_000;

/** A row the action leaves out because it is unclassified (approve only; FR-APR-01/02). */
export interface ApprovalSkippedRow {
  id: string;
  originalDate: string;
  description: string;
  /** Minor units as a decimal string. */
  amountMinor: string;
  direction: "debit" | "credit";
}

export interface ApprovalPreviewRequest {
  action: ApprovalAction;
  scope: ApprovalScope;
}

export interface ApprovalPreview {
  action: ApprovalAction;
  /** Rows in the scope. */
  inScope: number;
  /** Rows the action would change. */
  willChange: number;
  /** Rows already in the target state; left as they are. */
  alreadyInState: number;
  /** Unclassified rows an approve skips; listed, and they never block the rest of the scope. */
  skippedUnclassified: ApprovalSkippedRow[];
  /** "original": a period scope is always by original date. */
  dateBasis: "original";
}

export interface ApprovalRequest {
  action: ApprovalAction;
  scope: ApprovalScope;
  /** Required for every scope except "single" (FR-APR-02: bulk confirmation). */
  confirm?: boolean;
  /** The preview's willChange; when given and different, the request is refused and nothing changes. */
  expectedCount?: number;
}

export interface ApprovalResult {
  action: ApprovalAction;
  changed: number;
  alreadyInState: number;
  skippedUnclassified: number;
  /** The rows changed now; the client's undo is the opposite action on these ids as a selection. */
  changedIds: string[];
  /** Groups the per-row audit entries and the summary entry of a bulk action; null for a single row. */
  operationId: string | null;
}

/**
 * The "include approved" path (FR-APR-04): before a change touches approved rows, the caller shows this preview
 * (count and rows, before and after) and needs explicit confirmation. Approved rows stay approved.
 */
export interface ApprovedChangeRow {
  id: string;
  before: { categoryId: string; maaserFlag: boolean };
  after: { categoryId: string; maaserFlag: boolean };
}

export interface ApprovedChangePreview {
  count: number;
  rows: ApprovedChangeRow[];
}
