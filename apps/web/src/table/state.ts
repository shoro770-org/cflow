import { parseAmountText } from "@cflow/domain";
import type { ColumnDef, Filter, Sort } from "@cflow/contracts";

// Pure table state helpers: one filter per column (the type decides the operator), sort cycling, and the
// conversion of what a person types into the wire format of the query spec.
export type FilterMap = Readonly<Record<string, Filter>>;

export function withFilter(filters: FilterMap, column: string, filter: Filter | null): FilterMap {
  const rest = Object.fromEntries(Object.entries(filters).filter(([key]) => key !== column));
  return filter === null ? rest : { ...rest, [column]: filter };
}

/** Click on a header label: ascending, then descending, then none. Shift keeps the other sort keys. */
export function cycleSort(sorts: readonly Sort[], column: string, additive: boolean): Sort[] {
  const current = sorts.find((s) => s.column === column);
  const others = additive ? sorts.filter((s) => s.column !== column) : [];
  if (current === undefined) return [...others, { column, direction: "asc" }];
  if (current.direction === "asc") {
    return additive
      ? sorts.map((s) => (s.column === column ? { column, direction: "desc" as const } : s))
      : [{ column, direction: "desc" }];
  }
  return additive ? others : [];
}

/** Text typed in a money box to integer agorot as a decimal string; null when it is not an exact amount. */
export function moneyBound(text: string): string | null {
  const parsed = parseAmountText(text);
  return parsed.ok ? parsed.value.toString() : null;
}

export function integerBound(text: string): string | null {
  return /^-?\d{1,15}$/.test(text.trim()) ? text.trim() : null;
}

export function dateBound(text: string): string | null {
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
}

/** Parses a range box pair for a column type; `error` is set when a non-empty box is not valid. */
export function rangeFilter(
  col: ColumnDef,
  minText: string,
  maxText: string,
): { filter: Filter | null; error: boolean } {
  const convert =
    col.type === "money" ? moneyBound : col.type === "date" ? dateBound : integerBound;
  const min = minText.trim() === "" ? undefined : convert(minText.trim());
  const max = maxText.trim() === "" ? undefined : convert(maxText.trim());
  if (min === null || max === null) return { filter: null, error: true };
  if (min === undefined && max === undefined) return { filter: null, error: false };
  return {
    filter: {
      column: col.id,
      op: "range",
      ...(min !== undefined ? { min } : {}),
      ...(max !== undefined ? { max } : {}),
    },
    error: false,
  };
}
