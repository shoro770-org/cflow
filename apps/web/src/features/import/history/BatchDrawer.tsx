import { Alert, Button, Drawer, Group, Loader, SimpleGrid, Stack, Text } from "@mantine/core";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { HISTORY_VIEW, type ViewRow } from "@cflow/contracts";
import { formatIsoDate } from "../../../format/index.js";
import { rangePeriod } from "../../../dashboard/period.js";
import { writeState } from "../../../dashboard/screenState.js";
import { enumValueLabel } from "../../../table/chips.js";
import type { BatchDetails, HistoryApi } from "./api.js";

// The details of one import (FR-IMP-10, docs/ux/screens/import-history-undo.md section 2): the file's range and
// export time, the counts, the link to the transactions that carry this import's reference, and for an undone
// import who undid it, when and why. The undo action is offered only for an import that is still active.
export function BatchDrawer({
  row,
  api,
  onClose,
  onUndo,
  onApproval,
}: {
  row: ViewRow | null;
  api: HistoryApi;
  onClose: () => void;
  onUndo: (batch: BatchDetails) => void;
  /** Approve or unapprove the whole import (shown for an active import). */
  onApproval?: (batch: BatchDetails, action: "approve" | "unapprove") => void;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "en" ? "en" : "he-IL";
  const id = row === null ? null : String(row["batch"]);
  const [details, setDetails] = useState<BatchDetails | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (id === null) return;
    setDetails(null);
    setFailed(false);
    try {
      setDetails(await api.details(id));
    } catch {
      setFailed(true);
    }
  }, [api, id]);

  useEffect(() => {
    void load();
  }, [load]);

  const label = (column: string) => {
    const value = row?.[column];
    const col = HISTORY_VIEW.columns.find((c) => c.id === column);
    if (value === null || value === undefined || col === undefined) return "";
    const text = row?.[`${column}__label`];
    return enumValueLabel(col, t, String(value), typeof text === "string" ? text : null);
  };
  const date = (value: string | null) => (value === null ? "" : formatIsoDate(value, locale));
  // Commit and undo times are stored in UTC and shown as such, like the history list (D-073).
  const utc = (iso: string | null) =>
    iso === null
      ? ""
      : t("import.history.utc", { date: date(iso.slice(0, 10)), time: iso.slice(11, 16) });

  const transactionsLink = (batch: BatchDetails) =>
    batch.dateMin === null || batch.dateMax === null
      ? null
      : `/transactions?${writeState({
          period: rangePeriod(batch.dateMin, batch.dateMax),
          filters: { import: { column: "import", op: "contains", value: batch.id } },
        }).toString()}`;

  const field = (name: string, value: string | number, testId?: string) => (
    <Stack gap={0}>
      <Text size="xs" c="dimmed">
        {t(`import.history.field.${name}`)}
      </Text>
      <Text size="sm" dir="auto" data-testid={testId}>
        {value}
      </Text>
    </Stack>
  );

  return (
    <Drawer
      opened={row !== null}
      onClose={onClose}
      position="left"
      size="lg"
      title={t("import.history.details")}
      data-testid="batch-drawer"
    >
      {failed && (
        <Alert color="red" role="alert" data-testid="batch-failed">
          <Group justify="space-between">
            <Text size="sm">{t("import.history.loadFailed")}</Text>
            <Button size="xs" variant="default" onClick={() => void load()}>
              {t("import.history.retry")}
            </Button>
          </Group>
        </Alert>
      )}
      {details === null && !failed && <Loader size="sm" />}
      {details !== null && (
        <Stack gap="md">
          <SimpleGrid cols={2}>
            {field("provider", label("provider"))}
            {field("file", details.fileName, "batch-file")}
            {field("status", t(`import.history.status.${details.status}`), "batch-status")}
            {field("committedAt", utc(details.committedAt))}
            {field("committedBy", label("committed_by"))}
            {field(
              "range",
              t("import.history.range", { from: date(details.dateMin), to: date(details.dateMax) }),
            )}
            {field("exportAt", details.exportLocalAt?.replace("T", " ").slice(0, 16) ?? "")}
            {field("added", details.rowsAdded, "batch-added")}
            {field("duplicate", details.rowsDuplicate)}
            {field("unparseable", details.rowsUnparseable)}
          </SimpleGrid>
          {details.status === "undone" && (
            <SimpleGrid cols={2} data-testid="batch-undo-record">
              {field("undoneAt", utc(details.undoneAt))}
              {field("undoneBy", label("undone_by"))}
              {field("undoReason", details.undoReason ?? "", "batch-undo-reason")}
            </SimpleGrid>
          )}
          <Group>
            {details.status === "undone" ? (
              <Text size="sm" c="dimmed">
                {t("import.history.rowsRemoved")}
              </Text>
            ) : (
              transactionsLink(details) !== null && (
                <Button
                  variant="default"
                  component={Link}
                  to={transactionsLink(details) ?? "/transactions"}
                  data-testid="batch-transactions"
                >
                  {t("import.history.transactions")}
                </Button>
              )
            )}
            {details.status === "committed" && onApproval !== undefined && (
              <>
                <Button
                  variant="light"
                  onClick={() => onApproval(details, "approve")}
                  data-testid="batch-approve"
                >
                  {t("approval.batch.approve")}
                </Button>
                <Button
                  variant="subtle"
                  onClick={() => onApproval(details, "unapprove")}
                  data-testid="batch-unapprove"
                >
                  {t("approval.batch.unapprove")}
                </Button>
              </>
            )}
            {details.status === "committed" && (
              <Button
                variant="outline"
                color="red"
                onClick={() => onUndo(details)}
                data-testid="batch-undo"
              >
                {t("import.history.undo")}
              </Button>
            )}
          </Group>
        </Stack>
      )}
    </Drawer>
  );
}
