import { Alert, Button, CloseButton, Group, Text } from "@mantine/core";
import { useCallback, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { ApprovalAction, ApprovalResult, ApprovalScope } from "@cflow/contracts";
import { ApprovalDialog } from "./ApprovalDialog.js";
import { httpApprovalApi, opposite, type ApprovalApi } from "./api.js";

// One approval flow for a screen (docs/ux/screens/approval.md sections 2 to 4): the level 2 dialog for a
// selection, a period or an import, and the result line with its undo. The undo is the opposite action on the
// rows the action changed, as a selection, so it touches nothing the action left alone; it is audited like any
// approval. A single row is applied by the caller at once (level 1) and handed to `show`.
interface Pending {
  action: ApprovalAction;
  scope: ApprovalScope;
  scopeLabel: string;
  note?: string;
}

interface Shown {
  result: ApprovalResult;
  state: "done" | "undoing" | "undone" | "undoFailed";
}

export function useApproval({
  api = httpApprovalApi,
  onChanged,
}: {
  api?: ApprovalApi;
  /** Called after every change of approval state (the action and its undo), to reload what shows it. */
  onChanged: () => void;
}): {
  start: (pending: Pending) => void;
  show: (result: ApprovalResult) => void;
  dialog: ReactNode;
  notice: ReactNode;
} {
  const { t } = useTranslation();
  const [pending, setPending] = useState<Pending | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);

  const show = useCallback(
    (result: ApprovalResult) => {
      setShown({ result, state: "done" });
      onChanged();
    },
    [onChanged],
  );

  const undo = async () => {
    if (shown === null) return;
    const { result } = shown;
    setShown({ result, state: "undoing" });
    try {
      await api.apply(
        opposite(result.action),
        { kind: "selection", ids: result.changedIds },
        { confirm: true, expectedCount: result.changedIds.length },
      );
      setShown({ result, state: "undone" });
      onChanged();
    } catch {
      setShown({ result, state: "undoFailed" });
    }
  };

  const text = (result: ApprovalResult): string => {
    if (result.changed === 0) return t("approval.result.nothing");
    if (result.action === "unapprove")
      return t("approval.result.unapproved", { count: result.changed });
    return result.skippedUnclassified > 0
      ? t("approval.result.approvedSkipped", {
          count: result.changed,
          skipped: result.skippedUnclassified,
        })
      : t("approval.result.approved", { count: result.changed });
  };

  const dialog =
    pending === null ? null : (
      <ApprovalDialog
        action={pending.action}
        scope={pending.scope}
        scopeLabel={pending.scopeLabel}
        {...(pending.note === undefined ? {} : { note: pending.note })}
        api={api}
        onCancel={() => setPending(null)}
        onDone={(result) => {
          setPending(null);
          show(result);
        }}
      />
    );

  const notice =
    shown === null ? null : (
      <Alert
        color={shown.state === "undoFailed" ? "red" : "green"}
        role="status"
        data-testid="approval-result"
      >
        <Group justify="space-between" wrap="nowrap">
          <Text size="sm" data-testid="approval-result-text">
            {shown.state === "undone"
              ? t("approval.result.undone")
              : shown.state === "undoFailed"
                ? t("approval.result.undoFailed")
                : text(shown.result)}
          </Text>
          <Group gap="xs" wrap="nowrap">
            {shown.result.changedIds.length > 0 &&
            (shown.state === "done" || shown.state === "undoing") ? (
              <Button
                size="xs"
                variant="default"
                loading={shown.state === "undoing"}
                onClick={() => void undo()}
                data-testid="approval-undo"
              >
                {t("approval.result.undo")}
              </Button>
            ) : null}
            <CloseButton aria-label={t("approval.result.dismiss")} onClick={() => setShown(null)} />
          </Group>
        </Group>
      </Alert>
    );

  return { start: setPending, show, dialog, notice };
}
