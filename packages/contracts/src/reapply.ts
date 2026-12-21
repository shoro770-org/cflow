import type { ApprovedChangePreview } from "./approval.js";

// Shapes of the re-apply endpoints (M3-06, FR-RUL-09/10, FR-APR-03/04, D-074). Re-apply runs the CURRENT rules
// over existing rows. Manual rows are always skipped (FR-RUL-05); approved rows are skipped unless the user takes
// the explicit "include approved" option (FR-APR-04). Nothing is written by a preview.

/**
 * What the re-apply runs over. "selection" also carries "the rows of the current filter" (the client resolves
 * its filter to ids); "period" is by ORIGINAL date, both ends inclusive ISO dates; "unclassified" is every row
 * whose category is the reserved Unclassified; "all" is the whole ledger.
 */
export type ReapplyScope =
  | { kind: "selection"; ids: string[] }
  | { kind: "period"; from: string; to: string }
  | { kind: "unclassified" }
  | { kind: "all" };

export const REAPPLY_SELECTION_MAX = 10_000;

export interface ReapplyClassification {
  categoryId: string;
  maaserFlag: boolean;
}

/** One row the re-apply would change (FR-RUL-10: which rows, before and after). */
export interface ReapplyChangeRow {
  id: string;
  originalDate: string;
  description: string;
  /** Minor units as a decimal string. */
  amountMinor: string;
  direction: "debit" | "credit";
  /** True for an approved row that changes because the user took "include approved"; it stays approved. */
  approved: boolean;
  before: ReapplyClassification;
  after: ReapplyClassification;
}

export interface ReapplyPreviewRequest {
  scope: ReapplyScope;
  /** The explicit option; off by default every time and never remembered. */
  includeApproved?: boolean;
}

/**
 * The impact of a re-apply. Every row of the scope is counted once, by the precedence manual, then approved, then
 * unchanged (D-074), so the four counts add up to inScope.
 */
export interface ReapplyPreview {
  inScope: number;
  /** Rows the confirm would change; equals rows.length. */
  willChange: number;
  unchanged: number;
  skippedManual: number;
  /**
   * Approved rows left as they are: every approved non-manual row without the option; with it, only those the
   * rules would make Unclassified (an approved row is never unclassified, FR-APR-01).
   */
  skippedApproved: number;
  includeApproved: boolean;
  /** Exactly the rows the confirm would change, ordered by original date then id. */
  rows: ReapplyChangeRow[];
  /**
   * The approved rows the option WOULD change (count and rows, before and after), whatever the option's state, so
   * the screen can say how many approved rows turning it on adds. Its count is the confirm's expectedApprovedCount.
   */
  approved: ApprovedChangePreview;
}

export interface ReapplyRequest {
  scope: ReapplyScope;
  includeApproved?: boolean;
  /** Required (FR-MGT-06: a re-apply needs explicit confirmation). */
  confirm?: boolean;
  /** Required: the preview's willChange; when different, the request is refused and nothing changes. */
  expectedCount?: number;
  /** Required with includeApproved: the preview's approved.count. */
  expectedApprovedCount?: number;
}

export interface ReapplyResult {
  changed: number;
  unchanged: number;
  skippedManual: number;
  skippedApproved: number;
  includeApproved: boolean;
  changedIds: string[];
  /** Groups the per-row audit entries and the summary entry; null when nothing changed (nothing is written). */
  operationId: string | null;
}
