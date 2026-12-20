// Client of the category endpoints (M6-01). The screen talks to this interface only, so tests can supply
// their own implementation. Amounts travel as decimal strings of agorot (exact money, ADR 0015).
export interface CategoryItem {
  id: string;
  name: string;
  kind: string;
  parentId: string | null;
  reserved: boolean;
  status: string;
  replacementId: string | null;
  replacementName: string | null;
  transactions: number;
  approved: number;
  rules: number;
  deletable: boolean;
}
export interface PreviewYear {
  year: number;
  before: string;
  after: string;
}
export interface PreviewSide {
  categoryId: string;
  name: string;
  years: PreviewYear[];
}
export interface CategoryPreview {
  rowsAffected: number;
  sides: PreviewSide[];
  rules: { id: string }[];
  restorableRules?: { id: string }[];
}

export type PreviewRequest =
  | { op: "reparent"; id: string; target: string }
  | { op: "cancel"; id: string; target: string }
  | { op: "reactivate"; id: string };

export type Mutation =
  | { op: "create"; name: string; kind: "income" | "expense" }
  | { op: "createSub"; name: string; parentId: string }
  | { op: "rename"; id: string; name: string }
  | { op: "reparent"; id: string; newParentId: string }
  | { op: "cancel"; id: string; replacementId: string; reason?: string }
  | { op: "reactivate"; id: string; restoreRules: boolean }
  | { op: "delete"; id: string };

export class CategoryApiError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export interface CategoriesApi {
  list(signal?: AbortSignal): Promise<CategoryItem[]>;
  preview(request: PreviewRequest): Promise<CategoryPreview>;
  mutate(mutation: Mutation): Promise<void>;
}

async function readCsrf(): Promise<string> {
  const response = await fetch("/api/session", { credentials: "same-origin" });
  if (!response.ok) throw new CategoryApiError("unauthenticated");
  return ((await response.json()) as { csrfToken: string }).csrfToken;
}

async function failure(response: Response): Promise<CategoryApiError> {
  try {
    const body = (await response.json()) as { error?: { code?: string } };
    return new CategoryApiError(body.error?.code ?? "failed");
  } catch {
    return new CategoryApiError("failed");
  }
}

async function send(method: string, url: string, body: object): Promise<void> {
  const response = await fetch(url, {
    method,
    credentials: "same-origin",
    headers: { "content-type": "application/json", "x-csrf-token": await readCsrf() },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await failure(response);
}

export const httpCategoriesApi: CategoriesApi = {
  async list(signal) {
    const response = await fetch("/api/categories", {
      credentials: "same-origin",
      ...(signal ? { signal } : {}),
    });
    if (!response.ok) throw new Error(`request failed: ${response.status}`);
    return ((await response.json()) as { categories: CategoryItem[] }).categories;
  },
  async preview(request) {
    const params = new URLSearchParams(request as Record<string, string>);
    const response = await fetch(`/api/categories/preview?${params.toString()}`, {
      credentials: "same-origin",
    });
    if (!response.ok) throw await failure(response);
    return (await response.json()) as CategoryPreview;
  },
  async mutate(m) {
    switch (m.op) {
      case "create":
        return send("POST", "/api/categories", { name: m.name, kind: m.kind });
      case "createSub":
        return send("POST", "/api/categories", { name: m.name, parentId: m.parentId });
      case "rename":
        return send("PATCH", `/api/categories/${m.id}`, { name: m.name });
      case "reparent":
        return send("POST", `/api/categories/${m.id}/reparent`, {
          newParentId: m.newParentId,
          confirm: true,
        });
      case "cancel":
        return send("POST", `/api/categories/${m.id}/cancel`, {
          replacementId: m.replacementId,
          confirm: true,
          ...(m.reason ? { reason: m.reason } : {}),
        });
      case "reactivate":
        return send("POST", `/api/categories/${m.id}/reactivate`, {
          confirm: true,
          restoreRules: m.restoreRules,
        });
      case "delete":
        return send("DELETE", `/api/categories/${m.id}`, { confirm: true });
    }
  },
};
