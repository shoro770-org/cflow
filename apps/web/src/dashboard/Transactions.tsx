import { Group, Stack, Title } from "@mantine/core";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { LEDGER_VIEW, type ViewRow } from "@cflow/contracts";
import { DataTable } from "../table/DataTable.js";
import { httpApi, type QueryApi } from "../table/api.js";
import { BasisNote, PeriodSelector } from "./PeriodSelector.js";
import { TransactionDrawer } from "../transactions/TransactionDrawer.js";
import { readState, specFilters, writeState } from "./screenState.js";

// Transactions screen (route /transactions): the generic table over the ledger view with the period of the
// page (FR-DASH-02). Period and filters come from the URL, so every drill-down of the Overview lands here with
// the same period and filters, and the totals in the footer follow them (FR-XC-02).
export function Transactions({ api = httpApi }: { api?: QueryApi }) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const state = useMemo(() => readState(params), [params]);
  // The period is a fixed filter of the table; the table's own chips are the person's filters.
  const [open, setOpen] = useState<ViewRow | null>(null);
  const [refresh, setRefresh] = useState(0);
  const fixed = useMemo(() => specFilters({ ...state, filters: {} }), [state]);

  return (
    <Stack gap="md" data-testid="transactions">
      <Title order={2} data-testid="transactions-title">
        {t("tx.title")}
      </Title>
      <Group gap="md" align="flex-start">
        <Stack gap={4}>
          <PeriodSelector
            period={state.period}
            onChange={(period) => setParams(writeState({ ...state, period }), { replace: true })}
          />
          <BasisNote />
        </Stack>
      </Group>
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
      />
      <TransactionDrawer
        row={open}
        onClose={() => setOpen(null)}
        onSaved={() => setRefresh((n) => n + 1)}
      />
    </Stack>
  );
}
