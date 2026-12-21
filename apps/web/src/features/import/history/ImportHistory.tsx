import { Alert, SegmentedControl, Stack, Title } from "@mantine/core";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { HISTORY_VIEW, type Filter, type Sort, type ViewRow } from "@cflow/contracts";
import { DataTable } from "../../../table/DataTable.js";
import { httpApi, type QueryApi } from "../../../table/api.js";
import { BatchDrawer } from "./BatchDrawer.js";
import { UndoDialog } from "./UndoDialog.js";
import { httpHistoryApi, type BatchDetails, type HistoryApi } from "./api.js";
import type { ApprovalApi } from "../../approval/api.js";
import { useApproval } from "../../approval/useApproval.js";

// Import history (route /import/history, FR-IMP-10, FR-IMP-13, docs/ux/screens/import-history-undo.md): the
// generic table over the registered `history` view, so every field sorts and filters (FR-XC-01), newest first,
// with the quick views all / active / undone. A row opens its details; an active import can be undone from there.
// After an undo the list reloads, so the row shows "undone" with its reason, who and when. An active import can
// also be approved or unapproved as a whole (FR-APR-02, docs/ux/screens/approval.md section 2).
type QuickView = "all" | "committed" | "undone";

const NEWEST_FIRST: readonly Sort[] = [{ column: "committed_at", direction: "desc" }];

export function ImportHistory({
  csrfToken,
  api,
  queryApi = httpApi,
  approvalApi,
}: {
  csrfToken: string;
  api?: HistoryApi;
  queryApi?: QueryApi;
  approvalApi?: ApprovalApi;
}) {
  const { t } = useTranslation();
  const history = useMemo(() => api ?? httpHistoryApi(csrfToken), [api, csrfToken]);
  const [quick, setQuick] = useState<QuickView>("all");
  const [open, setOpen] = useState<ViewRow | null>(null);
  const [undoing, setUndoing] = useState<BatchDetails | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [removed, setRemoved] = useState<number | null>(null);
  const approval = useApproval({
    ...(approvalApi === undefined ? {} : { api: approvalApi }),
    onChanged: () => setRefresh((n) => n + 1),
  });
  const startApproval = (batch: BatchDetails, action: "approve" | "unapprove") => {
    setOpen(null);
    approval.start({
      action,
      scope: { kind: "batch", batchId: batch.id },
      scopeLabel: title(batch),
    });
  };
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
      {approval.notice}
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
        onApproval={startApproval}
      />
      {approval.dialog}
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
