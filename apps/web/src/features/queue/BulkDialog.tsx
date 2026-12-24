import { Alert, Button, Group, Modal, Select, Stack, Switch, Text } from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFlagShown } from "../../charity/tracking.js";
import type { CategoryOption } from "./ClassifyStrip.js";

// Bulk assignment of the selected queue rows (docs/ux/screens/work-queue.md section 5, FR-RUL-06): one category
// and one visible flag for all of them; with more than one row the dialog states the count (impact preview level
// 2, count only, no reason since every row is unclassified).
interface Props {
  count: number;
  options: CategoryOption[];
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  /** The flag a category starts with. */
  flagOf: (categoryId: string) => boolean;
  /** The flag is undefined while it is hidden: the server keeps it right. */
  onConfirm: (categoryId: string, flag: boolean | undefined) => void;
}

export function BulkDialog({ count, options, busy, error, flagOf, onCancel, onConfirm }: Props) {
  const { t } = useTranslation();
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [touched, setTouched] = useState<boolean | null>(null);
  const flagShown = useFlagShown();
  const flag = touched ?? (categoryId !== null && flagOf(categoryId));
  return (
    <Modal
      opened
      onClose={onCancel}
      title={t("queue.bulk.title", { count })}
      data-testid="queue-bulk-dialog"
    >
      <Stack gap="sm">
        <Select
          label={t("queue.category")}
          data={options}
          value={categoryId}
          onChange={setCategoryId}
          searchable
          data-testid="queue-bulk-category"
        />
        {flagShown ? (
          <Switch
            label={flag ? t("queue.flag.on") : t("queue.flag.off")}
            checked={flag}
            onChange={(event) => setTouched(event.currentTarget.checked)}
            data-testid="queue-bulk-flag"
          />
        ) : null}
        <Text size="sm" data-testid="queue-bulk-will">
          {t(flagShown ? "queue.bulk.will" : "queue.bulk.willCategory", { count })}
        </Text>
        {error === null ? null : (
          <Alert color="red" data-testid="queue-bulk-error">
            {error}
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onCancel}>
            {t("queue.bulk.cancel")}
          </Button>
          <Button
            disabled={categoryId === null}
            loading={busy}
            onClick={() =>
              categoryId !== null && onConfirm(categoryId, flagShown ? flag : undefined)
            }
            data-testid="queue-bulk-confirm"
          >
            {t("queue.bulk.confirm", { count })}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
