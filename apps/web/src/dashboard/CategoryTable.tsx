import { Anchor, Button, Group, Skeleton, Table, Text, UnstyledButton } from "@mantine/core";
import { Fragment, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { DashboardCategories, DashboardCategoryRow, Filter } from "@cflow/contracts";
import type { DashboardApi } from "./api.js";
import { compareMinor, money, share } from "./format.js";
import { Num } from "./Num.js";
import { useLoaded } from "./useLoaded.js";

// Category table with drill-down (FR-DASH-01, FR-DASH-04): parent categories, a parent opens its sub
// categories, a sub category links to the transactions behind it. Every column sorts (FR-XC-01). Totals come
// from the server and equal the sum of the rows. Percentages are display-only ratios beside exact amounts.
type SortKey = "label" | "count" | "income" | "expense" | "net";
interface SortState {
  key: SortKey;
  direction: "asc" | "desc";
}

function compare(
  a: DashboardCategoryRow,
  b: DashboardCategoryRow,
  key: SortKey,
  collator: Intl.Collator,
): number {
  switch (key) {
    case "label":
      return collator.compare(a.label, b.label);
    case "count":
      return a.count - b.count;
    case "income":
      return compareMinor(a.incomeMinor, b.incomeMinor);
    case "expense":
      return compareMinor(a.expenseMinor, b.expenseMinor);
    case "net":
      return compareMinor(a.netMinor, b.netMinor);
  }
}

export function CategoryTable({
  api,
  spec,
  specKey,
  locale,
  linkFor,
}: {
  api: DashboardApi;
  spec: { filters: Filter[] };
  specKey: string;
  locale: string;
  /** Link to the transactions of a category row (parent or sub). */
  linkFor: (row: DashboardCategoryRow, level: "parent" | "sub") => string;
}) {
  const { t } = useTranslation();
  const top = useLoaded((signal) => api.categories(spec, undefined, signal), specKey);
  const [open, setOpen] = useState<readonly string[]>([]);
  const [sort, setSort] = useState<SortState | null>(null);
  const collator = useMemo(() => new Intl.Collator(locale), [locale]);

  // A new period or filter closes the open parents: their sub categories were for the old figures.
  useEffect(() => setOpen([]), [specKey]);

  const order = (rows: readonly DashboardCategoryRow[]): DashboardCategoryRow[] =>
    sort === null
      ? [...rows]
      : [...rows].sort((a, b) => {
          const result = compare(a, b, sort.key, collator);
          return sort.direction === "asc" ? result : -result;
        });

  const header = (key: SortKey, label: string) => (
    <Table.Th
      scope="col"
      ta={key === "label" ? "start" : "end"}
      aria-sort={sort?.key !== key ? "none" : sort.direction === "asc" ? "ascending" : "descending"}
    >
      <UnstyledButton
        fw={700}
        data-testid={`cat-sort-${key}`}
        onClick={() =>
          setSort((now) =>
            now?.key !== key
              ? { key, direction: "asc" }
              : now.direction === "asc"
                ? { key, direction: "desc" }
                : null,
          )
        }
      >
        {label}
        {sort?.key !== key ? "" : sort.direction === "asc" ? " ▲" : " ▼"}
      </UnstyledButton>
    </Table.Th>
  );

  if (top.data === null) {
    return top.failed ? (
      <Group data-testid="categories-error">
        <Text>{t("dash.widgetError")}</Text>
        <Button size="xs" onClick={top.retry}>
          {t("table.retry")}
        </Button>
      </Group>
    ) : (
      <Skeleton height={120} />
    );
  }
  const data: DashboardCategories = top.data;

  const rowCells = (row: DashboardCategoryRow, indent: boolean) => (
    <>
      <Table.Td {...(indent ? { ps: "xl" } : {})}>{row.label}</Table.Td>
      <Table.Td ta="end">{row.count}</Table.Td>
      <Table.Td ta="end">
        <Num>{money(row.incomeMinor)}</Num>
      </Table.Td>
      <Table.Td ta="end">
        <Num>{money(row.expenseMinor)}</Num>
      </Table.Td>
      <Table.Td ta="end">
        <Num>{money(row.netMinor)}</Num>
      </Table.Td>
      <Table.Td ta="end">{share(row.expenseMinor, data.totals.expenseMinor)}</Table.Td>
    </>
  );

  return (
    <Table.ScrollContainer minWidth={560}>
      <Table data-testid="category-table" aria-busy={top.loading} opacity={top.loading ? 0.6 : 1}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th w={1} />
            {header("label", t("dash.category"))}
            {header("count", t("dash.count"))}
            {header("income", t("dash.income"))}
            {header("expense", t("dash.expenses"))}
            {header("net", t("dash.net"))}
            <Table.Th ta="end">{t("dash.share")}</Table.Th>
            <Table.Th />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {order(data.rows).map((row) => (
            <Fragment key={row.categoryId}>
              <Table.Tr data-testid="category-row">
                <Table.Td>
                  <Button
                    variant="subtle"
                    size="compact-xs"
                    data-testid="category-toggle"
                    aria-expanded={open.includes(row.categoryId)}
                    aria-label={`${open.includes(row.categoryId) ? t("dash.collapse") : t("dash.expand")}: ${row.label}`}
                    onClick={() =>
                      setOpen((now) =>
                        now.includes(row.categoryId)
                          ? now.filter((id) => id !== row.categoryId)
                          : [...now, row.categoryId],
                      )
                    }
                  >
                    <span aria-hidden="true">{open.includes(row.categoryId) ? "−" : "+"}</span>
                  </Button>
                </Table.Td>
                {rowCells(row, false)}
                <Table.Td>
                  <Anchor component={Link} to={linkFor(row, "parent")} size="sm">
                    {t("dash.openTransactions")}
                  </Anchor>
                </Table.Td>
              </Table.Tr>
              {open.includes(row.categoryId) ? (
                <SubRows
                  api={api}
                  spec={spec}
                  specKey={specKey}
                  parent={row}
                  order={order}
                  rowCells={rowCells}
                  linkFor={linkFor}
                />
              ) : null}
            </Fragment>
          ))}
        </Table.Tbody>
        <Table.Tfoot>
          <Table.Tr data-testid="category-totals">
            <Table.Td />
            <Table.Td fw={700}>{t("dash.total")}</Table.Td>
            <Table.Td ta="end">{data.totals.count}</Table.Td>
            <Table.Td ta="end">
              <Num>{money(data.totals.incomeMinor)}</Num>
            </Table.Td>
            <Table.Td ta="end">
              <Num>{money(data.totals.expenseMinor)}</Num>
            </Table.Td>
            <Table.Td ta="end">
              <Num>{money(data.totals.netMinor)}</Num>
            </Table.Td>
            <Table.Td />
            <Table.Td />
          </Table.Tr>
        </Table.Tfoot>
      </Table>
    </Table.ScrollContainer>
  );
}

function SubRows({
  api,
  spec,
  specKey,
  parent,
  order,
  rowCells,
  linkFor,
}: {
  api: DashboardApi;
  spec: { filters: Filter[] };
  specKey: string;
  parent: DashboardCategoryRow;
  order: (rows: readonly DashboardCategoryRow[]) => DashboardCategoryRow[];
  rowCells: (row: DashboardCategoryRow, indent: boolean) => React.ReactNode;
  linkFor: (row: DashboardCategoryRow, level: "parent" | "sub") => string;
}) {
  const { t } = useTranslation();
  const subs = useLoaded(
    (signal) => api.categories(spec, parent.categoryId, signal),
    `${specKey}|${parent.categoryId}`,
  );
  if (subs.data === null) {
    return (
      <Table.Tr>
        <Table.Td colSpan={8}>
          {subs.failed ? (
            <Group>
              <Text>{t("dash.widgetError")}</Text>
              <Button size="xs" onClick={subs.retry}>
                {t("table.retry")}
              </Button>
            </Group>
          ) : (
            <Skeleton height={16} />
          )}
        </Table.Td>
      </Table.Tr>
    );
  }
  return (
    <>
      {order(subs.data.rows).map((sub) => (
        <Table.Tr key={sub.categoryId} data-testid="subcategory-row">
          <Table.Td />
          {rowCells(sub, true)}
          <Table.Td>
            <Anchor component={Link} to={linkFor(sub, "sub")} size="sm">
              {t("dash.openTransactions")}
            </Anchor>
          </Table.Td>
        </Table.Tr>
      ))}
    </>
  );
}
