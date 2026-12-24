import {
  Alert,
  Anchor,
  Button,
  CloseButton,
  Group,
  Paper,
  Stack,
  Switch,
  Text,
  Title,
} from "@mantine/core";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { LEDGER_VIEW, type Filter, type Sort, type ViewRow } from "@cflow/contracts";
import { httpCategoriesApi, type CategoriesApi, type CategoryItem } from "../../categories/api.js";
import { useFlagShown, useIncomeCounts } from "../../charity/tracking.js";
import { BasisNote } from "../../dashboard/PeriodSelector.js";
import { formatIsoDate } from "../../format/index.js";
import { DataTable } from "../../table/DataTable.js";
import { httpApi, type QueryApi } from "../../table/api.js";
import { TransactionDrawer } from "../../transactions/TransactionDrawer.js";
import {
  httpTransactionApi,
  TransactionApiError,
  type TransactionApi,
} from "../../transactions/api.js";
import { httpApprovalApi, type ApprovalApi } from "../approval/api.js";
import { BulkDialog } from "./BulkDialog.js";
import { ClassifyStrip, type CategoryOption, type Draft } from "./ClassifyStrip.js";
import { RuleDialog } from "./RuleDialog.js";
import { announceQueueChange, httpQueueApi, QueueApiError, type QueueApi } from "./api.js";
import { unclassifiedRoot } from "./useQueueCount.js";

// The work queue "To classify" (route /queue, docs/ux/screens/work-queue.md, M3-05, FR-RUL-06/07, D-039): the
// ledger filtered to the reserved Unclassified category, newest first, every period unless the link carried one.
// The focused row opens the classify strip; assigning needs no reason, makes the row manual (server side) and,
// with "approve while classifying" on (D-109), approves it too; the result line offers the undo. Selected rows take
// one category in bulk; a row can seed a new rule. The keyboard drives all of it (section 8).
const NEWEST_FIRST: readonly Sort[] = [{ column: "date", direction: "desc" }];
const APPROVE_KEY = "cflow.queue.approveWhileClassifying";
const EMPTY_DRAFT: Draft = { categoryId: null, flag: false, flagFromHistory: false };

const ERROR_KEYS: Record<string, string> = {
  category_cancelled: "tx.edit.categoryCancelled",
  kind_mismatch: "tx.edit.kindMismatch",
  confirmation_required: "queue.error.failed",
};

interface Last {
  id: string;
  previousCategoryId: string;
  previousFlag: boolean;
  approved: boolean;
}

interface Notice {
  text: string;
  tone: "ok" | "error";
  undo: Last | null;
}

const isCredit = (row: ViewRow): boolean => row["type_label"] !== "expense";

function readApprove(): boolean {
  try {
    return window.localStorage.getItem(APPROVE_KEY) !== "off";
  } catch {
    return true;
  }
}

/** The period the link carried (the Overview indicator), or null for every period. */
function linkedPeriod(params: URLSearchParams): { from: string; to: string } | null {
  const from = params.get("from");
  const to = params.get("to");
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  return from !== null && to !== null && iso.test(from) && iso.test(to) ? { from, to } : null;
}

