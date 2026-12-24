import {
  Alert,
  Button,
  Drawer,
  Group,
  Loader,
  Select,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
} from "@mantine/core";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { RestorableField, ViewRow } from "@cflow/contracts";
import { flagAfterCategoryChange } from "@cflow/domain";
import { httpCategoriesApi, type CategoriesApi, type CategoryItem } from "../categories/api.js";
import { useFlagShown, useIncomeCounts } from "../charity/tracking.js";
import { TransactionHistory } from "../history/TransactionHistory.js";
import {
  httpTransactionApi,
  TransactionApiError,
  type HistoryEntry,
  type TransactionApi,
} from "./api.js";
import { httpApprovalApi, type ApprovalApi } from "../features/approval/api.js";

// Details drawer of one transaction (docs/ux/screens/transactions.md section 5, M3-04): category, ma'aser
// flag, optional reason and notes, the source of the classification and the history of the row. A change
// of category or flag makes the row manual; the server owns every rule and the audit entry. The history and
// the restore of a previous value (M3-09) live in ../history. Approve and unapprove of this one row apply at once
// (level 1, FR-APR-05, docs/ux/screens/approval.md section 2); the same button then offers the opposite, which is
// the undo. An unclassified row cannot be approved: the button is disabled with the reason shown.
interface Props {
  row: ViewRow | null;
  onClose: () => void;
  onSaved: () => void;
  api?: TransactionApi;
  categoriesApi?: CategoriesApi;
  approvalApi?: ApprovalApi;
}

const ERROR_KEYS: Record<string, string> = {
  unclassify_approved: "tx.edit.unclassifyApproved",
  category_cancelled: "tx.edit.categoryCancelled",
  kind_mismatch: "tx.edit.kindMismatch",
};

