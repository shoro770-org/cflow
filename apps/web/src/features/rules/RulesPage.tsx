import {
  ActionIcon,
  Alert,
  Anchor,
  Badge,
  Button,
  Group,
  Menu,
  Modal,
  NumberInput,
  Paper,
  Select,
  Skeleton,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
  Title,
  UnstyledButton,
} from "@mantine/core";
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { useTranslation } from "react-i18next";
import type { RuleListName, RuleOrderInfo, RuleView, Sort } from "@cflow/contracts";
import { normalizeDescription } from "@cflow/domain";
import { httpCategoriesApi, type CategoriesApi, type CategoryItem } from "../../categories/api.js";
import { useFlagShown } from "../../charity/tracking.js";
import { ConfirmDialog } from "../../confirm/ConfirmDialog.js";
import { cycleSort } from "../../table/state.js";
import { ReapplyDialog } from "./ReapplyDialog.js";
import { RuleDrawer, type CategoryOption, type DrawerMode } from "./RuleDrawer.js";
import { RuleTester } from "./RuleTester.js";
import { httpRulesApi, RulesApiError, type RulesApi } from "./api.js";
import { afterSystemRules } from "./place.js";

// The rules screen "Classification rules" (M3-08b, docs/ux/screens/rules.md, FR-RUL-01..04/09/10, FR-MGT-02):
// the two ordered lists in tabs, search by keyword or category, sortable columns (a sort or a filter is a view
// only: reordering is off until the real order is back), reorder by drag, Alt+arrow or "move to position", the
// tags system rule, whole word, shadowed by #N and matches nothing (UXD-06, informational only), the description
// tester, add, edit, duplicate and delete in a drawer or a confirmation, the history of a rule, and "apply the
// rules to transactions" (M3-06). Saving a rule or an order never changes a stored transaction; only the explicit
// re-apply does.
const LISTS: readonly RuleListName[] = ["expense", "income"];
const HANDLE_GLYPH = "\u283F";
const EXPLAINER_KEY = "cflow.rules.explainer";
type SortColumn = "position" | "keyword" | "category" | "flag" | "affects";
type StateFilter = "all" | "system" | "shadowed" | "nothing";

type Notice = "saved" | "ordered" | "deleted" | "applied";
type PendingMove = { rule: RuleView; position: number };

interface Props {
  api?: RulesApi;
  categoriesApi?: CategoriesApi;
}

function readExplainer(): boolean {
  try {
    return window.localStorage.getItem(EXPLAINER_KEY) !== "hidden";
  } catch {
    return true;
  }
}

