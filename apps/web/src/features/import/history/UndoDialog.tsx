import {
  Alert,
  Button,
  Checkbox,
  Group,
  Loader,
  Modal,
  Stack,
  Table,
  Text,
  Textarea,
  Title,
} from "@mantine/core";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toMinor } from "@cflow/domain";
import { formatAmount, formatIsoDate } from "../../../format/index.js";
import { ImportApiError } from "../api.js";
import { confirmationOf, type HistoryApi, type UndoPreview, type UndoRow } from "./api.js";

// The undo dialog of one import (FR-IMP-13, docs/ux/screens/import-history-undo.md section 3). It shows the
// server's warning: the number of rows that will be removed and every manually modified, approved and
// effective-dated row individually. The red button stays disabled until the tick box is ticked; focus starts on
// Cancel; while the undo runs the dialog cannot be closed. The request carries the counts of the warning shown, so
// a warning that went stale meanwhile is refused by the server, and the dialog then reloads it and asks again.
export function UndoDialog({
  batchId,
  title,
  api,
  onCancel,
  onUndone,
}: {
  batchId: string;
  title: string;
  api: HistoryApi;
  onCancel: () => void;
  onUndone: (removed: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "en" ? "en" : "he-IL";
  const [preview, setPreview] = useState<UndoPreview | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reason, setReason] = useState("");
  const [ticked, setTicked] = useState(false);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<"stale" | "failed" | "alreadyUndone" | null>(null);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      setPreview(await api.undoPreview(batchId));
    } catch {
      setLoadFailed(true);
    }
  }, [api, batchId]);

  useEffect(() => {
    void load();
  }, [load]);

  const confirm = async () => {
    if (preview === null) return;
    setRunning(true);
    setNotice(null);
    try {
      const trimmed = reason.trim();
      const result = await api.undo(
        batchId,
        trimmed === "" ? null : trimmed,
        confirmationOf(preview),
      );
      onUndone(result.removed);
    } catch (error) {
      const code = error instanceof ImportApiError ? error.code : "failed";
      if (code === "confirmation_stale") {
        // The rows changed while the dialog was open: show the new warning and ask for the tick again.
        setTicked(false);
        setNotice("stale");
        await load();
      } else if (code === "already_undone") {
        setNotice("alreadyUndone");
      } else {
        setNotice("failed");
      }
    } finally {
      setRunning(false);
    }
  };

  const amountOf = (row: UndoRow) => {
    const minor = BigInt(row.amountMinor);
    return formatAmount(toMinor(row.direction === "debit" ? -minor : minor));
  };

  const rowTable = (rows: readonly (UndoRow & { effectiveDate?: string })[], testId: string) => (
    <Table data-testid={testId} striped withTableBorder>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>{t("import.undo.col.date")}</Table.Th>
          <Table.Th>{t("import.undo.col.description")}</Table.Th>
          <Table.Th ta="end">{t("import.undo.col.amount")}</Table.Th>
          {rows.some((r) => r.effectiveDate !== undefined) && (
            <Table.Th>{t("import.undo.col.effectiveDate")}</Table.Th>
          )}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {rows.map((row) => (
          <Table.Tr key={row.id} data-testid={`${testId}-row`}>
            <Table.Td>{formatIsoDate(row.date, locale)}</Table.Td>
            <Table.Td dir="auto">{row.description}</Table.Td>
            <Table.Td ta="end" dir="ltr">
              {amountOf(row)}
            </Table.Td>
            {row.effectiveDate !== undefined && (
              <Table.Td>{formatIsoDate(row.effectiveDate, locale)}</Table.Td>
            )}
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );

  const later = preview?.alsoInLaterBatches.reduce((sum, b) => sum + b.rows, 0) ?? 0;
  const undone = preview?.status === "undone" || notice === "alreadyUndone";

  return (
    <Modal
      opened
      size={720}
      onClose={() => {
        if (!running) onCancel();
      }}
      closeOnEscape={!running}
      closeOnClickOutside={!running}
      withCloseButton={!running}
      title={t("import.undo.title", { title })}
      data-testid="undo-dialog"
    >
      <Stack gap="sm">
        {preview === null && !loadFailed && <Loader size="sm" />}
        {loadFailed && (
          <Alert color="red" role="alert" data-testid="undo-load-failed">
            <Group justify="space-between">
              <Text size="sm">{t("import.undo.loadFailed")}</Text>
              <Button size="xs" variant="default" onClick={() => void load()}>
                {t("import.history.retry")}
              </Button>
            </Group>
          </Alert>
        )}
        {notice === "stale" && (
          <Alert color="yellow" data-testid="undo-stale">
            {t("import.undo.stale")}
          </Alert>
        )}
        {notice === "failed" && (
          <Alert color="red" role="alert" data-testid="undo-failed">
            {t("import.undo.failed")}
          </Alert>
        )}
        {undone && (
          <Alert color="blue" data-testid="undo-already">
            {t("import.undo.alreadyUndone")}
          </Alert>
        )}
        {preview !== null && !undone && (
          <>
            <Title order={4} data-testid="undo-effect">
              {preview.rowCount > 0
                ? t("import.undo.effect", { count: preview.rowCount })
                : t("import.undo.noRows")}
            </Title>
            <Text size="sm">{t("import.undo.consequence")}</Text>
            {preview.modified.length === 0 && preview.approved.length === 0 && (
              <Text size="sm" data-testid="undo-nothing-changed">
                {t("import.undo.nothingChanged")}
              </Text>
            )}
            {preview.modified.length > 0 && (
              <Stack gap={4}>
                <Text fw={600}>
                  {t("import.undo.modified", { count: preview.modified.length })}
                </Text>
                {rowTable(preview.modified, "undo-modified")}
              </Stack>
            )}
            {preview.approved.length > 0 && (
              <Stack gap={4}>
                <Text fw={600}>
                  {t("import.undo.approved", { count: preview.approved.length })}
                </Text>
                {rowTable(preview.approved, "undo-approved")}
              </Stack>
            )}
            {preview.effectiveDated.length > 0 && (
              <Stack gap={4}>
                <Text fw={600}>
                  {t("import.undo.effectiveDated", { count: preview.effectiveDated.length })}
                </Text>
                {rowTable(preview.effectiveDated, "undo-effective")}
              </Stack>
            )}
            {later > 0 && (
              <Text size="sm" data-testid="undo-later">
                {t("import.undo.laterBatches", { count: later })}
              </Text>
            )}
            <Textarea
              label={t("import.undo.reason")}
              placeholder={t("import.undo.reasonPlaceholder")}
              dir="auto"
              maxLength={500}
              autosize
              minRows={1}
              value={reason}
              disabled={running}
              onChange={(e) => setReason(e.currentTarget.value)}
              data-testid="undo-reason"
            />
            <Checkbox
              label={t("import.undo.tick")}
              checked={ticked}
              disabled={running}
              onChange={(e) => setTicked(e.currentTarget.checked)}
              data-testid="undo-tick"
            />
          </>
        )}
        <Group justify="space-between">
          <Button
            variant="default"
            data-autofocus
            disabled={running}
            onClick={onCancel}
            data-testid="undo-cancel"
          >
            {t("import.undo.cancel")}
          </Button>
          {preview !== null && !undone && (
            <Button
              color="red"
              disabled={!ticked}
              loading={running}
              onClick={() => void confirm()}
              data-testid="undo-confirm"
            >
              {preview.rowCount > 0
                ? t("import.undo.confirm", { count: preview.rowCount })
                : t("import.undo.confirmEmpty")}
            </Button>
          )}
        </Group>
      </Stack>
    </Modal>
  );
}
