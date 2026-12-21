import type {
  HistoryEntry,
  HistoryResponse,
  ReapplyPreview,
  ReapplyPreviewRequest,
  ReapplyRequest,
  ReapplyResult,
  RuleCreateRequest,
  RuleListName,
  RuleListResponse,
  RuleMatchCount,
  RuleOrderInfo,
  RuleOrderResponse,
  RuleUpdateRequest,
  RuleView,
} from "@cflow/contracts";

// Client of the rules endpoints for the rules screen (M3-08b, docs/ux/screens/rules.md): the two ordered lists,
// their order preview (shadowed, affects, matching), add, edit, move, delete, the live match count, one rule's
// history and the re-apply preview and confirm (M3-06). Error bodies carry a code only (confirmation_required,
// invalid_keyword, preview_stale, ...); the screen maps it to a message.
export class RulesApiError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export interface RuleMatchQuery {
  list: RuleListName;
  keyword: string;
  wholeWord: boolean;
  /** 1..n+1; with it the answer names the earlier rules that would win first. */
  position?: number;
}

export interface RulesApi {
  list(signal?: AbortSignal): Promise<RuleView[]>;
  order(signal?: AbortSignal): Promise<RuleOrderInfo[]>;
  create(request: RuleCreateRequest): Promise<RuleView>;
  update(id: string, request: RuleUpdateRequest): Promise<RuleView>;
  move(id: string, position: number, confirm: boolean): Promise<void>;
  remove(id: string, confirm: boolean): Promise<void>;
  matchCount(query: RuleMatchQuery, signal?: AbortSignal): Promise<RuleMatchCount>;
  history(id: string, signal?: AbortSignal): Promise<HistoryEntry[]>;
  reapplyPreview(request: ReapplyPreviewRequest): Promise<ReapplyPreview>;
  reapply(request: ReapplyRequest): Promise<ReapplyResult>;
}

async function csrf(): Promise<string> {
  const response = await fetch("/api/session", { credentials: "same-origin" });
  if (!response.ok) throw new RulesApiError("unauthenticated");
  return ((await response.json()) as { csrfToken: string }).csrfToken;
}

async function failure(response: Response): Promise<RulesApiError> {
  try {
    const body = (await response.json()) as { error?: { code?: string } };
    return new RulesApiError(body.error?.code ?? "failed");
  } catch {
    return new RulesApiError("failed");
  }
}

async function send<T>(method: string, url: string, body: object): Promise<T> {
  const response = await fetch(url, {
    method,
    credentials: "same-origin",
    headers: { "content-type": "application/json", "x-csrf-token": await csrf() },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await failure(response);
  return (await response.json()) as T;
}

async function get<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { credentials: "same-origin", ...(signal ? { signal } : {}) });
  if (!response.ok) throw await failure(response);
  return (await response.json()) as T;
}

export const httpRulesApi: RulesApi = {
  list: async (signal) => (await get<RuleListResponse>("/api/rules", signal)).rules,
  order: async (signal) => (await get<RuleOrderResponse>("/api/rules/order", signal)).rules,
  create: (request) => send("POST", "/api/rules", request),
  update: (id, request) => send("PATCH", `/api/rules/${encodeURIComponent(id)}`, request),
  async move(id, position, confirm) {
    await send("POST", `/api/rules/${encodeURIComponent(id)}/move`, {
      position,
      ...(confirm ? { confirm: true } : {}),
    });
  },
  async remove(id, confirm) {
    await send("DELETE", `/api/rules/${encodeURIComponent(id)}`, confirm ? { confirm: true } : {});
  },
  matchCount(query, signal) {
    const params = new URLSearchParams({
      list: query.list,
      keyword: query.keyword,
      wholeWord: String(query.wholeWord),
      ...(query.position === undefined ? {} : { position: String(query.position) }),
    });
    return get(`/api/rules/match-count?${params.toString()}`, signal);
  },
  history: async (id, signal) =>
    (await get<HistoryResponse>(`/api/rules/${encodeURIComponent(id)}/history`, signal)).entries,
  reapplyPreview: (request) => send("POST", "/api/rules/reapply/preview", request),
  reapply: (request) => send("POST", "/api/rules/reapply", request),
};
