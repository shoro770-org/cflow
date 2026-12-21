import { Button, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { LEDGER_VIEW, type ViewRow } from "@cflow/contracts";
import { DataTable } from "../table/DataTable.js";
import { httpApi, type QueryApi } from "../table/api.js";
import { BasisNote, PeriodSelector } from "./PeriodSelector.js";
import { TransactionDrawer } from "../transactions/TransactionDrawer.js";
import { readState, specFilters, writeState } from "./screenState.js";
import { formatIsoDate } from "../format/index.js";
import { httpApprovalApi, type ApprovalApi } from "../features/approval/api.js";
import { useApproval } from "../features/approval/useApproval.js";

// Transactions screen (route /transactions): the generic table over the ledger view with the period of the
// page (FR-DASH-02). Period and filters come from the URL, so every drill-down of the Overview lands here with
// the same period and filters, and the totals in the footer follow them (FR-XC-02). Approval (M3-07,
// docs/ux/screens/approval.md section 2): the header approves or unapproves the page's period by original date,
// and the bulk bar acts on the selected rows; both through the level 2 dialog.
export function Transactions({
  api = httpApi,
  approvalApi = httpApprovalApi,
}: {
  api?: QueryApi;
  approvalApi?: ApprovalApi;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "en" ? "en" : "he-IL";
  const [params, setParams] = useSearchParams();
  const state = useMemo(() => readState(params), [params]);
  // The period is a fixed filter of the table; the table's own chips are the person's filters.
  const [open, setOpen] = useState<ViewRow | null>(null);
  const [refresh, setRefresh] = useState(0);
  const fixed = useMemo(() => specFilters({ ...state, filters: {} }), [state]);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const reload = useCallback(() => setRefresh((n) => n + 1), []);
  const approval = useApproval({
    api: approvalApi,
    onChanged: () => {
      setSelected(new Set());
      reload();
    },
  });
  const periodLabel = t("approval.period.scope", {
    from: formatIsoDate(state.period.from, locale),
    to: formatIsoDate(state.period.to, locale),
  });
  const filtered = Object.keys(state.filters).length > 0;
  const startPeriod = (action: "approve" | "unapprove") =>
    approval.start({
      action,
      scope: { kind: "period", from: state.period.from, to: state.period.to },
      scopeLabel: periodLabel,
      ...(filtered ? { note: t("approval.period.filtersNote") } : {}),
    });
  const startSelection = (action: "approve" | "unapprove") =>
    approval.start({
      action,
      scope: { kind: "selection", ids: [...selected] },
      scopeLabel: t("approval.selection.scope", { count: selected.size }),
    });

  return (
    <Stack gap="md" data-testid="transactions">
      <Title order={2} data-testid="transactions-title">
        {t("tx.title")}
      </Title>
      <Group gap="md" align="flex-start">
        <Stack gap={4}>
          <PeriodSelector
            period={state.period}
            onChange={(period) => {
              setSelected(new Set());
              setParams(writeState({ ...state, period }), { replace: true });
            }}
          />
          <BasisNote />
        </Stack>
        <Group gap="xs">
          <Button
            variant="light"
            onClick={() => startPeriod("approve")}
            data-testid="approve-period"
          >
            {t("approval.period.approve")}
          </Button>
          <Button
            variant="subtle"
            onClick={() => startPeriod("unapprove")}
            data-testid="unapprove-period"
          >
            {t("approval.period.unapprove")}
          </Button>
        </Group>
      </Group>
      {approval.notice}
      {selected.size > 0 ? (
        <Paper withBorder p="xs" data-testid="bulk-bar">
          <Group justify="space-between">
            <Text size="sm" fw={600} data-testid="bulk-count">
              {t("approval.selection.count", { count: selected.size })}
            </Text>
            <Group gap="xs">
              <Button
                size="xs"
                onClick={() => startSelection("approve")}
                data-testid="bulk-approve"
              >
                {t("approval.selection.approve")}
              </Button>
              <Button
                size="xs"
                variant="default"
                onClick={() => startSelection("unapprove")}
                data-testid="bulk-unapprove"
              >
                {t("approval.selection.unapprove")}
              </Button>
              <Button
                size="xs"
                variant="subtle"
                onClick={() => setSelected(new Set())}
                data-testid="bulk-clear"
              >
                {t("approval.selection.clear")}
              </Button>
            </Group>
          </Group>
        </Paper>
      ) : null}
      <DataTable
        view={LEDGER_VIEW}
        api={api}
        fixedFilters={fixed}
        filters={state.filters}
        onFiltersChange={(filters) =>
          setParams(writeState({ ...state, filters }), { replace: true })
        }
        onRowClick={setOpen}
        refreshKey={refresh}
        selectedIds={selected}
        onSelectionChange={setSelected}
      />
      <TransactionDrawer
        row={open}
        onClose={() => setOpen(null)}
        onSaved={reload}
        approvalApi={approvalApi}
      />
      {approval.dialog}
    </Stack>
  );
}
