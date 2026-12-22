import {
  Alert,
  Anchor,
  Badge,
  Button,
  Group,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Skeleton,
  Stack,
  Tabs,
  Text,
  Title,
} from "@mantine/core";
import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import type { DashboardSummary, Filter } from "@cflow/contracts";
import { httpApi, type QueryApi } from "../table/api.js";
import { useCharityTracking } from "../charity/tracking.js";
import { CharityWidget } from "../charity/CharityWidget.js";
import { httpCharityApi, type CharityApi } from "../charity/api.js";
import { httpDashboardApi, type DashboardApi } from "./api.js";
import { CategoryTable } from "./CategoryTable.js";
import { FilterPanel } from "./FilterPanel.js";
import { Num } from "./Num.js";
import { money } from "./format.js";
import { GroupTable } from "./GroupTable.js";
import { MatrixTable } from "./MatrixTable.js";
import { clampRange, monthRange } from "./period.js";
import { BasisNote, PeriodSelector } from "./PeriodSelector.js";
import { linkTo, readState, specFilters, writeState, type ScreenState } from "./screenState.js";
import { useLoaded } from "./useLoaded.js";

// Overview (dashboard) screen, M1-06 (FR-DASH-01..07): period, filters, summary tiles, unclassified link,
// charity widget, category table with drill-down, month-by-category matrix, grouping. Period and
// filters live in the URL; every figure comes from the server (one SQL sum, one filter builder), so the tiles,
// the tables and the transactions behind them agree. Charts and the effective-date basis arrive in M5.

// Reserved categories are looked up by their stored names (data-model section 2): their ids differ per database.
const UNCLASSIFIED = "Unclassified";
const TRANSFER = "Internal transfer";

const inList = (column: string, values: string[]): Filter => ({ column, op: "in", values });

