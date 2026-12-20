import { Anchor, Button, Group, Skeleton, Table, Text } from "@mantine/core";
import { Fragment, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { DashboardMatrix, Filter, MatrixCell } from "@cflow/contracts";
import type { DashboardApi } from "./api.js";
import { Num } from "./Num.js";
import { money, monthLabel } from "./format.js";
import { useLoaded } from "./useLoaded.js";

// Month-by-category matrix (FR-DASH-05): rows are categories (a parent opens its sub categories), columns are
// the months that have rows, the last column is the row total. A missing cell shows a dash. A cell links to the
// transactions of that category and month. Income and expenses have their own total rows, never one mixed sum.
export function MatrixTable({
  api,
  spec,
  specKey,
  locale,
  cellLink,
}: {
  api: DashboardApi;
  spec: { filters: Filter[] };
  specKey: string;
  locale: string;
  cellLink: (categoryId: string, level: "parent" | "sub", month: string) => string;
}) {
  const { t } = useTranslation();
  const loaded = useLoaded((signal) => api.matrix(spec, signal), specKey);
  const [open, setOpen] = useState<readonly string[]>([]);
  useEffect(() => setOpen([]), [specKey]);

  if (loaded.data === null) {
    return loaded.failed ? (
      <Group data-testid="matrix-error">
        <Text>{t("dash.widgetError")}</Text>
        <Button size="xs" onClick={loaded.retry}>
          {t("table.retry")}
        </Button>
      </Group>
    ) : (
      <Skeleton height={120} />
    );
  }
  const matrix: DashboardMatrix = loaded.data;

  const cellText = (cells: MatrixCell[], month: string): string => {
    const cell = cells.find((c) => c.month === month);
    return cell === undefined ? "–" : money(cell.minor);
  };

  const sideRow = (label: string, side: DashboardMatrix["income"], testId: string) => (
    <Table.Tr data-testid={testId}>
      <Table.Td />
      <Table.Td fw={700}>{label}</Table.Td>
      {matrix.months.map((month) => (
        <Table.Td key={month} ta="end">
          {cellText(side.cells, month)}
        </Table.Td>
      ))}
      <Table.Td ta="end" fw={700}>
        <Num>{money(side.totalMinor)}</Num>
      </Table.Td>
    </Table.Tr>
  );

  return (
    <Table.ScrollContainer minWidth={600}>
      <Table
        data-testid="matrix-table"
        aria-busy={loaded.loading}
        opacity={loaded.loading ? 0.6 : 1}
      >
        <Table.Thead>
          <Table.Tr>
            <Table.Th w={1} />
            <Table.Th ta="start">{t("dash.category")}</Table.Th>
            {matrix.months.map((month) => (
              <Table.Th key={month} ta="end" data-testid="matrix-month">
                {monthLabel(month, locale)}
              </Table.Th>
            ))}
            <Table.Th ta="end">{t("dash.total")}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {matrix.parents.map((parent) => (
            <Fragment key={parent.categoryId}>
              <Table.Tr data-testid="matrix-row">
                <Table.Td>
                  <Button
                    variant="subtle"
                    size="compact-xs"
                    aria-expanded={open.includes(parent.categoryId)}
                    aria-label={`${open.includes(parent.categoryId) ? t("dash.collapse") : t("dash.expand")}: ${parent.label}`}
                    onClick={() =>
                      setOpen((now) =>
                        now.includes(parent.categoryId)
                          ? now.filter((id) => id !== parent.categoryId)
                          : [...now, parent.categoryId],
                      )
                    }
                  >
                    <span aria-hidden="true">{open.includes(parent.categoryId) ? "−" : "+"}</span>
                  </Button>
                </Table.Td>
                <Table.Td>{parent.label}</Table.Td>
                {matrix.months.map((month) => {
                  const text = cellText(parent.cells, month);
                  return (
                    <Table.Td key={month} ta="end" data-testid="matrix-cell">
                      {text === "–" ? (
                        text
                      ) : (
                        <Anchor
                          component={Link}
                          size="sm"
                          to={cellLink(parent.categoryId, "parent", month)}
                        >
                          {text}
                        </Anchor>
                      )}
                    </Table.Td>
                  );
                })}
                <Table.Td ta="end">
                  <Num>{money(parent.totalMinor)}</Num>
                </Table.Td>
              </Table.Tr>
              {open.includes(parent.categoryId)
                ? parent.children.map((child) => (
                    <Table.Tr key={child.categoryId} data-testid="matrix-subrow">
                      <Table.Td />
                      <Table.Td ps="xl">{child.label}</Table.Td>
                      {matrix.months.map((month) => {
                        const text = cellText(child.cells, month);
                        return (
                          <Table.Td key={month} ta="end" data-testid="matrix-cell">
                            {text === "–" ? (
                              text
                            ) : (
                              <Anchor
                                component={Link}
                                size="sm"
                                to={cellLink(child.categoryId, "sub", month)}
                              >
                                {text}
                              </Anchor>
                            )}
                          </Table.Td>
                        );
                      })}
                      <Table.Td ta="end">
                        <Num>{money(child.totalMinor)}</Num>
                      </Table.Td>
                    </Table.Tr>
                  ))
                : null}
            </Fragment>
          ))}
        </Table.Tbody>
        <Table.Tfoot>
          {sideRow(t("dash.income"), matrix.income, "matrix-income")}
          {sideRow(t("dash.expenses"), matrix.expense, "matrix-expense")}
          {sideRow(t("dash.net"), matrix.net, "matrix-net")}
        </Table.Tfoot>
      </Table>
      {matrix.months.length === 0 ? (
        <Text c="dimmed" data-testid="matrix-empty">
          {t("dash.noData")}
        </Text>
      ) : null}
    </Table.ScrollContainer>
  );
}
