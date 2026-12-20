import { Button, Group, Skeleton, Table, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { Filter } from "@cflow/contracts";
import type { QueryApi } from "../table/api.js";
import type { DashboardApi } from "./api.js";
import { Num } from "./Num.js";
import { money, monthLabel } from "./format.js";
import { useLoaded } from "./useLoaded.js";

// Group-by views of the dashboard (FR-DASH-04): by provider (server group subtotals) and by month (the matrix
// totals per month). Subtotals add up to the same grand total as the category table (FR-XC-02): they come
// from the same SQL over the same filters.
interface Line {
  key: string;
  label: string;
  incomeMinor: string;
  expenseMinor: string;
  netMinor: string;
}

const minus = (a: string, b: string): string => (BigInt(a) - BigInt(b)).toString();

export function GroupTable({
  by,
  api,
  queryApi,
  spec,
  specKey,
  locale,
  totals,
}: {
  by: "provider" | "month";
  api: DashboardApi;
  queryApi: QueryApi;
  spec: { filters: Filter[] };
  specKey: string;
  locale: string;
  /** The grand total of the same filtered set, from the server (the client never adds up amounts). */
  totals: { incomeMinor: string; expenseMinor: string; netMinor: string } | null;
}) {
  const { t } = useTranslation();
  const loaded = useLoaded<Line[]>(async (signal) => {
    if (by === "provider") {
      const result = await queryApi.groups("ledger", { ...spec, groupBy: "provider" }, signal);
      return result.groups.map((g) => {
        const income = g.incomeMinor ?? "0";
        const expense = g.expenseMinor ?? "0";
        return {
          key: g.key ?? "(empty)",
          label: g.label ?? g.key ?? t("table.empty"),
          incomeMinor: income,
          expenseMinor: expense,
          netMinor: minus(income, expense),
        };
      });
    }
    const matrix = await api.matrix(spec, signal);
    return matrix.months.map((month) => {
      const income = matrix.income.cells.find((c) => c.month === month)?.minor ?? "0";
      const expense = matrix.expense.cells.find((c) => c.month === month)?.minor ?? "0";
      return {
        key: month,
        label: monthLabel(month, locale),
        incomeMinor: income,
        expenseMinor: expense,
        netMinor: minus(income, expense),
      };
    });
  }, `${by}|${specKey}`);

  if (loaded.data === null) {
    return loaded.failed ? (
      <Group data-testid="group-error">
        <Text>{t("dash.widgetError")}</Text>
        <Button size="xs" onClick={loaded.retry}>
          {t("table.retry")}
        </Button>
      </Group>
    ) : (
      <Skeleton height={120} />
    );
  }
  return (
    <Table.ScrollContainer minWidth={480}>
      <Table data-testid={`group-table-${by}`} opacity={loaded.loading ? 0.6 : 1}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th ta="start">{t(by === "provider" ? "dash.provider" : "dash.month")}</Table.Th>
            <Table.Th ta="end">{t("dash.income")}</Table.Th>
            <Table.Th ta="end">{t("dash.expenses")}</Table.Th>
            <Table.Th ta="end">{t("dash.net")}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {loaded.data.map((line) => (
            <Table.Tr key={line.key} data-testid="group-row">
              <Table.Td>{line.label}</Table.Td>
              <Table.Td ta="end">
                <Num>{money(line.incomeMinor)}</Num>
              </Table.Td>
              <Table.Td ta="end">
                <Num>{money(line.expenseMinor)}</Num>
              </Table.Td>
              <Table.Td ta="end">
                <Num>{money(line.netMinor)}</Num>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
        <Table.Tfoot>
          <Table.Tr data-testid="group-totals">
            <Table.Td fw={700}>{t("dash.total")}</Table.Td>
            <Table.Td ta="end">
              {totals === null ? "" : <Num>{money(totals.incomeMinor)}</Num>}
            </Table.Td>
            <Table.Td ta="end">
              {totals === null ? "" : <Num>{money(totals.expenseMinor)}</Num>}
            </Table.Td>
            <Table.Td ta="end">
              {totals === null ? "" : <Num>{money(totals.netMinor)}</Num>}
            </Table.Td>
          </Table.Tr>
        </Table.Tfoot>
      </Table>
    </Table.ScrollContainer>
  );
}
