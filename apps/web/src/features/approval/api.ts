import type {
  ApprovalAction,
  ApprovalPreview,
  ApprovalResult,
  ApprovalScope,
} from "@cflow/contracts";

// Client of the approval endpoints (M3-07a, FR-APR-01..05). The screens talk to this interface only, so tests can
// supply their own implementation. Error bodies carry a code only (preview_stale, unclassified, not_found, ...).
export class ApprovalApiError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export interface ApprovalApi {
  preview(action: ApprovalAction, scope: ApprovalScope): Promise<ApprovalPreview>;
  apply(
    action: ApprovalAction,
    scope: ApprovalScope,
    options?: { confirm?: boolean; expectedCount?: number },
  ): Promise<ApprovalResult>;
}

async function csrf(): Promise<string> {
  const response = await fetch("/api/session", { credentials: "same-origin" });
  if (!response.ok) throw new ApprovalApiError("unauthenticated");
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
  throw new ApprovalApiError(code);
}

export const httpApprovalApi: ApprovalApi = {
  preview: (action, scope) => post(`/api/approval/${action}/preview`, { scope }),
  apply: (action, scope, options = {}) => post(`/api/approval/${action}`, { scope, ...options }),
};

/** The opposite action; the undo of a result is the opposite action on its changed rows as a selection. */
export const opposite = (action: ApprovalAction): ApprovalAction =>
  action === "approve" ? "unapprove" : "approve";
