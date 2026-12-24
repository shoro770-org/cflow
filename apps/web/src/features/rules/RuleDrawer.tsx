import {
  Alert,
  Anchor,
  Button,
  Checkbox,
  Divider,
  Drawer,
  Group,
  NumberInput,
  Radio,
  Select,
  Stack,
  Switch,
  Text,
  TextInput,
} from "@mantine/core";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { RuleListName, RuleMatchCount, RuleView } from "@cflow/contracts";
import { normalizeDescription } from "@cflow/domain";
import { useFlagShown, useIncomeCounts } from "../../charity/tracking.js";
import { RuleHistory } from "./RuleHistory.js";
import { RulesApiError, type RulesApi } from "./api.js";

// Add or edit one rule (docs/ux/screens/rules.md section 4): keyword, category (active categories that fit the
// list), ma'aser flag set per rule (FR-CHR-07), whole word (D-081) and, for a new rule, its place. While the
// keyword is typed the live count says how many stored rows it matches and the shadow warning names earlier
// rules that catch some of them first; saving is allowed regardless. An exact duplicate keyword of the same list
// is blocked (UXD-16). Editing shows the rule's history underneath.
export interface CategoryOption {
  value: string;
  label: string;
}

export type DrawerMode =
  | {
      kind: "new";
      list: RuleListName;
      /** A duplicated rule's values. */
      from?: RuleView;
      /** Where "after the system rules" lands in this list (the default place). */
      afterSystem: number;
    }
  | { kind: "edit"; rule: RuleView };

interface Props {
  mode: DrawerMode;
  /** The rules of the same list, for the duplicate check. */
  sameList: readonly RuleView[];
  options: CategoryOption[];
  api: RulesApi;
  onCancel: () => void;
  onSaved: (rule: RuleView) => void;
  onOpenRule: (id: string) => void;
}

type Place = "afterSystem" | "top" | "end" | "number";

const ERROR_KEYS: Record<string, string> = {
  invalid_keyword: "rules.error.keyword",
  charity_flag: "rules.error.charityFlag",
  category_cancelled: "rules.error.cancelled",
  category_not_found: "rules.error.category",
  invalid_target: "rules.error.target",
  invalid_position: "rules.error.position",
  not_found: "rules.error.notFound",
};

