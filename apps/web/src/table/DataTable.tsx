import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Checkbox,
  CloseButton,
  Group,
  Menu,
  Pagination,
  Popover,
  Select,
  Skeleton,
  Stack,
  Table,
  Text,
  UnstyledButton,
} from "@mantine/core";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type {
  ColumnDef,
  Filter,
  GroupsResult,
  RowsResult,
  Sort,
  TotalsResult,
  ViewDef,
  ViewRow,
} from "@cflow/contracts";
import { isGroupable } from "@cflow/contracts";
import { toMinor } from "@cflow/domain";
import { useFlagShown } from "../charity/tracking.js";
import { formatAmount, formatIsoDate } from "../format/index.js";
import { httpApi, type QueryApi } from "./api.js";
import { describeFilter, enumValueLabel } from "./chips.js";
import { FilterPopover } from "./FilterPopover.js";
import { cycleSort, withFilter, type FilterMap } from "./state.js";

// Generic table over a registry view (FR-XC-01/02, ADR 0016, global-patterns section 1). Every column gets a
// sort and a filter from its type alone; totals, count and group subtotals come from the server over the
// whole filtered set. Only the answer to the latest request is shown, so rapid changes cannot leave stale
// totals on screen (TC-XC-005 row h).
const FUNNEL_GLYPH = "\u25BE";
const FLAG_COLUMN = "flag";

interface Props {
  view: ViewDef;
  api?: QueryApi;
  pageSize?: number;
  /** Filters that always apply and are not offered as chips (the screen's period); totals and counts include them. */
  fixedFilters?: readonly Filter[];
  /** Controlled filters (a screen that keeps them in the URL); without them the table keeps its own. */
  filters?: FilterMap;
  onFiltersChange?: (filters: FilterMap) => void;
  /** A screen that opens a details panel on a row (the transaction edit). */
  onRowClick?: (row: ViewRow) => void;
  /** Change it to reload the rows and totals after an edit made outside the table. */
  refreshKey?: number;
  /** The sort the table opens with (the person can change or clear it), e.g. newest first. */
  defaultSort?: readonly Sort[];
  /** Row selection for a bulk action (a view whose controls include "select"): the selected row ids, kept by
   * the screen across pages and filters, and the change handler. Without the handler no selection column shows. */
  selectedIds?: ReadonlySet<string>;
  onSelectionChange?: (ids: Set<string>) => void;
  /** The row a keyboard-driven screen has focused (the work queue); it is marked and can show a detail line. */
  focusedId?: string | null;
  /** The rows of the shown page, in order, and the filtered count, each time they load (the work queue moves its
   * focus over them and shows the count). */
  onRowsLoaded?: (rows: ViewRow[], count: number) => void;
  /** A full-width line under a row (the classify strip of the focused queue row); null shows none. */
  renderRowDetail?: (row: ViewRow) => ReactNode;
}

interface Loaded {
  rows: RowsResult;
  totals: TotalsResult;
  all: number;
  groups: GroupsResult | null;
}

// Whole pages needed for `count` rows (integer arithmetic only).
function pageCount(count: number, size: number): number {
  const padded = count + size - 1;
  return Math.max(1, (padded - (padded % size)) / size);
}

function net(totals: TotalsResult): bigint | null {
  if (totals.incomeMinor === undefined || totals.expenseMinor === undefined) return null;
  return BigInt(totals.incomeMinor) - BigInt(totals.expenseMinor);
}

const NO_FILTERS: readonly Filter[] = [];
const NO_SORTS: readonly Sort[] = [];
const NO_SELECTION: ReadonlySet<string> = new Set();

