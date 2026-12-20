import type { CharityDrill, CharityDrillFigure, CharityResponse } from "@cflow/contracts";

// Client of the charity endpoints (M4-03). The screens talk to this interface only; the server computes every
// figure in exact integers and the client formats them without adding or rounding anything.
export interface CharityApi {
  /** Whole-ledger figures; `through` (YYYY-MM) extends the running balance to a month with no rows yet. */
  overview(through: string, signal?: AbortSignal): Promise<CharityResponse>;
  /** The rows behind one figure of a month (YYYY-MM) or a year (YYYY). */
  rows(period: string, figure: CharityDrillFigure, signal?: AbortSignal): Promise<CharityDrill>;
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { credentials: "same-origin", ...(signal ? { signal } : {}) });
  if (!response.ok) throw new Error(`request failed: ${response.status}`);
  return (await response.json()) as T;
}

export const httpCharityApi: CharityApi = {
  overview: (through, signal) =>
    getJson(`/api/charity?through=${encodeURIComponent(through)}`, signal),
  rows: (period, figure, signal) =>
    getJson(
      `/api/charity/rows?period=${encodeURIComponent(period)}&figure=${encodeURIComponent(figure)}`,
      signal,
    ),
};
