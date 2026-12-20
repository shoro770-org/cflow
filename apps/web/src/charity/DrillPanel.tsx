import { Alert, Paper, SegmentedControl, Skeleton, Stack, Table, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { CharityDrillFigure } from "@cflow/contracts";
import { Num } from "../dashboard/Num.js";
import { money } from "../dashboard/format.js";
import { useLoaded } from "../dashboard/useLoaded.js";
import type { CharityApi } from "./api.js";

// The rows behind one charity figure of a month or year (FR-CHR-09). The footer total is the sum of the
// listed effects and equals the figure it stands behind; a refund shows its negative effect.
export function DrillPanel({
  api,
  period,
  figure,
  onFigure,
}: {
  api: CharityApi;
  period: string;
  figure: CharityDrillFigure;
  onFigure: (figure: CharityDrillFigure) => void;
}) {
  const { t } = useTranslation();
  const loaded = useLoaded((signal) => api.rows(period, figure, signal), `${period}|${figure}`);
  const data = loaded.data;
  return (
    <Paper withBorder p="md" data-testid="drill-panel" aria-busy={loaded.loading}>
      <Stack gap="xs">
        <Text fw={700}>{t("charity.drillTitle")}</Text>
        <SegmentedControl
          size="xs"
          data-testid="drill-figure"
          aria-label={t("charity.drillTitle")}
          value={figure}
          onChange={(value) => onFigure(value as CharityDrillFigure)}
          data={[
            { value: "flagged_income", label: t("charity.flaggedIncome") },
            { value: "flagged_expenses", label: t("charity.flaggedExpenses") },
            { value: "donated", label: t("charity.donated") },
          ]}
        />
        {loaded.failed ? <Alert color="red">{t("charity.unavailable")}</Alert> : null}
        {data === null || data.figure !== figure || data.period !== period ? (
          loaded.failed ? null : (
            <Skeleton height={60} />
          )
        ) : data.rows.length === 0 ? (
          <Text data-testid="drill-empty">{t("charity.noRows")}</Text>
        ) : (
          <Table data-testid="drill-table">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t("charity.colDate")}</Table.Th>
                <Table.Th>{t("charity.colDescription")}</Table.Th>
                <Table.Th>{t("charity.colCategory")}</Table.Th>
                <Table.Th>{t("charity.colAmount")}</Table.Th>
                <Table.Th>{t("charity.colEffect")}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.rows.map((row) => (
                <Table.Tr key={row.id} data-testid="drill-row">
                  <Table.Td>
                    <Num>{row.date}</Num>
                  </Table.Td>
                  <Table.Td>{row.description}</Table.Td>
                  <Table.Td>
                    {row.category}
                    {row.isRefund ? ` (${t("charity.refund")})` : ""}
                  </Table.Td>
                  <Table.Td>
                    <Num>{money(row.amountMinor)}</Num>
                  </Table.Td>
                  <Table.Td>
                    <Num>{money(row.contributionMinor)}</Num>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
        {data !== null && data.figure === figure && data.period === period ? (
          <Text fw={700} data-testid="drill-total">
            {t("charity.listTotal", { amount: money(data.totalMinor) })}
          </Text>
        ) : null}
      </Stack>
    </Paper>
  );
}
