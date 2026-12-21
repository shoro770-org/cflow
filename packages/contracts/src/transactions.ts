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
