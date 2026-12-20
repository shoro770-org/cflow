import type {
  GroupsResult,
  QuerySpec,
  RowsResult,
  TotalsResult,
  ValuesResult,
} from "@cflow/contracts";

// Client of the generic query endpoints (ADR 0016). The table talks to this interface only, so tests and
// later screens can supply their own implementation.
export type SpecInput = Partial<QuerySpec>;

export interface QueryApi {
  rows(view: string, spec: SpecInput, signal?: AbortSignal): Promise<RowsResult>;
  totals(view: string, spec: SpecInput, signal?: AbortSignal): Promise<TotalsResult>;
  groups(view: string, spec: SpecInput, signal?: AbortSignal): Promise<GroupsResult>;
  values(view: string, column: string, signal?: AbortSignal): Promise<ValuesResult>;
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { credentials: "same-origin", ...(signal ? { signal } : {}) });
  if (!response.ok) throw new Error(`request failed: ${response.status}`);
  return (await response.json()) as T;
}

function specUrl(view: string, endpoint: string, spec: SpecInput): string {
  return `/api/views/${encodeURIComponent(view)}/${endpoint}?spec=${encodeURIComponent(JSON.stringify(spec))}`;
}

export const httpApi: QueryApi = {
  rows: (view, spec, signal) => getJson(specUrl(view, "rows", spec), signal),
  totals: (view, spec, signal) => getJson(specUrl(view, "totals", spec), signal),
  groups: (view, spec, signal) => getJson(specUrl(view, "groups", spec), signal),
  values: (view, column, signal) =>
    getJson(
      `/api/views/${encodeURIComponent(view)}/values?column=${encodeURIComponent(column)}`,
      signal,
    ),
};
