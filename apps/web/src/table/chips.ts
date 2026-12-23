import type { TFunction } from "i18next";
import type { ColumnDef, Filter, ViewDef } from "@cflow/contracts";

/** The text of a filter chip: column label and the condition, in words (never colour alone). */
export function describeFilter(view: ViewDef, t: TFunction, filter: Filter): string {
  const col: ColumnDef | undefined = view.columns.find((c) => c.id === filter.column);
  const label = col === undefined ? filter.column : t(col.labelKey);
  switch (filter.op) {
    case "contains":
      return `${label}: ${filter.value}`;
    case "range":
      return `${label}: ${filter.min ?? ""}..${filter.max ?? ""}`;
    case "in":
      return `${label}: ${t("table.chip.selected", { count: filter.values.length })}`;
    case "is":
      if (col?.valueLabelKey !== undefined)
        return `${label}: ${t(`${col.valueLabelKey}.${filter.value ? "true" : "false"}`)}`;
      return `${label}: ${filter.value ? t("table.filter.yes") : t("table.filter.no")}`;
    case "is_empty":
      return `${label}: ${t("table.empty")}`;
  }
}

/** The text of one enum value: the catalog label when the column names one, else the server label, else the code. */
export function enumValueLabel(
  col: ColumnDef,
  t: TFunction,
  value: string,
  serverLabel: string | null | undefined,
): string {
  if (col.valueLabelKey !== undefined) return t(`${col.valueLabelKey}.${value}`);
  return serverLabel ?? (col.missingLabelKey === undefined ? value : t(col.missingLabelKey));
}