export function QueuePage({
  api = httpApi,
  categoriesApi = httpCategoriesApi,
  transactionApi = httpTransactionApi,
  approvalApi = httpApprovalApi,
  queueApi = httpQueueApi,
}: {
  api?: QueryApi;
  categoriesApi?: CategoriesApi;
  transactionApi?: TransactionApi;
  approvalApi?: ApprovalApi;
  queueApi?: QueueApi;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "en" ? "en" : "he-IL";
  const [params, setParams] = useSearchParams();
  const period = useMemo(() => linkedPeriod(params), [params]);
  const [categories, setCategories] = useState<CategoryItem[] | null>(null);
  const [rows, setRows] = useState<ViewRow[]>([]);
  const [count, setCount] = useState<number | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const focusIndex = useRef(0);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const flagTouched = useRef(false);
  const [approveOn, setApproveOn] = useState(readApprove);
  const [busy, setBusy] = useState(false);
  const [stripError, setStripError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [classified, setClassified] = useState(0);
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(() => new Set());
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [ruleOpen, setRuleOpen] = useState(false);
  const [drawerRow, setDrawerRow] = useState<ViewRow | null>(null);
  const [refresh, setRefresh] = useState(0);
  const pickerRef = useRef<HTMLInputElement>(null);
  const assignRef = useRef<HTMLButtonElement>(null);
  const pickNext = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    categoriesApi.list(controller.signal).then(setCategories, () => setCategories([]));
    return () => controller.abort();
  }, [categoriesApi]);

  const byId = useMemo(() => new Map((categories ?? []).map((c) => [c.id, c])), [categories]);
  const root = useMemo(() => unclassifiedRoot(categories ?? []), [categories]);
  const fixed = useMemo<Filter[]>(
    () =>
      root === undefined
        ? []
        : [
            { column: "parent_category", op: "in", values: [root.id] },
            ...(period === null
              ? []
              : [{ column: "date", op: "range" as const, min: period.from, max: period.to }]),
          ],
    [root, period],
  );
  const focused = rows.find((r) => String(r["id"]) === focusedId) ?? null;

  // Leaves only, active, never Unclassified; a debit cannot take an income category (the server refuses it too).
  const optionsFor = useCallback(
    (credit: boolean): CategoryOption[] =>
      (categories ?? [])
        .filter(
          (c) =>
            c.parentId !== null &&
            c.status === "active" &&
            c.kind !== "unclassified" &&
            (credit || c.kind !== "income"),
        )
        .map((c) => ({
          value: c.id,
          label: `${byId.get(c.parentId ?? "")?.name ?? ""} › ${c.name}`,
        }))
        .sort((a, b) => a.label.localeCompare(b.label, locale)),
    [categories, byId, locale],
  );

  const reload = useCallback(() => {
    setRefresh((n) => n + 1);
    announceQueueChange();
  }, []);

  const focusRow = useCallback((row: ViewRow | undefined, index: number) => {
    setFocusedId(row === undefined ? null : String(row["id"]));
    focusIndex.current = index;
    setDraft(EMPTY_DRAFT);
    flagTouched.current = false;
    setStripError(null);
  }, []);

  // After a reload the focus stays on its row, or moves to the row now at the same place (the next one).
  const focusedRef = useRef<string | null>(null);
  focusedRef.current = focusedId;
  const onRowsLoaded = useCallback(
    (loaded: ViewRow[], total: number) => {
      setRows(loaded);
      setCount(total);
      const current = focusedRef.current;
      if (current !== null && loaded.some((r) => String(r["id"]) === current)) return;
      const index = Math.max(Math.min(focusIndex.current, loaded.length - 1), 0);
      focusRow(loaded[index], index);
    },
    [focusRow],
  );

  // "Focus moves to the next row's category cell" after an assignment (section 8).
  useEffect(() => {
    if (!pickNext.current || focusedId === null) return;
    pickNext.current = false;
    pickerRef.current?.focus();
  }, [focusedId]);

  const flagShown = useFlagShown();
  const incomeCounts = useIncomeCounts();
  const flagOf = (id: string) => incomeCounts && byId.get(id)?.kind === "income";

  // D-109: the flag starts as the one last used with the chosen category (rule or manual), shown while charity
  // tracking is on. Without an earlier row, income starts flagged where all income counts (FR-SET-07#4).
  const chooseCategory = (id: string | null) => {
    setDraft({ categoryId: id, flag: id !== null && flagOf(id), flagFromHistory: false });
    flagTouched.current = false;
    if (id === null) return;
    setTimeout(() => assignRef.current?.focus(), 0);
    if (!flagShown) return;
    void api
      .rows("ledger", {
        filters: [
          { column: "category", op: "in", values: [id] },
          { column: "classification_source", op: "in", values: ["manual", "rule", "migrated"] },
        ],
        sort: [...NEWEST_FIRST],
        limit: 1,
      })
      .then(
        (result) => {
          const last = result.rows[0];
          if (last === undefined || flagTouched.current) return;
          setDraft((d) =>
            d.categoryId === id ? { ...d, flag: last["flag"] === true, flagFromHistory: true } : d,
          );
        },
        () => undefined,
      );
  };
  const setFlag = (flag: boolean) => {
    flagTouched.current = true;
    setDraft((d) => ({ ...d, flag, flagFromHistory: false }));
  };

  const failureText = (error: unknown): string => {
    const code =
      error instanceof TransactionApiError || error instanceof QueueApiError ? error.code : "";
    return t(ERROR_KEYS[code] ?? "queue.error.failed");
  };

  const assign = async (row: ViewRow, categoryId: string, flag: boolean, ruleKeyword?: string) => {
    const id = String(row["id"]);
    const name = byId.get(categoryId)?.name ?? "";
    setBusy(true);
    setStripError(null);
    try {
      await transactionApi.classify(id, {
        categoryId,
        ...(flagShown ? { maaserFlag: flag } : {}),
      });
    } catch (error) {
      setStripError(failureText(error));
      setBusy(false);
      return;
    }
    let approved = false;
    let approveFailed = false;
    if (approveOn) {
      try {
        await approvalApi.apply("approve", { kind: "single", id });
        approved = true;
      } catch {
        approveFailed = true;
      }
    }
    const done = approved
      ? t("queue.done.approved", { category: name })
      : t("queue.done.classified", { category: name });
    const parts = [
      ...(ruleKeyword === undefined ? [] : [t("queue.rule.done", { keyword: ruleKeyword })]),
      done,
      ...(approveFailed ? [t("queue.done.approveFailed")] : []),
    ];
    setNotice({
      text: parts.join(" "),
      tone: "ok",
      undo: {
        id,
        previousCategoryId: String(row["category"] ?? root?.id ?? ""),
        previousFlag: row["flag"] === true,
        approved,
      },
    });
    setClassified((n) => n + 1);
    setBusy(false);
    pickNext.current = true;
    reload();
  };

  const undo = async (last: Last) => {
    try {
      if (last.approved) await approvalApi.apply("unapprove", { kind: "single", id: last.id });
      await transactionApi.classify(last.id, {
        categoryId: last.previousCategoryId,
        maaserFlag: last.previousFlag,
      });
      setNotice({ text: t("queue.undone"), tone: "ok", undo: null });
      setClassified((n) => Math.max(0, n - 1));
    } catch {
      setNotice({ text: t("queue.undoFailed"), tone: "error", undo: null });
    }
    reload();
  };

  const assignFocused = () => {
    if (focused === null || draft.categoryId === null || busy) return;
    void assign(focused, draft.categoryId, draft.flag);
  };

  const move = useCallback(
    (step: number) => {
      if (rows.length === 0) return;
      const index = Math.min(Math.max(focusIndex.current + step, 0), rows.length - 1);
      focusRow(rows[index], index);
    },
    [rows, focusRow],
  );

  // S: the row stays unclassified (no state in the data); the focus goes on and the counter says so.
  const skip = useCallback(() => {
    if (focusedId === null) return;
    setSkipped((s) => new Set(s).add(focusedId));
    const index = rows.findIndex((r) => String(r["id"]) === focusedId);
    const next = rows.findIndex((r, i) => i > index && !skipped.has(String(r["id"])));
    if (next >= 0) focusRow(rows[next], next);
  }, [focusedId, rows, skipped, focusRow]);

  const runBulk = async (categoryId: string, flag: boolean | undefined) => {
    const ids = [...selected];
    setBusy(true);
    setBulkError(null);
    try {
      const result = await queueApi.classifyBulk({
        ids,
        categoryId,
        ...(flag === undefined ? {} : { maaserFlag: flag }),
        ...(ids.length > 1 ? { confirm: true } : {}),
      });
      let approveFailed = false;
      if (approveOn && result.changedIds.length > 0) {
        try {
          await approvalApi.apply(
            "approve",
            { kind: "selection", ids: result.changedIds },
            { confirm: true, expectedCount: result.changedIds.length },
          );
        } catch {
          approveFailed = true;
        }
      }
      const parts = [
        approveOn && !approveFailed
          ? t("queue.bulk.doneApproved", { count: result.changed })
          : t("queue.bulk.done", { count: result.changed }),
        ...(result.skippedApproved > 0
          ? [t("queue.bulk.skippedApproved", { count: result.skippedApproved })]
          : []),
        ...(approveFailed ? [t("queue.done.approveFailed")] : []),
      ];
      setNotice({ text: parts.join(" "), tone: "ok", undo: null });
      setClassified((n) => n + result.changed);
      setSelected(new Set());
      setBulkOpen(false);
      reload();
    } catch (error) {
      setBulkError(failureText(error));
    } finally {
      setBusy(false);
    }
  };

  // The keyboard map of section 8; keys typed into a field or a dialog stay there.
  const keys = useRef<(event: KeyboardEvent) => void>(() => undefined);
  keys.current = (event: KeyboardEvent) => {
    if (bulkOpen || ruleOpen || drawerRow !== null) return;
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (target?.closest("input, textarea, select, [contenteditable='true'], [role='dialog']"))
      return;
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
    const key = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && key === "z") {
      if (notice?.undo) {
        event.preventDefault();
        void undo(notice.undo);
      }
      return;
    }
    if (!plain) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      move(event.key === "ArrowDown" ? 1 : -1);
    } else if (key === "c") {
      event.preventDefault();
      pickerRef.current?.focus();
    } else if (key === "f" && flagShown && focused !== null) {
      event.preventDefault();
      setFlag(!draft.flag);
    } else if (key === "s") {
      event.preventDefault();
      skip();
    } else if (key === "r" && focused !== null) {
      event.preventDefault();
      setRuleOpen(true);
    } else if (event.key === " " && focused !== null && target?.closest("button") == null) {
      event.preventDefault();
      const id = String(focused["id"]);
      setSelected((s) => {
        const next = new Set(s);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    } else if (event.key === "Enter" && focused !== null && target?.closest("button, a") == null) {
      event.preventDefault();
      setDrawerRow(focused);
    }
  };
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const toggleApprove = (on: boolean) => {
    setApproveOn(on);
    try {
      window.localStorage.setItem(APPROVE_KEY, on ? "on" : "off");
    } catch {
      // The choice still holds for this visit.
    }
  };

  const empty = count === 0 && period === null;
  const options = optionsFor(focused === null ? false : isCredit(focused));

  return (
    <Stack gap="md" data-testid="queue">
      <Group justify="space-between" align="flex-start">
        <Stack gap={4}>
          <Title order={2} data-testid="queue-title">
            {t("queue.title")}
          </Title>
          {count === null ? null : (
            <Text data-testid="queue-count">{t("queue.count", { count })}</Text>
          )}
        </Stack>
        <Switch
          label={t("queue.approveWhileClassifying")}
          checked={approveOn}
          onChange={(event) => toggleApprove(event.currentTarget.checked)}
          data-testid="queue-approve-toggle"
        />
      </Group>
      {period === null ? null : (
        <Group gap="sm">
          <Text size="sm" data-testid="queue-period">
            {t("queue.period", {
              from: formatIsoDate(period.from, locale),
              to: formatIsoDate(period.to, locale),
            })}
          </Text>
          <BasisNote />
          <Button
            size="xs"
            variant="subtle"
            onClick={() => setParams(new URLSearchParams(), { replace: true })}
            data-testid="queue-all-periods"
          >
            {t("queue.allPeriods")}
          </Button>
        </Group>
      )}
      <Text size="sm" c="dimmed" data-testid="queue-hint">
        {t(flagShown ? "queue.hint" : "queue.hintNoFlag")}
      </Text>
      <Text size="sm" data-testid="queue-progress">
        {t("queue.progress", { remaining: count ?? 0, done: classified, skipped: skipped.size })}
      </Text>
      {notice === null ? null : (
        <Alert
          color={notice.tone === "ok" ? "green" : "red"}
          role="status"
          data-testid="queue-notice"
        >
          <Group justify="space-between" wrap="nowrap">
            <Text size="sm" data-testid="queue-notice-text">
              {notice.text}
            </Text>
            <Group gap="xs" wrap="nowrap">
              {notice.undo === null ? null : (
                <Button
                  size="xs"
                  variant="default"
                  onClick={() => notice.undo && void undo(notice.undo)}
                  data-testid="queue-undo"
                >
                  {t("queue.undo")}
                </Button>
              )}
              <CloseButton aria-label={t("queue.dismiss")} onClick={() => setNotice(null)} />
            </Group>
          </Group>
        </Alert>
      )}
      {empty ? (
        <Paper withBorder p="lg" data-testid="queue-empty">
          <Stack gap="xs" align="center">
            <Text fw={700}>{t("queue.empty.title")}</Text>
            <Text>{t("queue.empty.body")}</Text>
            {classified > 0 ? (
              <Text size="sm">{t("queue.empty.session", { count: classified })}</Text>
            ) : null}
            <Anchor component={Link} to="/">
              {t("queue.empty.back")}
            </Anchor>
          </Stack>
        </Paper>
      ) : null}
      {selected.size > 0 ? (
        <Paper withBorder p="xs" data-testid="queue-bulk-bar">
          <Group justify="space-between">
            <Text size="sm" fw={600}>
              {t("queue.bulk.selected", { count: selected.size })}
            </Text>
            <Group gap="xs">
              <Button
                size="xs"
                onClick={() => {
                  setBulkError(null);
                  setBulkOpen(true);
                }}
                data-testid="queue-bulk-open"
              >
                {t("queue.bulk.open", { count: selected.size })}
              </Button>
              <Button size="xs" variant="subtle" onClick={() => setSelected(new Set())}>
                {t("queue.bulk.clear")}
              </Button>
            </Group>
          </Group>
        </Paper>
      ) : null}
      {root === undefined ? null : (
        <DataTable
          view={LEDGER_VIEW}
          api={api}
          fixedFilters={fixed}
          defaultSort={NEWEST_FIRST}
          refreshKey={refresh}
          selectedIds={selected}
          onSelectionChange={setSelected}
          focusedId={focusedId}
          onRowsLoaded={onRowsLoaded}
          onRowClick={(row) =>
            focusRow(
              row,
              rows.findIndex((r) => r["id"] === row["id"]),
            )
          }
          renderRowDetail={(row) => (
            <ClassifyStrip
              draft={draft}
              options={options}
              chosen={draft.categoryId === null ? undefined : byId.get(draft.categoryId)}
              credit={isCredit(row)}
              busy={busy}
              error={stripError}
              pickerRef={pickerRef}
              assignRef={assignRef}
              onCategory={chooseCategory}
              onFlag={setFlag}
              onAssign={assignFocused}
              onRule={() => setRuleOpen(true)}
              onDetails={() => setDrawerRow(row)}
            />
          )}
        />
      )}
      {bulkOpen ? (
        <BulkDialog
          count={selected.size}
          options={optionsFor(
            [...selected].every((id) => {
              const row = rows.find((r) => String(r["id"]) === id);
              return row !== undefined && isCredit(row);
            }),
          )}
          busy={busy}
          error={bulkError}
          flagOf={flagOf}
          onCancel={() => setBulkOpen(false)}
          onConfirm={(categoryId, flag) => void runBulk(categoryId, flag)}
        />
      ) : null}
      {ruleOpen && focused !== null ? (
        <RuleDialog
          rowId={String(focused["id"])}
          description={String(focused["description"] ?? "")}
          initialCategoryId={draft.categoryId}
          initialFlag={draft.categoryId === null && !flagTouched.current ? undefined : draft.flag}
          flagOf={flagOf}
          options={options}
          categories={byId}
          api={queueApi}
          onCancel={() => setRuleOpen(false)}
          onCreated={(rule) => {
            setRuleOpen(false);
            void assign(focused, rule.targetCategoryId, rule.maaserFlag, rule.keyword);
          }}
        />
      ) : null}
      <TransactionDrawer
        row={drawerRow}
        onClose={() => setDrawerRow(null)}
        onSaved={reload}
        api={transactionApi}
        categoriesApi={categoriesApi}
        approvalApi={approvalApi}
      />
    </Stack>
  );
}
