import type { HistoryEntry, RestorableField, RestoreResponse } from "@cflow/contracts";

// Client of the transaction edit, history and restore endpoints (M3-04, M3-09). The screen talks to this
// interface only.
export type { HistoryChange, HistoryEntry } from "@cflow/contracts";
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
  restore(id: string, entryId: string, field: RestorableField): Promise<RestoreResponse>;
}

async function csrf(): Promise<string> {
  const response = await fetch("/api/session", { credentials: "same-origin" });
  if (!response.ok) throw new TransactionApiError("unauthenticated");
  return ((await response.json()) as { csrfToken: string }).csrfToken;
}

async function send(method: "PATCH" | "POST", url: string, body: object): Promise<Response> {
  const response = await fetch(url, {
    method,
    credentials: "same-origin",
    headers: { "content-type": "application/json", "x-csrf-token": await csrf() },
    body: JSON.stringify(body),
  });
  if (response.ok) return response;
  let code = "failed";
  try {
    code = ((await response.json()) as { error?: { code?: string } }).error?.code ?? code;
  } catch {
    // keep the generic code
  }
  throw new TransactionApiError(code);
}

async function patch(url: string, body: object): Promise<void> {
  await send("PATCH", url, body);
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
  async restore(id, entryId, field) {
    const response = await send("POST", `${base(id)}/restore`, { entryId, field });
    return (await response.json()) as RestoreResponse;
  },
};
