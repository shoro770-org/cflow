import { z } from "zod";
import { COLUMN_TYPES, OPS_BY_TYPE, type ColumnDef, type ViewDef } from "./types.js";

// The query spec (ADR 0016): filters AND-combined, sort, group-by, page. Money values are integer agorot as
// decimal strings (never a float); dates are ISO yyyy-mm-dd.
const minorText = z.string().regex(/^-?\d{1,15}$/);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const rangeBound = z.string().min(1).max(40);

export const filterSchema = z.discriminatedUnion("op", [
  z.object({ column: z.string(), op: z.literal("contains"), value: z.string().max(200) }),
  z.object({
    column: z.string(),
    op: z.literal("range"),
    min: rangeBound.optional(),
    max: rangeBound.optional(),
  }),
  z.object({
    column: z.string(),
    op: z.literal("in"),
    // null stands for "(empty)".
    values: z.array(z.string().max(200).nullable()).max(500),
  }),
  z.object({ column: z.string(), op: z.literal("is"), value: z.boolean() }),
  z.object({ column: z.string(), op: z.literal("is_empty"), value: z.boolean() }),
]);
export type Filter = z.infer<typeof filterSchema>;

export const sortSchema = z.object({
  column: z.string(),
  direction: z.enum(["asc", "desc"]),
});
export type Sort = z.infer<typeof sortSchema>;

export const MAX_PAGE_SIZE = 1000;
export const DEFAULT_PAGE_SIZE = 200;

export const querySpecSchema = z.object({
  filters: z.array(filterSchema).max(40).default([]),
  sort: z.array(sortSchema).max(5).default([]),
  groupBy: z.string().optional(),
  offset: z.number().int().min(0).max(10_000_000).default(0),
  limit: z.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});
export type QuerySpec = z.infer<typeof querySpecSchema>;

export class SpecError extends Error {}

export function findColumn(view: ViewDef, id: string): ColumnDef | undefined {
  return view.columns.find((c) => c.id === id);
}

/** Checks a parsed spec against the registry of one view: known columns, operators allowed for the type, typed values. */
export function checkSpec(view: ViewDef, spec: QuerySpec): void {
  for (const filter of spec.filters) {
    const col = findColumn(view, filter.column);
    if (col === undefined) throw new SpecError(`unknown column ${filter.column}`);
    if (!OPS_BY_TYPE[col.type].includes(filter.op)) {
      throw new SpecError(`operator ${filter.op} is not allowed on ${col.type}`);
    }
    if (filter.op === "range") {
      for (const bound of [filter.min, filter.max]) {
        if (bound === undefined) continue;
        const ok =
          col.type === "date"
            ? isoDate.safeParse(bound).success
            : minorText.safeParse(bound).success;
        if (!ok) throw new SpecError(`bad range value for ${col.id}`);
      }
    }
  }
  for (const sort of spec.sort) {
    if (findColumn(view, sort.column) === undefined)
      throw new SpecError(`unknown column ${sort.column}`);
  }
  if (spec.groupBy !== undefined) {
    const col = findColumn(view, spec.groupBy);
    if (col === undefined || !isGroupable(col))
      throw new SpecError(`cannot group by ${spec.groupBy}`);
  }
}

export function isGroupable(col: ColumnDef): boolean {
  return col.type === "enum" || col.type === "boolean";
}

/**
 * Structural check of a registry (also run on test-only extensions): unique ids, a known type per column, an
 * expression, and a view that shows a column has a filter and a sort by construction (both derive from the type).
 */
export function validateView(view: ViewDef): void {
  const seen = new Set<string>();
  for (const col of view.columns) {
    if (!/^[a-z][a-z0-9_]*$/.test(col.id)) throw new Error(`bad column id ${col.id}`);
    if (seen.has(col.id)) throw new Error(`duplicate column ${col.id}`);
    seen.add(col.id);
    if (!COLUMN_TYPES.includes(col.type)) throw new Error(`column ${col.id} has no filter type`);
    if (col.expr.trim() === "") throw new Error(`column ${col.id} has no expression`);
  }
  for (const id of view.tieBreak) {
    if (!seen.has(id)) throw new Error(`tie-break column ${id} is not in the view`);
  }
  for (const control of view.controls) {
    if (seen.has(control)) throw new Error(`control ${control} is also a data column`);
  }
}