export function RulesPage({ api = httpRulesApi, categoriesApi = httpCategoriesApi }: Props) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "en" ? "en" : "he";
  const flagShown = useFlagShown();
  const [rules, setRules] = useState<RuleView[] | null>(null);
  const [order, setOrder] = useState<ReadonlyMap<string, RuleOrderInfo> | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [list, setList] = useState<RuleListName>("expense");
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState<StateFilter>("all");
  const [sorts, setSorts] = useState<Sort[]>([]);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<DrawerMode | null>(null);
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);
  const [moveTarget, setMoveTarget] = useState<RuleView | null>(null);
  const [moveNumber, setMoveNumber] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<RuleView | null>(null);
  const [reapplyOpen, setReapplyOpen] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [explainer, setExplainer] = useState(readExplainer);
  const dragId = useRef<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const testerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    Promise.all([api.list(controller.signal), categoriesApi.list(controller.signal)]).then(
      ([loaded, cats]) => {
        setRules(loaded);
        setCategories(cats);
      },
      () => {
        if (!controller.signal.aborted) setFailed(true);
      },
    );
    // The order preview (shadowed, affects, matching) may arrive later; edits are not blocked by it.
    setOrder(null);
    api.order(controller.signal).then(
      (info) => setOrder(new Map(info.map((i) => [i.ruleId, i]))),
      () => undefined,
    );
    return () => controller.abort();
  }, [api, categoriesApi, reload]);

  const refresh = useCallback(() => setReload((n) => n + 1), []);
  const byCategory = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const categoryName = useCallback(
    (id: string) => {
      const c = byCategory.get(id);
      if (c === undefined) return "";
      const parent = c.parentId === null ? undefined : byCategory.get(c.parentId);
      return parent === undefined ? c.name : `${parent.name} › ${c.name}`;
    },
    [byCategory],
  );
  const activeCategories = useMemo(
    () => new Set(categories.filter((c) => c.status === "active").map((c) => c.id)),
    [categories],
  );
  const options = useMemo<CategoryOption[]>(
    () =>
      categories
        .filter(
          (c) =>
            c.parentId !== null &&
            c.status === "active" &&
            c.kind !== (list === "expense" ? "income" : "expense"),
        )
        .map((c) => ({ value: c.id, label: categoryName(c.id) }))
        .sort((a, b) => a.label.localeCompare(b.label, locale)),
    [categories, list, categoryName, locale],
  );

  const ofList = useMemo(
    () => (rules ?? []).filter((r) => r.list === list).sort((a, b) => a.position - b.position),
    [rules, list],
  );
  const countOf = (name: RuleListName) => (rules ?? []).filter((r) => r.list === name).length;
  const afterSystem = afterSystemRules(ofList);

  const needle = normalizeDescription(search);
  const shown = useMemo(() => {
    const filtered = ofList.filter((r) => {
      if (
        needle !== "" &&
        !normalizeDescription(r.keyword).includes(needle) &&
        !normalizeDescription(`${r.targetParentName} ${r.targetCategoryName}`).includes(needle)
      )
        return false;
      const info = order?.get(r.id);
      if (stateFilter === "system") return r.system;
      if (stateFilter === "shadowed") return info?.shadowedBy != null;
      if (stateFilter === "nothing") return info?.matching === 0;
      return true;
    });
    const sort = sorts[0];
    if (sort === undefined) return filtered;
    const key = (r: RuleView): string | number => {
      switch (sort.column as SortColumn) {
        case "keyword":
          return r.keyword.toLowerCase();
        case "category":
          return `${r.targetParentName} › ${r.targetCategoryName}`;
        case "flag":
          return r.maaserFlag ? 1 : 0;
        case "affects":
          return order?.get(r.id)?.affects ?? 0;
        default:
          return r.position;
      }
    };
    const sign = sort.direction === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const x = key(a);
      const y = key(b);
      const by =
        typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y), locale);
      return sign * (by === 0 ? a.position - b.position : by);
    });
  }, [ofList, needle, stateFilter, order, sorts, locale]);

  // A sort on anything but position, a search or a state filter is a view only: reordering waits for the order.
  const realOrder =
    needle === "" &&
    stateFilter === "all" &&
    (sorts.length === 0 || (sorts[0]?.column === "position" && sorts[0].direction === "asc"));
  const viewOnly = sorts.length > 0 && !realOrder;

  const backToOrder = () => {
    setSorts([]);
    setSearch("");
    setStateFilter("all");
  };

  const fail = (failure: unknown) => {
    const code = failure instanceof RulesApiError ? failure.code : "failed";
    setActionError(t(code === "invalid_position" ? "rules.error.position" : "rules.error.failed"));
  };

  const move = async (rule: RuleView, position: number, confirm: boolean) => {
    if (position < 1 || position > ofList.length || position === rule.position) return;
    setBusy(true);
    setActionError(null);
    try {
      await api.move(rule.id, position, confirm);
      setPendingMove(null);
      setNotice("ordered");
      setFocusedId(rule.id);
      refresh();
    } catch (failure) {
      if (failure instanceof RulesApiError && failure.code === "confirmation_required")
        setPendingMove({ rule, position });
      else fail(failure);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (rule: RuleView) => {
    setBusy(true);
    setActionError(null);
    try {
      await api.remove(rule.id, true);
      setPendingDelete(null);
      setNotice("deleted");
      setFocusedId(null);
      refresh();
    } catch (failure) {
      setPendingDelete(null);
      fail(failure);
    } finally {
      setBusy(false);
    }
  };

  const openNew = (from?: RuleView) => {
    setDrawer({ kind: "new", list, afterSystem, ...(from === undefined ? {} : { from }) });
  };

  // Keyboard map of docs/ux/screens/rules.md section 8 (not while typing or while a dialog is open).
  const keys = useRef<(event: KeyboardEvent) => void>(() => undefined);
  keys.current = (event: KeyboardEvent) => {
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (target?.closest("input, textarea, select, [role='dialog'], [role='menu']") != null) return;
    if (drawer !== null || pendingMove !== null || pendingDelete !== null || reapplyOpen) return;
    if (moveTarget !== null) return;
    const index = shown.findIndex((r) => r.id === focusedId);
    const focused = index < 0 ? undefined : shown[index];
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      if (event.altKey) {
        if (focused !== undefined && realOrder) void move(focused, focused.position + step, false);
        return;
      }
      const next = shown[Math.min(shown.length - 1, Math.max(0, index + step))];
      if (next !== undefined) setFocusedId(next.id);
    } else if (event.key === "Enter" && focused !== undefined) {
      if (target?.closest("button, a") != null) return;
      event.preventDefault();
      setDrawer({ kind: "edit", rule: focused });
    } else if (event.key === "Delete" && focused !== undefined) {
      event.preventDefault();
      setPendingDelete(focused);
    } else if (event.key === "n" || event.key === "N") {
      event.preventDefault();
      openNew();
    } else if (event.key === "/") {
      event.preventDefault();
      searchRef.current?.focus();
    } else if (event.key === "t" || event.key === "T") {
      event.preventDefault();
      testerRef.current?.focus();
    }
  };
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const hideExplainer = (hidden: boolean) => {
    setExplainer(!hidden);
    try {
      window.localStorage.setItem(EXPLAINER_KEY, hidden ? "hidden" : "shown");
    } catch {
      // The choice still holds for this visit.
    }
  };

  const onDrop = (event: DragEvent, target: RuleView) => {
    event.preventDefault();
    const dragged = ofList.find((r) => r.id === dragId.current);
    dragId.current = null;
    if (dragged !== undefined && realOrder) void move(dragged, target.position, false);
  };

  const header = (column: SortColumn, label: string) => {
    const sort = sorts.find((s) => s.column === column);
    const arrow = sort === undefined ? "" : sort.direction === "asc" ? " \u2191" : " \u2193";
    return (
      <Table.Th>
        <UnstyledButton
          onClick={(event) => setSorts(cycleSort(sorts, column, event.shiftKey))}
          data-testid={`rules-sort-${column}`}
        >
          {`${label}${arrow}`}
        </UnstyledButton>
      </Table.Th>
    );
  };

  const shadowLink = (info: RuleOrderInfo | undefined) => {
    const by = info?.shadowedBy;
    if (by == null) return null;
    return (
      <Badge
        color="yellow"
        variant="light"
        style={{ cursor: "pointer" }}
        onClick={() => setFocusedId(by.ruleId)}
        data-testid="rule-tag-shadowed"
      >
        {t("rules.tag.shadowed", { position: by.position })}
      </Badge>
    );
  };

  const empty = rules !== null && rules.length === 0;

  return (
    <Stack gap="md" data-testid="rules">
      <Group justify="space-between" align="flex-end">
        <Title order={2} data-testid="rules-title">
          {t("rules.title")}
        </Title>
        <Group gap="sm" align="flex-end">
          <TextInput
            ref={searchRef}
            placeholder={t("rules.search")}
            aria-label={t("rules.search")}
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
            dir="auto"
            data-testid="rules-search"
          />
          <Select
            aria-label={t("rules.stateFilter.label")}
            data={(["all", "system", "shadowed", "nothing"] as const).map((v) => ({
              value: v,
              label: t(`rules.stateFilter.${v}`),
            }))}
            value={stateFilter}
            onChange={(v) => setStateFilter((v as StateFilter | null) ?? "all")}
            allowDeselect={false}
            w={180}
            data-testid="rules-state-filter"
          />
          <Button onClick={() => openNew()} data-testid="rules-new">
            {t("rules.new")}
          </Button>
        </Group>
      </Group>

      {failed ? (
        <Alert color="red" data-testid="rules-error">
          <Group gap="sm">
            <Text size="sm">{t("rules.loadFailed")}</Text>
            <Button size="xs" variant="light" onClick={refresh}>
              {t("rules.retry")}
            </Button>
          </Group>
        </Alert>
      ) : null}

      <Tabs value={list} onChange={(v) => v !== null && setList(v as RuleListName)}>
        <Tabs.List>
          {LISTS.map((name) => (
            <Tabs.Tab key={name} value={name} data-testid={`rules-tab-${name}`}>
              {t("rules.tab.withCount", { list: t(`rules.tab.${name}`), count: countOf(name) })}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs>

      {explainer ? (
        <Alert withCloseButton onClose={() => hideExplainer(true)} data-testid="rules-explainer">
          {t("rules.explainer")}
        </Alert>
      ) : (
        <Anchor component="button" size="sm" onClick={() => hideExplainer(false)}>
          {t("rules.explainerShow")}
        </Anchor>
      )}

      <RuleTester ref={testerRef} rules={ofList} activeCategories={activeCategories} />

      {notice === null ? null : (
        <Alert
          color="green"
          withCloseButton
          onClose={() => setNotice(null)}
          data-testid="rules-notice"
        >
          <Group gap="sm">
            <Text size="sm" data-testid="rules-notice-text">
              {t(`rules.notice.${notice}`)}
            </Text>
            {notice === "saved" ? (
              <>
                <Button
                  size="xs"
                  variant="light"
                  onClick={() => {
                    setNotice(null);
                    setReapplyOpen(true);
                  }}
                  data-testid="rules-notice-apply"
                >
                  {t("rules.notice.apply")}
                </Button>
                <Button size="xs" variant="subtle" onClick={() => setNotice(null)}>
                  {t("rules.notice.notNow")}
                </Button>
              </>
            ) : null}
          </Group>
        </Alert>
      )}
      {actionError === null ? null : (
        <Alert
          color="red"
          withCloseButton
          onClose={() => setActionError(null)}
          data-testid="rules-action-error"
        >
          {actionError}
        </Alert>
      )}

      {viewOnly || !realOrder ? (
        <Group gap="sm" data-testid="rules-view-only">
          <Text size="sm">{t(viewOnly ? "rules.viewOnly.sorted" : "rules.viewOnly.filtered")}</Text>
          <Anchor component="button" size="sm" onClick={backToOrder} data-testid="rules-back">
            {t("rules.viewOnly.back")}
          </Anchor>
        </Group>
      ) : null}

      <Text size="sm" c="dimmed" data-testid="rules-hint">
        {t("rules.hint")}
      </Text>

      {rules === null && !failed ? (
        <Stack gap={4} data-testid="rules-loading">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} height={28} />
          ))}
        </Stack>
      ) : empty ? (
        <Paper withBorder p="lg" data-testid="rules-empty">
          <Stack gap="sm" align="flex-start">
            <Text>{t("rules.empty")}</Text>
            <Button onClick={() => openNew()}>{t("rules.new")}</Button>
          </Stack>
        </Paper>
      ) : rules !== null && shown.length === 0 ? (
        <Group gap="sm" data-testid="rules-no-results">
          <Text>{t("rules.noResults")}</Text>
          <Anchor component="button" onClick={backToOrder}>
            {t("rules.clearSearch")}
          </Anchor>
        </Group>
      ) : rules === null ? null : (
        <Table highlightOnHover data-testid="rules-table">
          <Table.Thead>
            <Table.Tr>
              <Table.Th aria-label={t("rules.col.handle")} />
              {header("position", t("rules.col.position"))}
              {header("keyword", t("rules.col.keyword"))}
              {header("category", t("rules.col.category"))}
              {flagShown ? header("flag", t("rules.col.flag")) : null}
              {header("affects", t("rules.col.affects"))}
              <Table.Th>{t("rules.col.state")}</Table.Th>
              <Table.Th aria-label={t("rules.col.actions")} />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {shown.map((rule) => {
              const info = order?.get(rule.id);
              const focused = rule.id === focusedId;
              return (
                <Table.Tr
                  key={rule.id}
                  data-testid="rule-row"
                  data-rule-keyword={rule.keyword}
                  aria-selected={focused}
                  {...(focused ? { bg: "var(--mantine-color-blue-light)" } : {})}
                  onClick={() => setFocusedId(rule.id)}
                  onDoubleClick={() => setDrawer({ kind: "edit", rule })}
                  onDragOver={(event) => {
                    if (realOrder) event.preventDefault();
                  }}
                  onDrop={(event) => onDrop(event, rule)}
                >
                  <Table.Td>
                    <Text
                      component="span"
                      draggable={realOrder}
                      aria-disabled={!realOrder}
                      aria-label={t("rules.col.handle")}
                      c={realOrder ? "inherit" : "dimmed"}
                      style={{ cursor: realOrder ? "grab" : "not-allowed" }}
                      onDragStart={(event: DragEvent) => {
                        dragId.current = rule.id;
                        event.dataTransfer.effectAllowed = "move";
                      }}
                      data-testid="rule-handle"
                    >
                      {HANDLE_GLYPH}
                    </Text>
                  </Table.Td>
                  <Table.Td data-testid="rule-position">{rule.position}</Table.Td>
                  <Table.Td>
                    <Badge variant="outline" tt="none" dir="auto" data-testid="rule-keyword-cell">
                      {rule.keyword}
                    </Badge>
                  </Table.Td>
                  <Table.Td data-testid="rule-category-cell">
                    {`${rule.targetParentName} › ${rule.targetCategoryName}`}
                  </Table.Td>
                  {flagShown ? (
                    <Table.Td>
                      {rule.maaserFlag ? t("rules.flag.on") : t("rules.flag.off")}
                    </Table.Td>
                  ) : null}
                  <Table.Td data-testid="rule-affects">
                    {info === undefined ? t("rules.pending") : info.affects}
                  </Table.Td>
                  <Table.Td>
                    <Group gap={4}>
                      {rule.system ? (
                        <Badge color="grape" variant="light" data-testid="rule-tag-system">
                          {t("rules.tag.system")}
                        </Badge>
                      ) : null}
                      {rule.wholeWord ? (
                        <Badge variant="light">{t("rules.tag.wholeWord")}</Badge>
                      ) : null}
                      {shadowLink(info)}
                      {info?.matching === 0 ? (
                        <Badge color="gray" variant="light" data-testid="rule-tag-nothing">
                          {t("rules.tag.nothing")}
                        </Badge>
                      ) : null}
                    </Group>
                  </Table.Td>
                  <Table.Td>
                    <Menu position="bottom-end" withinPortal>
                      <Menu.Target>
                        <ActionIcon
                          variant="subtle"
                          aria-label={t("rules.menu.open")}
                          data-testid="rule-menu"
                        >
                          {"\u22EE"}
                        </ActionIcon>
                      </Menu.Target>
                      <Menu.Dropdown>
                        <Menu.Item
                          onClick={() => setDrawer({ kind: "edit", rule })}
                          data-testid="rule-menu-edit"
                        >
                          {t("rules.menu.edit")}
                        </Menu.Item>
                        <Menu.Item onClick={() => openNew(rule)} data-testid="rule-menu-duplicate">
                          {t("rules.menu.duplicate")}
                        </Menu.Item>
                        <Menu.Item
                          disabled={!realOrder || rule.position === 1}
                          onClick={() => void move(rule, rule.position - 1, false)}
                          data-testid="rule-menu-up"
                        >
                          {t("rules.menu.up")}
                        </Menu.Item>
                        <Menu.Item
                          disabled={!realOrder || rule.position === ofList.length}
                          onClick={() => void move(rule, rule.position + 1, false)}
                          data-testid="rule-menu-down"
                        >
                          {t("rules.menu.down")}
                        </Menu.Item>
                        <Menu.Item
                          disabled={!realOrder}
                          onClick={() => {
                            setMoveNumber(rule.position);
                            setMoveTarget(rule);
                          }}
                          data-testid="rule-menu-move"
                        >
                          {t("rules.menu.move")}
                        </Menu.Item>
                        <Menu.Divider />
                        <Menu.Item
                          color="red"
                          onClick={() => setPendingDelete(rule)}
                          data-testid="rule-menu-delete"
                        >
                          {t("rules.menu.delete")}
                        </Menu.Item>
                      </Menu.Dropdown>
                    </Menu>
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      )}

      <Group justify="space-between" data-testid="rules-footer">
        <Text size="sm" c="dimmed">
          {t("rules.footer")}
        </Text>
        <Button variant="light" onClick={() => setReapplyOpen(true)} data-testid="rules-reapply">
          {t("rules.reapplyOpen")}
        </Button>
      </Group>

      {drawer === null ? null : (
        <RuleDrawer
          key={drawer.kind === "edit" ? drawer.rule.id : "new"}
          mode={drawer}
          sameList={(rules ?? []).filter(
            (r) => r.list === (drawer.kind === "edit" ? drawer.rule.list : drawer.list),
          )}
          options={options}
          api={api}
          onCancel={() => setDrawer(null)}
          onSaved={(rule) => {
            setDrawer(null);
            setFocusedId(rule.id);
            setNotice("saved");
            refresh();
          }}
          onOpenRule={(id) => {
            const other = (rules ?? []).find((r) => r.id === id);
            if (other !== undefined) setDrawer({ kind: "edit", rule: other });
          }}
        />
      )}

      {moveTarget === null ? null : (
        <Modal
          opened
          onClose={() => setMoveTarget(null)}
          title={t("rules.moveDialog.title", { keyword: moveTarget.keyword })}
          data-testid="rule-move-dialog"
        >
          <Stack gap="sm">
            <NumberInput
              label={t("rules.moveDialog.position", { last: ofList.length })}
              min={1}
              max={ofList.length}
              allowDecimal={false}
              value={moveNumber ?? ""}
              onChange={(v) => setMoveNumber(typeof v === "number" ? v : null)}
              data-autofocus
              data-testid="rule-move-position"
            />
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setMoveTarget(null)}>
                {t("rules.cancel")}
              </Button>
              <Button
                disabled={
                  moveNumber === null ||
                  moveNumber < 1 ||
                  moveNumber > ofList.length ||
                  moveNumber === moveTarget.position
                }
                loading={busy}
                onClick={() => {
                  const rule = moveTarget;
                  setMoveTarget(null);
                  if (moveNumber !== null) void move(rule, moveNumber, false);
                }}
                data-testid="rule-move-apply"
              >
                {t("rules.moveDialog.apply")}
              </Button>
            </Group>
          </Stack>
        </Modal>
      )}

      {pendingMove === null ? null : (
        <ConfirmDialog
          title={t("rules.systemMove.title")}
          effect={t("rules.systemMove.effect", {
            keyword: pendingMove.rule.keyword,
            from: pendingMove.rule.position,
            to: pendingMove.position,
          })}
          confirmLabel={t("rules.systemMove.confirm")}
          busy={busy}
          onConfirm={() => void move(pendingMove.rule, pendingMove.position, true)}
          onCancel={() => setPendingMove(null)}
        />
      )}

      {pendingDelete === null ? null : (
        <ConfirmDialog
          title={t("rules.delete.title")}
          effect={`${t("rules.delete.effect", {
            position: pendingDelete.position,
            keyword: pendingDelete.keyword,
            count: order?.get(pendingDelete.id)?.affects ?? 0,
          })}${pendingDelete.system ? ` ${t("rules.delete.system")}` : ""}`}
          confirmLabel={t("rules.delete.confirm")}
          busy={busy}
          onConfirm={() => void remove(pendingDelete)}
          onCancel={() => setPendingDelete(null)}
        />
      )}

      {reapplyOpen ? (
        <ReapplyDialog
          api={api}
          categoryName={categoryName}
          onClose={() => setReapplyOpen(false)}
          onApplied={refresh}
        />
      ) : null}
    </Stack>
  );
}
