import type {
  DashboardCategories,
  DashboardMatrix,
  DashboardSummary,
  QuerySpec,
} from "@cflow/contracts";

// Client of the dashboard aggregate endpoints (M1-05). The screen talks to this interface only, so tests can
// supply their own implementation. The spec carries the period and the filters; the server sums in SQL.
type SpecInput = Partial<QuerySpec>;

export interface DashboardApi {
  summary(spec: SpecInput, signal?: AbortSignal): Promise<DashboardSummary>;
  categories(spec: SpecInput, parent?: string, signal?: AbortSignal): Promise<DashboardCategories>;
  matrix(spec: SpecInput, signal?: AbortSignal): Promise<DashboardMatrix>;
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { credentials: "same-origin", ...(signal ? { signal } : {}) });
  if (!response.ok) throw new Error(`request failed: ${response.status}`);
  return (await response.json()) as T;
}

const specQuery = (spec: SpecInput): string => `spec=${encodeURIComponent(JSON.stringify(spec))}`;

export const httpDashboardApi: DashboardApi = {
  summary: (spec, signal) => getJson(`/api/dashboard/summary?${specQuery(spec)}`, signal),
  categories: (spec, parent, signal) =>
    getJson(
      `/api/dashboard/categories?${specQuery(spec)}${parent === undefined ? "" : `&parent=${encodeURIComponent(parent)}`}`,
      signal,
    ),
  matrix: (spec, signal) => getJson(`/api/dashboard/matrix?${specQuery(spec)}`, signal),
};