export function RuleDrawer({ mode, sameList, options, api, onCancel, onSaved, onOpenRule }: Props) {
  const { t } = useTranslation();
  const editing = mode.kind === "edit" ? mode.rule : null;
  const start = editing ?? (mode.kind === "new" ? mode.from : undefined);
  const list: RuleListName = editing?.list ?? (mode.kind === "new" ? mode.list : "expense");
  const [keyword, setKeyword] = useState(start?.keyword ?? "");
  const [categoryId, setCategoryId] = useState<string | null>(start?.targetCategoryId ?? null);
  const flagShown = useFlagShown();
  const incomeCounts = useIncomeCounts();
  const [flag, setFlag] = useState(start?.maaserFlag ?? (incomeCounts && list === "income"));
  const [wholeWord, setWholeWord] = useState(start?.wholeWord ?? false);
  const [place, setPlace] = useState<Place>("afterSystem");
  const [number, setNumber] = useState<number | null>(null);
  const [count, setCount] = useState<RuleMatchCount | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const trimmed = keyword.trim();
  const last = sameList.length;

  const position: number | undefined =
    editing !== null
      ? editing.position
      : mode.kind !== "new"
        ? undefined
        : place === "top"
          ? 1
          : place === "afterSystem"
            ? mode.afterSystem
            : place === "end"
              ? last + 1
              : (number ?? undefined);

  const normalized = normalizeDescription(trimmed);
  const duplicate = sameList.find(
    (r) => r.id !== editing?.id && normalizeDescription(r.keyword) === normalized,
  );

  // The live count and the shadow warning, asked again a moment after the last change (reads only).
  useEffect(() => {
    if (trimmed === "") return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api
        .matchCount(
          { list, keyword: trimmed, wholeWord, ...(position === undefined ? {} : { position }) },
          controller.signal,
        )
        .then(setCount, () => setCount(null));
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [api, list, trimmed, wholeWord, position]);

  const save = async () => {
    if (categoryId === null || trimmed === "" || duplicate !== undefined) return;
    setBusy(true);
    setError(null);
    try {
      const rule =
        editing === null
          ? await api.create({
              list,
              keyword: trimmed,
              targetCategoryId: categoryId,
              ...(flagShown ? { maaserFlag: flag } : {}),
              wholeWord,
              ...(position === undefined ? {} : { position }),
              ...(needsConfirm ? { confirm: true } : {}),
            })
          : await api.update(editing.id, {
              ...(trimmed === editing.keyword ? {} : { keyword: trimmed }),
              ...(categoryId === editing.targetCategoryId ? {} : { targetCategoryId: categoryId }),
              ...(!flagShown || flag === editing.maaserFlag ? {} : { maaserFlag: flag }),
              ...(wholeWord === editing.wholeWord ? {} : { wholeWord }),
            });
      onSaved(rule);
    } catch (failure) {
      const code = failure instanceof RulesApiError ? failure.code : "failed";
      if (code === "confirmation_required") setNeedsConfirm(true);
      else setError(t(ERROR_KEYS[code] ?? "rules.error.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      opened
      onClose={onCancel}
      position="right"
      size="md"
      title={editing === null ? t("rules.drawer.newTitle") : t("rules.drawer.editTitle")}
      data-testid="rule-drawer"
    >
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          {t(`rules.drawer.list.${list}`)}
        </Text>
        <TextInput
          label={t("rules.drawer.keyword")}
          value={keyword}
          onChange={(event) => setKeyword(event.currentTarget.value)}
          dir="auto"
          error={trimmed === "" && keyword !== "" ? t("rules.error.keyword") : undefined}
          data-testid="rule-keyword"
        />
        {duplicate === undefined ? null : (
          <Alert color="red" data-testid="rule-duplicate">
            <Group gap="xs">
              <Text size="sm">{t("rules.drawer.duplicate", { position: duplicate.position })}</Text>
              <Anchor component="button" size="sm" onClick={() => onOpenRule(duplicate.id)}>
                {t("rules.drawer.openDuplicate")}
              </Anchor>
            </Group>
          </Alert>
        )}
        <Select
          label={t("rules.drawer.category")}
          data={options}
          value={categoryId}
          onChange={setCategoryId}
          searchable
          data-testid="rule-category"
        />
        {flagShown ? (
          <Switch
            label={flag ? t("rules.flag.on") : t("rules.flag.off")}
            description={t("rules.drawer.flagHint")}
            checked={flag}
            onChange={(event) => setFlag(event.currentTarget.checked)}
            data-testid="rule-flag"
          />
        ) : null}
        <Checkbox
          label={t("rules.drawer.wholeWord")}
          checked={wholeWord}
          onChange={(event) => setWholeWord(event.currentTarget.checked)}
          data-testid="rule-whole-word"
        />
        {mode.kind === "new" ? (
          <Radio.Group
            label={t("rules.drawer.place")}
            value={place}
            onChange={(value) => setPlace(value as Place)}
          >
            <Stack gap={4} mt={4}>
              <Radio value="afterSystem" label={t("rules.drawer.placeAfterSystem")} />
              <Radio value="top" label={t("rules.drawer.placeTop")} />
              <Radio value="end" label={t("rules.drawer.placeEnd")} />
              <Radio value="number" label={t("rules.drawer.placeNumber")} />
            </Stack>
          </Radio.Group>
        ) : null}
        {mode.kind === "new" && place === "number" ? (
          <NumberInput
            label={t("rules.drawer.position")}
            min={1}
            max={last + 1}
            allowDecimal={false}
            value={number ?? ""}
            onChange={(value) => setNumber(typeof value === "number" && value >= 1 ? value : null)}
            data-testid="rule-position"
          />
        ) : null}
        {count === null || trimmed === "" ? null : (
          <Text size="sm" data-testid="rule-count">
            {t("rules.drawer.count", {
              total: count.queue + count.other,
              queue: count.queue,
              other: count.other,
            })}
          </Text>
        )}
        {count?.earlier !== undefined && count.earlier.length > 0 && trimmed !== "" ? (
          <Alert color="yellow" data-testid="rule-earlier">
            <Stack gap={2}>
              <Text size="sm">{t("rules.drawer.earlier")}</Text>
              {count.earlier.map((e) => (
                <Text size="sm" key={e.ruleId} dir="auto">
                  {t("rules.drawer.earlierRow", {
                    list: t(`rules.tab.${e.list}`),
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
            {t("rules.drawer.confirmSystem")}
          </Alert>
        ) : null}
        {error === null ? null : (
          <Alert color="red" data-testid="rule-error">
            {error}
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onCancel}>
            {t("rules.cancel")}
          </Button>
          <Button
            onClick={() => void save()}
            disabled={categoryId === null || trimmed === "" || duplicate !== undefined}
            loading={busy}
            data-testid="rule-save"
          >
            {needsConfirm ? t("rules.drawer.saveConfirmed") : t("rules.drawer.save")}
          </Button>
        </Group>
        {editing === null ? null : (
          <>
            <Divider />
            <RuleHistory ruleId={editing.id} api={api} />
          </>
        )}
      </Stack>
    </Drawer>
  );
}
