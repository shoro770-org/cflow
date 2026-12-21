import { Alert, Button, Group, Loader, Modal, Stack, Table, Text, Title } from "@mantine/core";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  ApprovalAction,
  ApprovalPreview,
  ApprovalResult,
  ApprovalScope,
  ApprovalSkippedRow,
} from "@cflow/contracts";
import { toMinor } from "@cflow/domain";
import { formatAmount, formatIsoDate } from "../../format/index.js";
import { ApprovalApiError, type ApprovalApi } from "./api.js";

// The level 2 dialog of a bulk approve or unapprove (FR-APR-02, FR-APR-05, docs/ux/screens/approval.md sections
// 3 and 4): a selection, a period by original date or an import. It shows the server's preview: how many rows
// change, the unclassified rows an approve skips (listed, never blocking the rest) and the rows already in the
// target state. The request carries the count the person saw, so a preview that went stale meanwhile is refused;
// the dialog then reloads it and asks again. Focus starts on Cancel; while the action runs it cannot be closed.
export function ApprovalDialog({
  action,
  scope,
  scopeLabel,
  note,
  api,
  onCancel,
  onDone,
}: {
  action: ApprovalAction;
  scope: ApprovalScope;
  /** The scope in words (the period, the selection, the import), shown in the title. */
  scopeLabel: string;
  /** An extra line the caller needs said, e.g. that the table filters do not narrow a period. */
  note?: string;
  api: ApprovalApi;
  onCancel: () => void;
  onDone: (result: ApprovalResult) => void;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "en" ? "en" : "he-IL";
  const [preview, setPreview] = useState<ApprovalPreview | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<"stale" | "failed" | null>(null);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      setPreview(await api.preview(action, scope));
    } catch {
      setLoadFailed(true);
    }
  }, [api, action, scope]);

  useEffect(() => {
    void load();
  }, [load]);

  const confirm = async () => {
    if (preview === null) return;
    setRunning(true);
    setNotice(null);
    try {
      onDone(await api.apply(action, scope, { confirm: true, expectedCount: preview.willChange }));
    } catch (error) {
      if (error instanceof ApprovalApiError && error.code === "preview_stale") {
        setNotice("stale");
        await load();
      } else {
        setNotice("failed");
      }
    } finally {
      setRunning(false);
    }
  };

  const amountOf = (row: ApprovalSkippedRow) => {
    const minor = BigInt(row.amountMinor);
    return formatAmount(toMinor(row.direction === "debit" ? -minor : minor));
  };

  const skipped = preview?.skippedUnclassified ?? [];
  const nothing = preview !== null && preview.willChange === 0;

  return (
    <Modal
      opened
      size={640}
      onClose={() => {
        if (!running) onCancel();
      }}
      closeOnEscape={!running}
      closeOnClickOutside={!running}
      withCloseButton={!running}
      title={t(`approval.dialog.title.${action}`, { scope: scopeLabel })}
      data-testid="approval-dialog"
    >
      <Stack gap="sm">
        {preview === null && !loadFailed && <Loader size="sm" />}
        {loadFailed && (
          <Alert color="red" role="alert" data-testid="approval-load-failed">
            <Group justify="space-between">
              <Text size="sm">{t("approval.dialog.loadFailed")}</Text>
              <Button size="xs" variant="default" onClick={() => void load()}>
                {t("approval.dialog.retry")}
              </Button>
            </Group>
          </Alert>
        )}
        {notice === "stale" && (
          <Alert color="yellow" data-testid="approval-stale">
            {t("approval.dialog.stale")}
          </Alert>
        )}
        {notice === "failed" && (
          <Alert color="red" role="alert" data-testid="approval-failed">
            {t(`approval.dialog.failed.${action}`)}
          </Alert>
        )}
        {preview !== null && (
          <>
            {scope.kind === "period" && (
              <Text size="sm" data-testid="approval-basis">
                {t("approval.dialog.byOriginal")}
              </Text>
            )}
            {note !== undefined && (
              <Text size="sm" c="dimmed" data-testid="approval-note">
                {note}
              </Text>
            )}
            <Title order={4} data-testid="approval-will">
              {t(`approval.dialog.will.${action}`, { count: preview.willChange })}
            </Title>
            {skipped.length > 0 && (
              <Stack gap={4}>
                <Text fw={600} data-testid="approval-skipped">
                  {t("approval.dialog.skipped", { count: skipped.length })}
                </Text>
                <Table data-testid="approval-skipped-table" striped withTableBorder>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>{t("approval.dialog.col.date")}</Table.Th>
                      <Table.Th>{t("approval.dialog.col.description")}</Table.Th>
                      <Table.Th ta="end">{t("approval.dialog.col.amount")}</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {skipped.map((row) => (
                      <Table.Tr key={row.id} data-testid="approval-skipped-row">
                        <Table.Td>{formatIsoDate(row.originalDate, locale)}</Table.Td>
                        <Table.Td dir="auto">{row.description}</Table.Td>
                        <Table.Td ta="end" dir="ltr">
                          {amountOf(row)}
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Stack>
            )}
            <Text size="sm" data-testid="approval-already">
              {t(`approval.dialog.already.${action}`, { count: preview.alreadyInState })}
            </Text>
            <Text size="sm">
              {nothing
                ? t(`approval.dialog.nothingReason.${action}`)
                : t(`approval.dialog.consequence.${action}`)}
            </Text>
          </>
        )}
        <Group justify="space-between">
          <Button
            variant="default"
            data-autofocus
            disabled={running}
            onClick={onCancel}
            data-testid="approval-cancel"
          >
            {t("approval.dialog.cancel")}
          </Button>
          {preview !== null && (
            <Button
              disabled={nothing}
              loading={running}
              onClick={() => void confirm()}
              data-testid="approval-confirm"
            >
              {nothing
                ? t(`approval.dialog.nothing.${action}`)
                : t(`approval.dialog.confirm.${action}`, { count: preview.willChange })}
            </Button>
          )}
        </Group>
      </Stack>
    </Modal>
  );
}