export function TransactionDrawer({
  row,
  onClose,
  onSaved,
  api = httpTransactionApi,
  categoriesApi = httpCategoriesApi,
  approvalApi = httpApprovalApi,
}: Props) {
  const { t } = useTranslation();
  const id = row === null ? null : String(row["id"]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [category, setCategory] = useState<string | null>(null);
  const [flag, setFlag] = useState(false);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  /** The history that was read last, and of which row: another row shows none of it. */
  const [history, setHistory] = useState<{
    of: string;
    entries: HistoryEntry[];
    failed: boolean;
  } | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [version, setVersion] = useState(0);
  const [approved, setApproved] = useState(false);

  useEffect(() => {
    void categoriesApi.list().then(setCategories, () => setCategories([]));
  }, [categoriesApi]);
  useEffect(() => {
    if (row === null) return;
    setCategory(String(row["category"] ?? ""));
    setFlag(row["flag"] === true);
    setNotes(typeof row["notes"] === "string" ? row["notes"] : "");
    setReason("");
    setMessage(null);
    setApproved(row["approved"] === true);
  }, [row]);
  useEffect(() => {
    if (id === null) return;
    const controller = new AbortController();
    api.history(id, controller.signal).then(
      (entries) => {
        if (!controller.signal.aborted) setHistory({ of: id, entries, failed: false });
      },
      () => {
        // A request cancelled by closing the row or by a newer request is not a failure.
        if (controller.signal.aborted) return;
        setHistory({ of: id, entries: [], failed: true });
      },
    );
    return () => controller.abort();
  }, [api, id, version]);

  const names = useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c]));
    return byId;
  }, [categories]);
  const options = useMemo(
    () =>
      categories
        .filter((c) => c.parentId !== null && c.status === "active")
        .map((c) => ({
          value: c.id,
          label: `${names.get(c.parentId ?? "")?.name ?? ""} > ${c.name}`,
        })),
    [categories, names],
  );
  const current = row === null ? undefined : names.get(String(row["category"]));
  const reasonOffered = current !== undefined && current.kind !== "unclassified";
  const unclassified = current?.kind === "unclassified";
  const flagShown = useFlagShown();
  const incomeCounts = useIncomeCounts();
  // Where all income counts, the shown flag follows a change from or to income, as the server's does (FR-SET-07#4).
  const chooseCategory = (next: string | null) => {
    setCategory(next);
    if (!flagShown || !incomeCounts || next === null || row === null) return;
    const stored = row["flag"] === true;
    const wasIncome = row["type_label"] === "income" && current?.kind !== "transfer";
    setFlag(
      next === String(row["category"])
        ? stored
        : flagAfterCategoryChange(stored, wasIncome, names.get(next)?.kind === "income"),
    );
  };
  const toggleApproval = async () => {
    if (id === null) return;
    const action = approved ? "unapprove" : "approve";
    try {
      await approvalApi.apply(action, { kind: "single", id });
      setApproved(!approved);
      setMessage({ ok: true, text: t(`approval.single.done.${action}`) });
      setVersion((n) => n + 1);
      onSaved();
    } catch {
      setMessage({ ok: false, text: t(`approval.single.failed.${action}`) });
    }
  };
  const run = async (call: () => Promise<void>) => {
    try {
      await call();
      setMessage({ ok: true, text: t("tx.edit.saved") });
      setVersion((n) => n + 1);
      onSaved();
    } catch (error) {
      const key = error instanceof TransactionApiError ? ERROR_KEYS[error.code] : undefined;
      setMessage({ ok: false, text: t(key ?? "tx.edit.failed") });
    }
  };
  // FR-HIS-02: the restored value goes back into the form, so a later save starts from it.
  const restore = (entry: HistoryEntry, field: RestorableField) => {
    if (id === null) return;
    const change = entry.changes.find((c) => c.field === field);
    return run(async () => {
      await api.restore(id, entry.id, field);
      if (field === "category" && typeof change?.old === "string") setCategory(change.old);
      if (field === "maaser_flag") setFlag(change?.old === true);
      if (field === "notes") setNotes(typeof change?.old === "string" ? change.old : "");
    });
  };
  const saveClassification = () => {
    if (id === null || row === null) return;
    const body: { categoryId?: string; maaserFlag?: boolean; reason?: string } = {};
    if (category !== null && category !== String(row["category"])) body.categoryId = category;
    if (flag !== (row["flag"] === true)) body.maaserFlag = flag;
    if (body.categoryId !== undefined && reasonOffered && reason.trim() !== "")
      body.reason = reason.trim();
    return run(() => api.classify(id, body));
  };

  return (
    <Drawer
      opened={row !== null}
      onClose={onClose}
      position="right"
      size={440}
      title={t("tx.edit.title")}
      data-testid="tx-drawer"
    >
      {row === null ? null : (
        <Stack gap="md">
          <Text dir="auto" fw={700}>
            {String(row["description"] ?? "")}
          </Text>
          {approved ? (
            <Alert color="yellow" data-testid="tx-approved">
              {t("tx.edit.approved")}
            </Alert>
          ) : null}
          <Group gap="sm">
            <Button
              variant={approved ? "default" : "light"}
              disabled={!approved && unclassified}
              onClick={() => void toggleApproval()}
              data-testid="tx-approve"
            >
              {approved ? t("approval.single.unapprove") : t("approval.single.approve")}
            </Button>
            {!approved && unclassified ? (
              <Text size="sm" c="dimmed" data-testid="tx-approve-reason">
                {t("approval.single.unclassified")}
              </Text>
            ) : null}
          </Group>
          <Select
            label={t("tx.edit.category")}
            data={options}
            value={category}
            onChange={chooseCategory}
            searchable
            data-testid="tx-category"
          />
          {flagShown ? (
            <Switch
              label={t("tx.edit.flag")}
              checked={flag}
              onChange={(event) => setFlag(event.currentTarget.checked)}
              data-testid="tx-flag"
            />
          ) : null}
          {reasonOffered && category !== String(row["category"]) ? (
            <TextInput
              label={t("tx.edit.reason")}
              value={reason}
              onChange={(event) => setReason(event.currentTarget.value)}
            />
          ) : null}
          <Group justify="space-between">
            <Text size="sm" c="dimmed">
              {t("tx.edit.sourceLine", {
                source: t(`tx.edit.source_value.${String(row["classification_source"])}`),
              })}
            </Text>
            <Button onClick={() => void saveClassification()}>{t("tx.edit.save")}</Button>
          </Group>
          <Textarea
            label={t("tx.edit.notes")}
            value={notes}
            autosize
            minRows={2}
            onChange={(event) => setNotes(event.currentTarget.value)}
          />
          <Button
            variant="light"
            onClick={() => id !== null && void run(() => api.setNotes(id, notes))}
          >
            {t("tx.edit.saveNotes")}
          </Button>
          {message === null ? null : (
            <Text c={message.ok ? "green" : "red"} role="status">
              {message.text}
            </Text>
          )}
          {history?.of === id ? (
            <TransactionHistory
              entries={history.entries}
              failed={history.failed}
              current={{
                category: String(row["category"] ?? ""),
                maaser_flag: row["flag"] === true,
                notes: typeof row["notes"] === "string" ? row["notes"] : null,
              }}
              onRestore={(entry, field) => void restore(entry, field)}
            />
          ) : (
            <Loader size="sm" />
          )}
        </Stack>
      )}
    </Drawer>
  );
}
