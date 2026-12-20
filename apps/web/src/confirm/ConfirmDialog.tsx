import { Button, Group, Modal, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

// The shared confirmation of a destructive action (M6-05, FR-MGT-06, docs/ux/screens/global-patterns.md
// section 4): the title is the action, the body states the effect size, the red primary button repeats the verb,
// and focus lands on Cancel. Esc and the close button count as Cancel.
export function ConfirmDialog({
  title,
  effect,
  confirmLabel,
  busy = false,
  onConfirm,
  onCancel,
}: {
  title: string;
  effect: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Modal opened onClose={onCancel} title={title} data-testid="confirm-dialog">
      <Stack gap="sm">
        <Text data-testid="confirm-effect">{effect}</Text>
        <Group justify="space-between">
          <Button variant="default" data-autofocus data-testid="confirm-cancel" onClick={onCancel}>
            {t("confirm.cancel")}
          </Button>
          <Button color="red" loading={busy} data-testid="confirm-apply" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