export function Dashboard({
  api = httpDashboardApi,
  queryApi = httpApi,
  charityApi = httpCharityApi,
}: {
  api?: DashboardApi;
  queryApi?: QueryApi;
  charityApi?: CharityApi;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "en" ? "en" : "he-IL";
  const [params, setParams] = useSearchParams();
  const state = useMemo(() => readState(params), [params]);
  const setState = (next: ScreenState) => setParams(writeState(next), { replace: true });

  const filters = useMemo(() => specFilters(state), [state]);
  const spec = useMemo(() => ({ filters }), [filters]);
  const specKey = JSON.stringify(filters);
  const filtered = Object.keys(state.filters).length > 0;
  const charity = useCharityTracking() === "on";

  const summary = useLoaded((signal) => api.summary(spec, signal), specKey);
  const reserved = useLoaded(
    (signal) => queryApi.values("ledger", "parent_category", signal),
    "reserved",
  );
  const reservedId = (name: string): string | undefined =>
    reserved.data?.values.find((v) => v.label === name)?.value ?? undefined;

  const [tab, setTab] = useState<string | null>("categories");
  const [groupBy, setGroupBy] = useState<string>("category");

  const to = (
    extra: Filter[],
    opts: { periodOnly?: boolean; range?: { from: string; to: string } } = {},
  ) =>
    linkTo(
      "/transactions",
      opts.periodOnly === true ? { period: state.period, filters: {} } : state,
      extra,
      opts.range,
    );

  const unclassifiedId = reservedId(UNCLASSIFIED);
  const transferId = reservedId(TRANSFER);
  const data: DashboardSummary | null = summary.data;

  return (
    <Stack gap="md" data-testid="dashboard">
      <Title order={2} data-testid="overview-title">
        {t("overview.title")}
      </Title>

      <Group justify="space-between" align="flex-start" gap="md">
        <Stack gap={4}>
          <PeriodSelector
            period={state.period}
            onChange={(period) => setState({ ...state, period })}
          />
          <BasisNote />
        </Stack>
        <FilterPanel
          api={queryApi}
          filters={state.filters}
          onChange={(f) => setState({ ...state, filters: f })}
        />
      </Group>

      {summary.failed ? (
        <Alert color="red" data-testid="summary-error">
          <Group justify="space-between">
            <Text>{t("dash.widgetError")}</Text>
            <Button size="xs" onClick={summary.retry}>
              {t("table.retry")}
            </Button>
          </Group>
        </Alert>
      ) : null}

      <Stack gap="xs" data-testid="summary" aria-busy={summary.loading}>
        <Group gap="xs">
          <Text fw={700}>{t("dash.summary")}</Text>
          {filtered ? (
            <Badge variant="light" color="orange" data-testid="filters-active-summary">
              {t("dash.filtersActive")}
            </Badge>
          ) : null}
          <Text size="sm" c="dimmed" data-testid="basis-summary">
            {t("period.basisLine", { basis: t("period.basisOriginal") })}
          </Text>
        </Group>
        {data === null ? (
          <Skeleton height={80} />
        ) : (
          <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} opacity={summary.loading ? 0.6 : 1}>
            <Tile
              label={t("dash.income")}
              testId="tile-income"
              value=<Num>{money(data.incomeMinor)}</Num>
            >
              <Anchor component={Link} size="sm" to={to([inList("type_label", ["income"])])}>
                {t("dash.openTransactions")}
              </Anchor>
            </Tile>
            <Tile
              label={t("dash.expensesNet")}
              testId="tile-expenses"
              value=<Num>{money(data.expenseMinor)}</Num>
            >
              <Anchor
                component={Link}
                size="sm"
                to={to([inList("type_label", ["expense", "refund"])])}
              >
                {t("dash.openTransactions")}
              </Anchor>
            </Tile>
            <Tile label={t("dash.net")} testId="tile-net" value=<Num>{money(data.netMinor)}</Num>>
              <Text size="sm">
                {BigInt(data.netMinor) >= 0n ? t("dash.surplus") : t("dash.deficit")}
              </Text>
            </Tile>
            <Tile
              label={t("dash.unclassified")}
              testId="tile-unclassified"
              value={
                data.unclassified.count === 0
                  ? t("dash.allClassified")
                  : t("dash.unclassifiedValue", {
                      count: data.unclassified.count,
                      amount: money(data.unclassified.totalMinor),
                    })
              }
            >
              {data.unclassified.count > 0 && unclassifiedId !== undefined ? (
                <Anchor
                  component={Link}
                  size="sm"
                  data-testid="unclassified-link"
                  to={linkTo("/queue", { period: state.period, filters: {} }, [])}
                >
                  {t("dash.toClassify")}
                </Anchor>
              ) : null}
              <Text size="xs" c="dimmed">
                {t("dash.unclassifiedNote")}
              </Text>
            </Tile>
          </SimpleGrid>
        )}
        {data === null ? null : (
          <Text size="sm" c="dimmed" data-testid="transfers-note">
            {t("dash.transfersExcluded", { count: data.transfers.count })}{" "}
            {data.transfers.count > 0 && transferId !== undefined ? (
              <Anchor
                component={Link}
                size="sm"
                data-testid="transfers-link"
                to={to([inList("parent_category", [transferId])])}
              >
                {t("dash.showTransfers")}
              </Anchor>
            ) : null}
          </Text>
        )}
        {data !== null && data.count === 0 ? (
          <Paper withBorder p="md" data-testid="dashboard-empty">
            <Group justify="space-between">
              <Text>{filtered ? t("dash.noMatch") : t("dash.noDataPeriod")}</Text>
              {filtered ? (
                <Button size="xs" onClick={() => setState({ ...state, filters: {} })}>
                  {t("table.clearAll")}
                </Button>
              ) : null}
            </Group>
          </Paper>
        ) : null}
      </Stack>

      {charity ? (
        <CharityWidget api={charityApi} period={state.period} filtered={filtered} />
      ) : null}

      <Tabs value={tab} onChange={setTab} keepMounted={false}>
        <Tabs.List>
          <Tabs.Tab value="categories" data-testid="tab-categories">
            {t("dash.tabCategories")}
          </Tabs.Tab>
          <Tabs.Tab value="matrix" data-testid="tab-matrix">
            {t("dash.tabMatrix")}
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="categories" pt="sm">
          <Stack gap="xs" data-testid="panel-categories">
            <Group gap="xs">
              <SegmentedControl
                size="xs"
                aria-label={t("table.groupBy")}
                data-testid="dash-group-by"
                value={groupBy}
                onChange={setGroupBy}
                data={[
                  { value: "category", label: t("dash.groupCategory") },
                  { value: "provider", label: t("dash.groupProvider") },
                  { value: "month", label: t("dash.groupMonth") },
                ]}
              />
              {filtered ? (
                <Badge variant="light" color="orange" data-testid="filters-active-categories">
                  {t("dash.filtersActive")}
                </Badge>
              ) : null}
              <Text size="sm" c="dimmed" data-testid="basis-categories">
                {t("period.basisLine", { basis: t("period.basisOriginal") })}
              </Text>
            </Group>
            {groupBy === "category" ? (
              <CategoryTable
                api={api}
                spec={spec}
                specKey={specKey}
                locale={locale}
                linkFor={(row, level) =>
                  to([
                    inList(level === "parent" ? "parent_category" : "category_rollup", [
                      row.categoryId,
                    ]),
                  ])
                }
              />
            ) : (
              <GroupTable
                by={groupBy === "provider" ? "provider" : "month"}
                api={api}
                queryApi={queryApi}
                spec={spec}
                specKey={specKey}
                locale={locale}
                totals={data}
              />
            )}
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="matrix" pt="sm">
          <Stack gap="xs" data-testid="panel-matrix">
            <Group gap="xs">
              {filtered ? (
                <Badge variant="light" color="orange" data-testid="filters-active-matrix">
                  {t("dash.filtersActive")}
                </Badge>
              ) : null}
              <Text size="sm" c="dimmed" data-testid="basis-matrix">
                {t("period.basisLine", { basis: t("period.basisOriginal") })}
              </Text>
            </Group>
            <MatrixTable
              api={api}
              spec={spec}
              specKey={specKey}
              locale={locale}
              cellLink={(categoryId, level, month) =>
                to(
                  [
                    inList(level === "parent" ? "parent_category" : "category_rollup", [
                      categoryId,
                    ]),
                  ],
                  {
                    range: clampRange(monthRange(month), state.period),
                  },
                )
              }
            />
          </Stack>
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}

function Tile({
  label,
  value,
  testId,
  children,
}: {
  label: string;
  value: ReactNode;
  testId: string;
  children?: React.ReactNode;
}) {
  return (
    <Paper withBorder p="md" data-testid={testId}>
      <Stack gap={2}>
        <Text size="sm" c="dimmed">
          {label}
        </Text>
        <Text fz={24} fw={700} data-testid={`${testId}-value`}>
          {value}
        </Text>
        {children}
      </Stack>
    </Paper>
  );
}
