// Client of the import history and undo endpoints (M2-07a, FR-IMP-10, FR-IMP-13). The list itself is the generic
// `history` view; these calls cover one batch: its details, the undo warning and the undo action. The screens talk
// to this interface only, so tests can supply their own implementation. Error bodies carry a code only, never a
// file name or row content.
import { ImportApiError } from "../api.js";

export interface BatchDetails {
  id: string;
  status: "committed" | "undone";
  provider: string;
  fileName: string;
  committedAt: string;
  committedBy: string | null;
  rowsAdded: number;
  rowsDuplicate: number;
  rowsUnparseable: number;
  dateMin: string | null;
  dateMax: string | null;
  exportLocalAt: string | null;
  undoneAt: string | null;
  undoneBy: string | null;
  undoReason: string | null;
}

export interface UndoRow {
  id: string;
  date: string;
  description: string;
  amountMinor: string;
  direction: "debit" | "credit";
}

export interface UndoPreview {
  batchId: string;
  status: "committed" | "undone";
  rowCount: number;
  modified: UndoRow[];
  approved: UndoRow[];
  effectiveDated: (UndoRow & { effectiveDate: string })[];
  alsoInLaterBatches: { batchId: string; rows: number }[];
}

/** The counts of the warning the person saw; the server refuses an undo whose counts no longer match. */
export interface UndoConfirmation {
  rows: number;
  modified: number;
  approved: number;
  effectiveDated: number;
}

export interface HistoryApi {
  details(id: string): Promise<BatchDetails>;
  undoPreview(id: string): Promise<UndoPreview>;
  undo(id: string, reason: string | null, confirm: UndoConfirmation): Promise<{ removed: number }>;
}

export function confirmationOf(preview: UndoPreview): UndoConfirmation {
  return {
    rows: preview.rowCount,
    modified: preview.modified.length,
    approved: preview.approved.length,
    effectiveDated: preview.effectiveDated.length,
  };
}

async function fail(response: Response): Promise<never> {
  const body = (await response.json().catch(() => ({}))) as { error?: { code?: string } };
  throw new ImportApiError(body.error?.code ?? "failed", response.status);
}

export function httpHistoryApi(csrfToken: string): HistoryApi {
  const base = (id: string) => `/api/import/history/${encodeURIComponent(id)}`;
  return {
    async details(id) {
      const response = await fetch(base(id), { credentials: "same-origin" });
      if (!response.ok) return fail(response);
      return ((await response.json()) as { batch: BatchDetails }).batch;
    },
    async undoPreview(id) {
      const response = await fetch(`${base(id)}/undo-preview`, { credentials: "same-origin" });
      if (!response.ok) return fail(response);
      return ((await response.json()) as { preview: UndoPreview }).preview;
    },
    async undo(id, reason, confirm) {
      const response = await fetch(`${base(id)}/undo`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "x-csrf-token": csrfToken, "content-type": "application/json" },
        body: JSON.stringify({ reason, confirm }),
      });
      if (!response.ok) return fail(response);
      return (await response.json()) as { removed: number };
    },
  };
}
