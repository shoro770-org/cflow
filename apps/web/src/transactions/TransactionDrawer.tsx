import {
  Alert,
  Button,
  Drawer,
  Group,
  Select,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
} from "@mantine/core";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ViewRow } from "@cflow/contracts";
import { httpCategoriesApi, type CategoriesApi, type CategoryItem } from "../categories/api.js";
import { formatIsoDate } from "../format/index.js";
import {
  httpTransactionApi,
  TransactionApiError,
  type HistoryEntry,
  type TransactionApi,
} from "./api.js";

// Details drawer of one transaction (docs/ux/screens/transactions.md section 5, M3-04): category, ma'aser
// flag, optional reason and notes, the source of the classification and the history of the row. A change
// of category or flag makes the row manual; the server owns every rule and the audit entry.
interface Props {
  row: ViewRow | null;
  onClose: () => void;
  onSaved: () => void;
  api?: TransactionApi;
  categoriesApi?: CategoriesApi;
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
}: Props) {
  const { t, i18n } = useTranslation();
  const id = row === null ? null : String(row["id"]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [category, setCategory] = useState<string | null>(null);
  const [flag, setFlag] = useState(false);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [version, setVersion] = useState(0);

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
  }, [row]);
  useEffect(() => {
    if (id === null) return;
    const controller = new AbortController();
    api.history(id, controller.signal).then(setEntries, () => setEntries([]));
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
  const approved = row !== null && row["approved"] === true;
  const label = (c: HistoryEntry["changes"][number], side: "old" | "new"): string => {
    const value = c[side];
    const text = side === "old" ? c.oldLabel : c.newLabel;
    if (text !== undefined) return text;
    if (c.field === "maaser_flag") return value ? t("table.filter.yes") : t("table.filter.no");
    if (c.field === "classification_source") return t(`tx.edit.source_value.${String(value)}`);
    return value === null || value === "" ? t("tx.edit.empty") : String(value);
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
          {approved ? <Alert color="yellow">{t("tx.edit.approved")}</Alert> : null}
          <Select
            label={t("tx.edit.category")}
            data={options}
            value={category}
            onChange={setCategory}
            searchable
            data-testid="tx-category"
          />
          <Switch
            label={t("tx.edit.flag")}
            checked={flag}
            onChange={(event) => setFlag(event.currentTarget.checked)}
          />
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
          <Text fw={700}>{t("tx.edit.history")}</Text>
          {entries.length === 0 ? <Text c="dimmed">{t("tx.edit.noHistory")}</Text> : null}
          {entries.map((entry) => (
            <Stack key={entry.id} gap={2} data-testid="tx-history-entry">
              <Text size="sm">
                {formatIsoDate(
                  entry.occurredAt.slice(0, 10),
                  i18n.language === "en" ? "en" : "he-IL",
                )}{" "}
                {t("tx.edit.by")} {entry.actorName}
              </Text>
              {entry.changes
                .filter((c) => c.field !== "classification_source")
                .map((c) => (
                  <Text size="sm" key={c.field} dir="auto">
                    {t("tx.edit.change", {
                      field: t(`tx.edit.field.${c.field}`),
                      from: label(c, "old"),
                      to: label(c, "new"),
                    })}
                  </Text>
                ))}
              {entry.reason === null ? null : (
                <Text size="sm" c="dimmed" dir="auto">
                  {entry.reason}
                </Text>
              )}
            </Stack>
          ))}
        </Stack>
      )}
    </Drawer>
  );
}
