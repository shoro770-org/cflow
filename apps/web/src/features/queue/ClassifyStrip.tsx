import { Alert, Anchor, Button, Group, Select, Stack, Switch, Text } from "@mantine/core";
import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import type { CategoryItem } from "../../categories/api.js";
import { useFlagShown } from "../../charity/tracking.js";

// The classify strip of the focused queue row (docs/ux/screens/work-queue.md sections 2 and 2b): the category
// typeahead, the ma'aser flag shown as text and preset to the flag last used with that category (D-109), and,
// for a credit, the type it will be recorded as (D-043). Presentational: the queue screen owns the draft and
// the keyboard.
export interface Draft {
  categoryId: string | null;
  flag: boolean;
  /** True when the flag was preset from an earlier row of the chosen category ("same as last time"). */
  flagFromHistory: boolean;
}

export interface CategoryOption {
  value: string;
  label: string;
}

interface Props {
  draft: Draft;
  options: CategoryOption[];
  chosen: CategoryItem | undefined;
  credit: boolean;
  busy: boolean;
  error: string | null;
  pickerRef: Ref<HTMLInputElement>;
  assignRef: Ref<HTMLButtonElement>;
  onCategory: (id: string | null) => void;
  onFlag: (flag: boolean) => void;
  onAssign: () => void;
  onRule: () => void;
  onDetails: () => void;
}

export function ClassifyStrip({
  draft,
  options,
  chosen,
  credit,
  busy,
  error,
  pickerRef,
  assignRef,
  onCategory,
  onFlag,
  onAssign,
  onRule,
  onDetails,
}: Props) {
  const { t } = useTranslation();
  const flagShown = useFlagShown();
  return (
    <Stack gap="xs" data-testid="classify-strip" onClick={(event) => event.stopPropagation()}>
      {credit ? (
        <Text size="sm" data-testid="queue-credit">
          {t("queue.credit.label")}
        </Text>
      ) : null}
      <Group gap="md" align="flex-end" wrap="wrap">
        <Select
          ref={pickerRef}
          label={t("queue.category")}
          placeholder={t("queue.categoryPlaceholder")}
          data={options}
          value={draft.categoryId}
          onChange={onCategory}
          searchable
          w={280}
          data-testid="queue-category"
        />
        {flagShown ? (
          <Stack gap={2}>
            <Switch
              label={draft.flag ? t("queue.flag.on") : t("queue.flag.off")}
              checked={draft.flag}
              onChange={(event) => onFlag(event.currentTarget.checked)}
              data-testid="queue-flag"
            />
            {draft.flagFromHistory && draft.categoryId !== null ? (
              <Text size="xs" c="dimmed" data-testid="queue-flag-preset">
                {t("queue.flag.preset")}
              </Text>
            ) : null}
          </Stack>
        ) : null}
        <Button
          ref={assignRef}
          onClick={onAssign}
          disabled={draft.categoryId === null}
          loading={busy}
          data-testid="queue-assign"
        >
          {t("queue.assign")}
        </Button>
        <Anchor
          component="button"
          type="button"
          size="sm"
          onClick={onRule}
          data-testid="queue-rule"
        >
          {t("queue.rule.open")}
        </Anchor>
        <Anchor
          component="button"
          type="button"
          size="sm"
          onClick={onDetails}
          data-testid="queue-details"
        >
          {t("queue.details")}
        </Anchor>
      </Group>
      {credit && chosen !== undefined ? (
        <Text size="sm" fw={600} data-testid="queue-credit-type">
          {chosen.kind === "income" ? t("queue.credit.income") : t("queue.credit.refund")}
        </Text>
      ) : null}
      {error === null ? null : (
        <Alert color="red" data-testid="queue-error">
          {error}
        </Alert>
      )}
    </Stack>
  );
}
