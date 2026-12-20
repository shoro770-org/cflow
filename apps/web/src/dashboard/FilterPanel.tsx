import { Badge, Button, CloseButton, Group, Popover, Select, Stack } from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { LEDGER_VIEW, type Filter } from "@cflow/contracts";
import type { QueryApi } from "../table/api.js";
import { describeFilter } from "../table/chips.js";
import { FilterPopover } from "../table/FilterPopover.js";
import { withFilter, type FilterMap } from "../table/state.js";

// Filter panel of the page header (FR-DASH-03) and the chips under it. The panel offers every column of the
// ledger view except the date, which the period control owns; the control for a column follows its type, as in
// the table. Filters combine with AND; every active filter stays visible as a chip until it is removed.
export function FilterPanel({
  api,
  filters,
  onChange,
}: {
  api: QueryApi;
  filters: FilterMap;
  onChange: (filters: FilterMap) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [columnId, setColumnId] = useState<string | null>(null);
  const columns = LEDGER_VIEW.columns.filter((c) => c.id !== "date");
  const column = columns.find((c) => c.id === columnId);
  const list = Object.values(filters);

  const apply = (id: string, filter: Filter | null) => {
    onChange(withFilter(filters, id, filter));
    setOpen(false);
    setColumnId(null);
  };

  return (
    <Stack gap="xs">
      <Group gap="xs">
        <Popover
          opened={open}
          onChange={setOpen}
          position="bottom-start"
          trapFocus
          withinPortal={false}
        >
          <Popover.Target>
            <Button
              variant="default"
              size="xs"
              data-testid="filter-button"
              onClick={() => setOpen((now) => !now)}
            >
              {t("dash.filters")}
              {list.length > 0 ? (
                <Badge ms={6} size="xs" circle data-testid="filter-count">
                  {list.length}
                </Badge>
              ) : null}
            </Button>
          </Popover.Target>
          <Popover.Dropdown>
            <Stack gap="xs" miw={240}>
              <Select
                size="xs"
                label={t("dash.filterBy")}
                data-testid="filter-column"
                data={columns.map((c) => ({ value: c.id, label: t(c.labelKey) }))}
                value={columnId}
                onChange={setColumnId}
                comboboxProps={{ withinPortal: false }}
                searchable
              />
              {column === undefined ? null : (
                <FilterPopover
                  key={column.id}
                  view={LEDGER_VIEW.id}
                  column={column}
                  current={filters[column.id]}
                  api={api}
                  onApply={(filter) => apply(column.id, filter)}
                />
              )}
            </Stack>
          </Popover.Dropdown>
        </Popover>
        {list.length > 0 ? (
          <Button
            variant="subtle"
            size="xs"
            data-testid="filters-clear"
            onClick={() => onChange({})}
          >
            {t("table.clearAll")}
          </Button>
        ) : null}
      </Group>
      {list.length > 0 ? (
        <Group gap="xs" data-testid="filter-chips">
          {list.map((filter) => (
            <Badge
              key={filter.column}
              variant="light"
              size="lg"
              rightSection={
                <CloseButton
                  size="xs"
                  aria-label={t("table.chip.remove")}
                  onClick={() => onChange(withFilter(filters, filter.column, null))}
                />
              }
            >
              {describeFilter(LEDGER_VIEW, t, filter)}
            </Badge>
          ))}
        </Group>
      ) : null}
    </Stack>
  );
}
