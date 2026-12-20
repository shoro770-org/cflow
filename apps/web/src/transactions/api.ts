// Client of the transaction edit endpoints (M3-04). The screen talks to this interface only.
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
  actorName: string;
  action: string;
  reason: string | null;
  changes: HistoryChange[];
}

export class TransactionApiError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export interface TransactionApi {
  classify(
    id: string,
    body: { categoryId?: string; maaserFlag?: boolean; reason?: string },
  ): Promise<void>;
  setNotes(id: string, notes: string): Promise<void>;
  history(id: string, signal?: AbortSignal): Promise<HistoryEntry[]>;
}

async function csrf(): Promise<string> {
  const response = await fetch("/api/session", { credentials: "same-origin" });
  if (!response.ok) throw new TransactionApiError("unauthenticated");
  return ((await response.json()) as { csrfToken: string }).csrfToken;
}

async function patch(url: string, body: object): Promise<void> {
  const response = await fetch(url, {
    method: "PATCH",
    credentials: "same-origin",
    headers: { "content-type": "application/json", "x-csrf-token": await csrf() },
    body: JSON.stringify(body),
  });
  if (response.ok) return;
  let code = "failed";
  try {
    code = ((await response.json()) as { error?: { code?: string } }).error?.code ?? code;
  } catch {
    // keep the generic code
  }
  throw new TransactionApiError(code);
}

const base = (id: string) => `/api/transactions/${encodeURIComponent(id)}`;

export const httpTransactionApi: TransactionApi = {
  classify: (id, body) => patch(`${base(id)}/classification`, body),
  setNotes: (id, notes) => patch(`${base(id)}/notes`, { notes }),
  async history(id, signal) {
    const response = await fetch(`${base(id)}/history`, {
      credentials: "same-origin",
      ...(signal ? { signal } : {}),
    });
    if (!response.ok) throw new Error(`request failed: ${response.status}`);
    return ((await response.json()) as { entries: HistoryEntry[] }).entries;
  },
};
