import {
  Alert,
  Button,
  Checkbox,
  Group,
  Modal,
  NumberInput,
  Select,
  Stack,
  Switch,
  Text,
  TextInput,
} from "@mantine/core";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { RuleListName, RuleMatchCount, RuleView } from "@cflow/contracts";
import type { CategoryItem } from "../../categories/api.js";
import { useFlagShown } from "../../charity/tracking.js";
import type { CategoryOption } from "./ClassifyStrip.js";
import { afterSystemRules } from "../rules/place.js";
import { QueueApiError, type QueueApi } from "./api.js";

// "Create a rule from this row" (docs/ux/screens/work-queue.md section 4, FR-RUL-07, UXD-06): the keyword starts
// as the row's description for the person to cut down; the live count says how many rows it would match in the
// queue and elsewhere, and, when a position is given, which earlier rules would catch some of them first. The list
// follows the target category (an income category makes an income rule, searched by credits only). Saving creates
// the rule; the queue screen then classifies this row with the same category and flag. An empty position means the
// default place, right after the system rules of the list (D-132), the same default as the rules screen.
interface Props {
  rowId: string;
  description: string;
  initialCategoryId: string | null;
  /** The flag chosen on the row; undefined: the category's own start value. */
  initialFlag: boolean | undefined;
  flagOf: (categoryId: string) => boolean;
  options: CategoryOption[];
  categories: ReadonlyMap<string, CategoryItem>;
  api: QueueApi;
  onCancel: () => void;
  onCreated: (rule: RuleView) => void;
}

const ERROR_KEYS: Record<string, string> = {
  invalid_keyword: "queue.rule.error.keyword",
  charity_flag: "queue.rule.error.charityFlag",
  category_cancelled: "queue.rule.error.cancelled",
  invalid_position: "queue.rule.error.position",
};

export function RuleDialog({
  rowId,
  description,
  initialCategoryId,
  initialFlag,
  flagOf,
  options,
  categories,
  api,
  onCancel,
  onCreated,
}: Props) {
  const { t } = useTranslation();
  const [keyword, setKeyword] = useState(description);
  const [categoryId, setCategoryId] = useState<string | null>(initialCategoryId);
  const [touched, setTouched] = useState(initialFlag);
  const flagShown = useFlagShown();
  const flag = touched ?? (categoryId !== null && flagOf(categoryId));
  const [wholeWord, setWholeWord] = useState(false);
  const [position, setPosition] = useState<number | null>(null);
  const [count, setCount] = useState<RuleMatchCount | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const target = categoryId === null ? undefined : categories.get(categoryId);
  const list: RuleListName = target?.kind === "income" ? "income" : "expense";
  const trimmed = keyword.trim();
  // The default place of the list, once its rules are loaded; until then (or if they fail) none is sent.
  const [afterSystem, setAfterSystem] = useState<number | null>(null);
  const place = position ?? afterSystem;

  useEffect(() => {
    const controller = new AbortController();
    setAfterSystem(null);
    api.listRules(list, controller.signal).then(
      (rules) => setAfterSystem(afterSystemRules(rules)),
      () => setAfterSystem(null),
    );
    return () => controller.abort();
  }, [api, list]);

  // The live count, asked again a moment after the last change (reads only).
  useEffect(() => {
    if (trimmed === "") return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api
        .matchCount(
          {
            list,
            keyword: trimmed,
            wholeWord,
            exceptId: rowId,
            ...(place === null ? {} : { position: place }),
          },
          controller.signal,
        )
        .then(setCount, () => setCount(null));
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [api, list, trimmed, wholeWord, place, rowId]);

  const save = async (confirm: boolean) => {
    if (categoryId === null || trimmed === "") return;
    setBusy(true);
    setError(null);
    try {
      const rule = await api.createRule({
        list,
        keyword: trimmed,
        targetCategoryId: categoryId,
        ...(flagShown ? { maaserFlag: flag } : {}),
        wholeWord,
        ...(place === null ? {} : { position: place }),
        ...(confirm ? { confirm: true } : {}),
      });
      onCreated(rule);
    } catch (failure) {
      const code = failure instanceof QueueApiError ? failure.code : "failed";
      if (code === "confirmation_required") setNeedsConfirm(true);
      else setError(t(ERROR_KEYS[code] ?? "queue.rule.error.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal opened onClose={onCancel} title={t("queue.rule.title")} data-testid="rule-dialog">
      <Stack gap="sm">
        <TextInput
          label={t("queue.rule.keyword")}
          description={t("queue.rule.keywordHint")}
          value={keyword}
          onChange={(event) => setKeyword(event.currentTarget.value)}
          dir="auto"
          data-testid="rule-keyword"
        />
        <Select
          label={t("queue.category")}
          data={options}
          value={categoryId}
          onChange={setCategoryId}
          searchable
          data-testid="rule-category"
        />
        <Text size="sm" data-testid="rule-list">
          {t(`queue.rule.list.${list}`)}
        </Text>
        {flagShown ? (
          <Switch
            label={flag ? t("queue.flag.on") : t("queue.flag.off")}
            checked={flag}
            onChange={(event) => setTouched(event.currentTarget.checked)}
            data-testid="rule-flag"
          />
        ) : null}
        <Checkbox
          label={t("queue.rule.wholeWord")}
          checked={wholeWord}
          onChange={(event) => setWholeWord(event.currentTarget.checked)}
        />
        <NumberInput
          label={t("queue.rule.position")}
          description={t("queue.rule.positionHint")}
          min={1}
          allowDecimal={false}
          value={position ?? ""}
          {...(afterSystem === null ? {} : { placeholder: String(afterSystem) })}
          onChange={(value) => setPosition(typeof value === "number" && value >= 1 ? value : null)}
          data-testid="rule-position"
        />
        {count === null || trimmed === "" ? null : (
          <Text size="sm" data-testid="rule-count">
            {t("queue.rule.count", { queue: count.queue, other: count.other })}
          </Text>
        )}
        {count?.earlier !== undefined && count.earlier.length > 0 ? (
          <Alert color="yellow" data-testid="rule-earlier">
            <Stack gap={2}>
              <Text size="sm">{t("queue.rule.earlier")}</Text>
              {count.earlier.map((e) => (
                <Text size="sm" key={e.ruleId} dir="auto">
                  {t("queue.rule.earlierRow", {
                    position: e.position,
                    keyword: e.keyword,
                    count: e.rows,
                  })}
                </Text>
              ))}
            </Stack>
          </Alert>
        ) : null}
        {needsConfirm ? (
          <Alert color="yellow" data-testid="rule-confirm-note">
            {t("queue.rule.confirmSystem")}
          </Alert>
        ) : null}
        {error === null ? null : (
          <Alert color="red" data-testid="rule-error">
            {error}
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onCancel}>
            {t("queue.rule.cancel")}
          </Button>
          <Button
            onClick={() => void save(needsConfirm)}
            disabled={categoryId === null || trimmed === ""}
            loading={busy}
            data-testid="rule-save"
          >
            {needsConfirm ? t("queue.rule.saveConfirmed") : t("queue.rule.save")}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
