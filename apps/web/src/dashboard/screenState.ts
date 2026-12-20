import { filterSchema, type Filter } from "@cflow/contracts";
import { withFilter, type FilterMap } from "../table/state.js";
import { currentMonth, isWellFormed, rangePeriod, type Period, type PeriodMode } from "./period.js";

// The state of the Overview and Transactions screens lives in the URL (period and filters), so a link from a
// tile or a cell carries it, the browser back button restores it and nothing is kept in a hidden place
// (FR-DASH-03: a filter is always visible). One reader and one writer, shared by both screens.
export interface ScreenState {
  period: Period;
  filters: FilterMap;
}

const MODES: readonly PeriodMode[] = ["month", "year", "range"];

export function readState(params: URLSearchParams): ScreenState {
  const mode = params.get("mode");
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const parsed: Period = {
    mode: MODES.find((m) => m === mode) ?? "range",
    from,
    to,
  };
  const period = isWellFormed(parsed) ? parsed : currentMonth();

  let filters: FilterMap = {};
  const raw = params.get("f");
  if (raw !== null) {
    try {
      const list = filterSchema.array().safeParse(JSON.parse(raw));
      if (list.success) {
        for (const filter of list.data) filters = withFilter(filters, filter.column, filter);
      }
    } catch {
      // A damaged link shows the screen without filters rather than failing.
    }
  }
  return { period, filters };
}

export function writeState(state: ScreenState): URLSearchParams {
  const params = new URLSearchParams();
  params.set("mode", state.period.mode);
  params.set("from", state.period.from);
  params.set("to", state.period.to);
  const list = Object.values(state.filters);
  if (list.length > 0) params.set("f", JSON.stringify(list));
  return params;
}

/** The query spec filters of a state: the inclusive period on the date column, then the person's filters. */
export function specFilters(state: ScreenState): Filter[] {
  return [
    { column: "date", op: "range", min: state.period.from, max: state.period.to },
    ...Object.values(state.filters),
  ];
}

/** A link to another screen with the same period and the given filters added (drill-down). */
export function linkTo(
  path: string,
  state: ScreenState,
  extra: readonly Filter[],
  period?: { from: string; to: string },
): string {
  let filters = state.filters;
  for (const filter of extra) filters = withFilter(filters, filter.column, filter);
  const target: ScreenState = {
    period: period === undefined ? state.period : rangePeriod(period.from, period.to),
    filters,
  };
  return `${path}?${writeState(target).toString()}`;
}