export function DataTable({
  view: given,
  api = httpApi,
  pageSize = 50,
  fixedFilters = NO_FILTERS,
  filters: controlled,
  onFiltersChange,
  onRowClick,
  refreshKey = 0,
  defaultSort = NO_SORTS,
  selectedIds = NO_SELECTION,
  onSelectionChange,
  focusedId = null,
  onRowsLoaded,
  renderRowDetail,
}: Props) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "en" ? "en" : "he-IL";
  // Without charity tracking the ma'aser flag is no column, no filter and no group (FR-SET-07#4).
  const flagShown = useFlagShown();
  const view = useMemo(
    () =>
      flagShown ? given : { ...given, columns: given.columns.filter((c) => c.id !== FLAG_COLUMN) },
    [given, flagShown],
  );
  const [local, setLocal] = useState<FilterMap>({});
  const filters = controlled ?? local;
  const setFilters = (next: FilterMap) => {
    setLocal(next);
    onFiltersChange?.(next);
  };
  const [sorts, setSorts] = useState<Sort[]>(() => [...defaultSort]);
  const [groupBy, setGroupBy] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(
    () => new Set(view.columns.filter((c) => !c.defaultVisible).map((c) => c.id)),
  );
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const latest = useRef(0);
  const rowsLoaded = useRef(onRowsLoaded);
  useEffect(() => {
    rowsLoaded.current = onRowsLoaded;
  }, [onRowsLoaded]);

  const userFilters = useMemo(
    () => Object.values(filters).filter((f) => flagShown || f.column !== FLAG_COLUMN),
    [filters, flagShown],
  );
  const filterList = useMemo(() => [...fixedFilters, ...userFilters], [fixedFilters, userFilters]);
  const columns = view.columns.filter((c) => !hidden.has(c.id));
  const labelOf = useCallback((c: ColumnDef) => t(c.labelKey), [t]);

  useEffect(() => {
    const ticket = ++latest.current;
    const controller = new AbortController();
    const { signal } = controller;
    const spec = {
      filters: filterList,
      sort: sorts,
      offset: (page - 1) * pageSize,
      limit: pageSize,
    };
    const bare = { filters: filterList };
    setFailed(false);
    void (async () => {
      try {
        const [rows, totals, all, groups] = await Promise.all([
          api.rows(view.id, spec, signal),
          api.totals(view.id, bare, signal),
          userFilters.length === 0
            ? Promise.resolve(null)
            : api.totals(view.id, { filters: [...fixedFilters] }, signal),
          groupBy === null
            ? Promise.resolve(null)
            : api.groups(view.id, { ...bare, groupBy }, signal),
        ]);
        if (ticket !== latest.current) return;
        setLoaded({ rows, totals, all: (all ?? totals).count, groups });
        rowsLoaded.current?.(rows.rows, rows.count);
      } catch {
        if (ticket === latest.current && !signal.aborted) setFailed(true);
      }
    })();
    return () => controller.abort();
  }, [
    api,
    view.id,
    filterList,
    userFilters,
    fixedFilters,
    sorts,
    groupBy,
    page,
    pageSize,
    retry,
    refreshKey,
  ]);

  const changeFilter = (column: string, filter: Filter | null) => {
    setFilters(withFilter(filters, column, filter));
    setPage(1);
    setOpenFilter(null);
  };

  const chipText = (filter: Filter): string => describeFilter(view, t, filter);

  const cell = (col: ColumnDef, row: ViewRow): string => {
    const value = row[col.id];
    if (value === null || value === undefined) return "";
    if (col.type === "boolean") {
      if (col.valueLabelKey !== undefined)
        return t(`${col.valueLabelKey}.${value ? "true" : "false"}`);
      return value ? t("table.filter.yes") : t("table.filter.no");
    }
    if (col.type === "money") return formatAmount(toMinor(BigInt(String(value))));
    if (col.type === "date") return formatIsoDate(String(value), locale);
    if (col.type === "enum") {
      const label = row[`${col.id}__label`];
      return enumValueLabel(col, t, String(value), typeof label === "string" ? label : null);
    }
    return String(value);
  };

  const groupLabel = (key: string | null, label: string | null | undefined): string => {
    const col = view.columns.find((c) => c.id === groupBy);
    if (key === null) return label ?? t("table.empty");
    return col === undefined ? (label ?? key) : enumValueLabel(col, t, key, label);
  };

  const totalPages = loaded === null ? 1 : pageCount(loaded.rows.count, pageSize);
  const selectable = onSelectionChange !== undefined && view.controls.includes("select");
  const pageIds = loaded === null ? [] : loaded.rows.rows.map((row) => String(row["id"]));
  const toggleRow = (id: string, on: boolean) => {
    const next = new Set(selectedIds);
    if (on) next.add(id);
    else next.delete(id);
    onSelectionChange?.(next);
  };
  const togglePage = (on: boolean) => {
    const next = new Set(selectedIds);
    for (const id of pageIds) {
      if (on) next.add(id);
      else next.delete(id);
    }
    onSelectionChange?.(next);
  };
  const groupable = view.columns.filter(isGroupable);

  return (
    <Stack gap="sm" data-testid="data-table" aria-busy={loaded === null && !failed}>
      <Group justify="space-between" gap="xs">
        <Group gap="xs" data-testid="filter-chips">
          {userFilters.map((filter) => (
            <Badge
              key={filter.column}
              variant="light"
              size="lg"
              rightSection={
                <CloseButton
                  size="xs"
                  aria-label={t("table.chip.remove")}
                  onClick={() => changeFilter(filter.column, null)}
                />
              }
            >
              {chipText(filter)}
            </Badge>
          ))}
          {loaded !== null ? (
            <Text size="sm" data-testid="result-count">
              {t("table.showing", { shown: loaded.totals.count, all: loaded.all })}
            </Text>
          ) : null}
          {userFilters.length > 0 ? (
            <Button
              variant="subtle"
              size="xs"
              onClick={() => {
                setFilters({});
                setPage(1);
              }}
            >
              {t("table.clearAll")}
            </Button>
          ) : null}
        </Group>
        <Group gap="xs">
          <Select
            size="xs"
            aria-label={t("table.groupBy")}
            data-testid="group-by"
            placeholder={t("table.groupBy")}
            clearable
            data={groupable.map((c) => ({ value: c.id, label: labelOf(c) }))}
            value={groupBy}
            onChange={(value) => {
              setGroupBy(value);
              setPage(1);
            }}
          />
          <Menu closeOnItemClick={false}>
            <Menu.Target>
              <Button variant="default" size="xs">
                {t("table.columns")}
              </Button>
            </Menu.Target>
            <Menu.Dropdown>
              {view.columns.map((c) => (
                <Menu.Item key={c.id}>
                  <Checkbox
                    checked={!hidden.has(c.id)}
                    label={labelOf(c)}
                    onChange={(event) =>
                      setHidden((now) => {
                        const next = new Set(now);
                        if (event.currentTarget.checked) next.delete(c.id);
                        else next.add(c.id);
                        return next;
                      })
                    }
                  />
                </Menu.Item>
              ))}
            </Menu.Dropdown>
          </Menu>
        </Group>
      </Group>

      {failed ? (
        <Alert color="red" data-testid="table-error">
          <Group justify="space-between">
            <Text>{t("table.error")}</Text>
            <Button size="xs" onClick={() => setRetry((n) => n + 1)}>
              {t("table.retry")}
            </Button>
          </Group>
        </Alert>
      ) : null}

      {loaded?.groups ? (
        <Table data-testid="group-subtotals" withTableBorder>
          <Table.Tbody>
            {loaded.groups.groups.map((g) => (
              <Table.Tr key={g.key ?? "(empty)"}>
                <Table.Td>{groupLabel(g.key, g.label)}</Table.Td>
                <Table.Td>{t("table.rowsCount", { count: g.count })}</Table.Td>
                <Table.Td>
                  {g.incomeMinor !== undefined && g.expenseMinor !== undefined
                    ? formatAmount(toMinor(BigInt(g.incomeMinor) - BigInt(g.expenseMinor)))
                    : ""}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      ) : null}

      <Table.ScrollContainer minWidth={600}>
        <Table highlightOnHover stickyHeader>
          <Table.Thead>
            <Table.Tr>
              {selectable ? (
                <Table.Th w={36}>
                  <Checkbox
                    aria-label={t("table.select.page")}
                    checked={pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id))}
                    indeterminate={
                      pageIds.some((id) => selectedIds.has(id)) &&
                      !pageIds.every((id) => selectedIds.has(id))
                    }
                    onChange={(event) => togglePage(event.currentTarget.checked)}
                    data-testid="select-page"
                  />
                </Table.Th>
              ) : null}
              {columns.map((col) => {
                const sort = sorts.find((s) => s.column === col.id);
                const active = filters[col.id] !== undefined;
                return (
                  <Table.Th
                    key={col.id}
                    scope="col"
                    ta="start"
                    aria-sort={
                      sort === undefined
                        ? "none"
                        : sort.direction === "asc"
                          ? "ascending"
                          : "descending"
                    }
                  >
                    <Group gap={4} wrap="nowrap">
                      <UnstyledButton
                        fw={700}
                        data-testid={`sort-${col.id}`}
                        onClick={(event) => {
                          setSorts((now) => cycleSort(now, col.id, event.shiftKey));
                          setPage(1);
                        }}
                      >
                        {labelOf(col)}
                        {sort === undefined ? "" : sort.direction === "asc" ? " ▲" : " ▼"}
                      </UnstyledButton>
                      <Popover
                        opened={openFilter === col.id}
                        onChange={(opened) => setOpenFilter(opened ? col.id : null)}
                        withinPortal={false}
                        trapFocus
                        position="bottom-start"
                      >
                        <Popover.Target>
                          <ActionIcon
                            variant={active ? "filled" : "subtle"}
                            size="sm"
                            data-testid={`funnel-${col.id}`}
                            aria-label={`${t("table.filter.open")}: ${labelOf(col)}${active ? ` (${t("table.filter.active")})` : ""}`}
                            onClick={() => setOpenFilter((now) => (now === col.id ? null : col.id))}
                          >
                            <span aria-hidden="true">{FUNNEL_GLYPH}</span>
                          </ActionIcon>
                        </Popover.Target>
                        <Popover.Dropdown>
                          <FilterPopover
                            view={view.id}
                            column={col}
                            current={filters[col.id]}
                            api={api}
                            onApply={(filter) => changeFilter(col.id, filter)}
                          />
                        </Popover.Dropdown>
                      </Popover>
                    </Group>
                  </Table.Th>
                );
              })}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {loaded === null && !failed
              ? Array.from({ length: 5 }, (_, i) => (
                  <Table.Tr key={i}>
                    <Table.Td colSpan={columns.length + (selectable ? 1 : 0)}>
                      <Skeleton height={16} />
                    </Table.Td>
                  </Table.Tr>
                ))
              : null}
            {loaded?.rows.rows.map((row, index) => {
              const focused = focusedId !== null && String(row["id"]) === focusedId;
              const detail = focused ? renderRowDetail?.(row) : null;
              return (
                <Fragment key={String(row["id"] ?? index)}>
                  <Table.Tr
                    data-testid="table-row"
                    {...(focused
                      ? {
                          "data-focused": "true",
                          "aria-current": "true",
                          bg: "var(--mantine-color-blue-light)",
                        }
                      : {})}
                    {...(onRowClick === undefined
                      ? {}
                      : { onClick: () => onRowClick(row), style: { cursor: "pointer" } })}
                  >
                    {selectable ? (
                      <Table.Td onClick={(event) => event.stopPropagation()}>
                        <Checkbox
                          aria-label={t("table.select.row")}
                          checked={selectedIds.has(String(row["id"]))}
                          onChange={(event) =>
                            toggleRow(String(row["id"]), event.currentTarget.checked)
                          }
                          data-testid="select-row"
                        />
                      </Table.Td>
                    ) : null}
                    {columns.map((col) => (
                      <Table.Td
                        key={col.id}
                        ta={col.type === "money" || col.type === "number" ? "end" : "start"}
                        dir={col.type === "text" ? "auto" : undefined}
                      >
                        {cell(col, row)}
                      </Table.Td>
                    ))}
                  </Table.Tr>
                  {detail === null || detail === undefined ? null : (
                    <Table.Tr data-testid="table-row-detail">
                      <Table.Td colSpan={columns.length + (selectable ? 1 : 0)}>{detail}</Table.Td>
                    </Table.Tr>
                  )}
                </Fragment>
              );
            })}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>

      {loaded !== null && loaded.rows.count === 0 ? (
        <Text c="dimmed" data-testid="table-empty">
          {t("table.noResults")}
        </Text>
      ) : null}

      {totalPages > 1 ? (
        <Pagination total={totalPages} value={page} onChange={setPage} data-testid="table-paging" />
      ) : null}

      {loaded !== null ? (
        <Stack gap={2} data-testid="table-footer">
          <Text fw={700}>
            {net(loaded.totals) === null
              ? t("table.totalsCount", { count: loaded.totals.count })
              : t("table.totals", {
                  count: loaded.totals.count,
                  income: formatAmount(toMinor(BigInt(loaded.totals.incomeMinor ?? "0"))),
                  expense: formatAmount(toMinor(BigInt(loaded.totals.expenseMinor ?? "0"))),
                  net: formatAmount(toMinor(net(loaded.totals) ?? 0n)),
                })}
          </Text>
          {view.totals !== undefined ? (
            <Text size="sm" c="dimmed">
              {t("table.transfersExcluded")}
            </Text>
          ) : null}
        </Stack>
      ) : null}
    </Stack>
  );
}
