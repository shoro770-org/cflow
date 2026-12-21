import { Alert, SegmentedControl, Stack, Title } from "@mantine/core";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { HISTORY_VIEW, type Filter, type Sort, type ViewRow } from "@cflow/contracts";
import { DataTable } from "../../../table/DataTable.js";
import { httpApi, type QueryApi } from "../../../table/api.js";
import { BatchDrawer } from "./BatchDrawer.js";
import { UndoDialog } from "./UndoDialog.js";
import { httpHistoryApi, type BatchDetails, type HistoryApi } from "./api.js";

// Import history (route /import/history, FR-IMP-10, FR-IMP-13, docs/ux/screens/import-history-undo.md): the
// generic table over the registered `history` view, so every field sorts and filters (FR-XC-01), newest first,
// with the quick views all / active / undone. A row opens its details; an active import can be undone from there.
// After an undo the list reloads, so the row shows "undone" with its reason, who and when.
type QuickView = "all" | "committed" | "undone";

const NEWEST_FIRST: readonly Sort[] = [{ column: "committed_at", direction: "desc" }];

export function ImportHistory({
  csrfToken,
  api,
  queryApi = httpApi,
}: {
  csrfToken: string;
  api?: HistoryApi;
  queryApi?: QueryApi;
}) {
  const { t } = useTranslation();
  const history = useMemo(() => api ?? httpHistoryApi(csrfToken), [api, csrfToken]);
  const [quick, setQuick] = useState<QuickView>("all");
  const [open, setOpen] = useState<ViewRow | null>(null);
  const [undoing, setUndoing] = useState<BatchDetails | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [removed, setRemoved] = useState<number | null>(null);
  const fixed = useMemo<Filter[]>(
    () => (quick === "all" ? [] : [{ column: "status", op: "in", values: [quick] }]),
    [quick],
  );

  const title = (batch: BatchDetails) => {
    const provider = open?.["provider__label"] ?? open?.["provider"] ?? batch.provider;
    return `${String(provider)}, ${batch.fileName}`;
  };

  return (
    <Stack gap="md" data-testid="import-history">
      <Title order={2}>{t("import.history.title")}</Title>
      {removed !== null && (
        <Alert
          color="green"
          withCloseButton
          onClose={() => setRemoved(null)}
          data-testid="undo-done"
        >
          {t("import.undo.done", { count: removed })}
        </Alert>
      )}
      <SegmentedControl
        value={quick}
        onChange={(value) => setQuick(value as QuickView)}
        data={[
          { value: "all", label: t("import.history.quick.all") },
          { value: "committed", label: t("import.history.quick.active") },
          { value: "undone", label: t("import.history.quick.undone") },
        ]}
        data-testid="history-quick"
        w="fit-content"
      />
      <DataTable
        view={HISTORY_VIEW}
        api={queryApi}
        fixedFilters={fixed}
        defaultSort={NEWEST_FIRST}
        onRowClick={setOpen}
        refreshKey={refresh}
      />
      <BatchDrawer
        row={undoing === null ? open : null}
        api={history}
        onClose={() => setOpen(null)}
        onUndo={setUndoing}
      />
      {undoing !== null && (
        <UndoDialog
          batchId={undoing.id}
          title={title(undoing)}
          api={history}
          onCancel={() => {
            setUndoing(null);
            // The warning may have shown the import as undone meanwhile; the list shows the stored state.
            setRefresh((n) => n + 1);
          }}
          onUndone={(count) => {
            setUndoing(null);
            setOpen(null);
            setRemoved(count);
            setRefresh((n) => n + 1);
          }}
        />
      )}
    </Stack>
  );
}
