import type {
  BulkClassifyRequest,
  BulkClassifyResult,
  RuleCreateRequest,
  RuleListName,
  RuleMatchCount,
  RuleView,
} from "@cflow/contracts";

// Client of the endpoints the work queue adds to the transaction edit (M3-05, FR-RUL-06/07): bulk assignment, a
// new rule and the live match count of its keyword. The single assignment is the transaction edit's own call
// (../../transactions/api.ts). Error bodies carry a code only (confirmation_required, invalid_keyword, ...).
export class QueueApiError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export interface MatchCountQuery {
  list: RuleListName;
  keyword: string;
  wholeWord: boolean;
  /** The row being fixed; it is not counted. */
  exceptId: string;
  /** 1..n+1; with it the answer names the earlier rules that would win first. */
  position?: number;
}

export interface QueueApi {
  classifyBulk(request: BulkClassifyRequest): Promise<BulkClassifyResult>;
  createRule(request: RuleCreateRequest): Promise<RuleView>;
  /** The rules of one list, for the default place of a new rule (D-132). */
  listRules(list: RuleListName, signal?: AbortSignal): Promise<RuleView[]>;
  matchCount(query: MatchCountQuery, signal?: AbortSignal): Promise<RuleMatchCount>;
}

async function csrf(): Promise<string> {
  const response = await fetch("/api/session", { credentials: "same-origin" });
  if (!response.ok) throw new QueueApiError("unauthenticated");
  return ((await response.json()) as { csrfToken: string }).csrfToken;
}

async function post<T>(url: string, body: object): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json", "x-csrf-token": await csrf() },
    body: JSON.stringify(body),
  });
  if (response.ok) return (await response.json()) as T;
  let code = "failed";
  try {
    code = ((await response.json()) as { error?: { code?: string } }).error?.code ?? code;
  } catch {
    // keep the generic code
  }
  throw new QueueApiError(code);
}

export const httpQueueApi: QueueApi = {
  classifyBulk: (request) => post("/api/transactions/classification", request),
  createRule: (request) => post("/api/rules", request),
  async listRules(list, signal) {
    const response = await fetch(`/api/rules?list=${list}`, {
      credentials: "same-origin",
      ...(signal ? { signal } : {}),
    });
    if (!response.ok) throw new QueueApiError("failed");
    return ((await response.json()) as { rules: RuleView[] }).rules;
  },
  async matchCount(query, signal) {
    const params = new URLSearchParams({
      list: query.list,
      keyword: query.keyword,
      wholeWord: String(query.wholeWord),
      exceptId: query.exceptId,
      ...(query.position === undefined ? {} : { position: String(query.position) }),
    });
    const response = await fetch(`/api/rules/match-count?${params.toString()}`, {
      credentials: "same-origin",
      ...(signal ? { signal } : {}),
    });
    if (!response.ok) throw new QueueApiError("failed");
    return (await response.json()) as RuleMatchCount;
  },
};

/** Tells the navigation badge to count the queue again (after an assignment anywhere). */
export const QUEUE_CHANGED = "cflow:queue-changed";
export const announceQueueChange = (): void => {
  window.dispatchEvent(new Event(QUEUE_CHANGED));
};
