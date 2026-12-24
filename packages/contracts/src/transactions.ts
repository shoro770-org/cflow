// Shapes of the transaction history and restore endpoints (M3-04, M3-09, FR-HIS-01/02, D-077).

/** One field of one audited change; category values are ids, shown by their current names in the labels. */
export interface HistoryChange {
  field: string;
  old: unknown;
  new: unknown;
  oldLabel?: string;
  newLabel?: string;
}

export interface HistoryEntry {
  id: string;
  occurredAt: string;
  actorId: string;
  /** Empty when the user was deleted: the screen says so in its own language. */
  actorName: string;
  action: string;
  reason: string | null;
  changes: HistoryChange[];
}

export interface HistoryResponse {
  /** Oldest first, as the trail was written. */
  entries: HistoryEntry[];
}

/** The fields whose previous value can be restored from the history (FR-HIS-02). */
export const RESTORABLE_FIELDS = ["category", "maaser_flag", "notes"] as const;
export type RestorableField = (typeof RESTORABLE_FIELDS)[number];

export function isRestorableField(value: unknown): value is RestorableField {
  return typeof value === "string" && (RESTORABLE_FIELDS as readonly string[]).includes(value);
}

/** Restore the previous value (`old`) of one field of one history entry of this transaction. */
export interface RestoreRequest {
  entryId: string;
  field: RestorableField;
}

export interface RestoreResponse {
  changed: boolean;
}

/** The most rows one bulk category assignment takes (the same bound as a bulk approval). */
export const BULK_CLASSIFY_MAX = 10_000;

/**
 * Bulk category assignment (M3-05, FR-RUL-06): one category, and optionally one flag, for selected rows. Every
 * changed row becomes manual; a reason is kept only for rows whose previous category was not "unclassified"
 * (D-039). Approved rows are skipped and listed (a change to approved rows is the explicit path of FR-APR-06).
 */
export interface BulkClassifyRequest {
  ids: string[];
  categoryId: string;
  maaserFlag?: boolean;
  reason?: string;
  /** Required when more than one row is selected. */
  confirm?: boolean;
}

export interface BulkClassifyResult {
  changed: number;
  /** Rows that already had this category (and flag). */
  unchanged: number;
  skippedApproved: number;
  changedIds: string[];
  skippedApprovedIds: string[];
  /** Groups the per-row audit entries and the summary entry; null when nothing changed. */
  operationId: string | null;
}
