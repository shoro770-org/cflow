import { Anchor, Group, Select, Stack, Text } from "@mantine/core";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  isRestorableField,
  type HistoryChange,
  type HistoryEntry,
  type RestorableField,
} from "@cflow/contracts";
import { useFlagShown } from "../charity/tracking.js";
import { formatIsoDate } from "../format/index.js";

// History of one transaction (FR-HIS-01/02, docs/ux/screens/global-patterns.md section 7): each entry shows
// the action, who and when, previous -> new and the reason when one was given, newest first by default, with
// a filter by action and by user. A change whose previous value differs from the current one offers
// "restore previous value"; the server runs the restore through the same checks as a direct edit.
interface Props {
  /** Oldest first, as the server returns them. */
  entries: HistoryEntry[];
  /** The history could not be read: the screen says so and never claims that nothing changed. */
  failed?: boolean;
  /** The values of the row now, before any change in `entries` is known (fallback when a field has none). */
  current: Record<RestorableField, unknown>;
  onRestore: (entry: HistoryEntry, field: RestorableField) => void;
}

const ALL = "all";

export function TransactionHistory({ entries: all, failed = false, current, onRestore }: Props) {
  const { t, i18n } = useTranslation();
  // While charity tracking is off the ma'aser flag shows nowhere, its history included (FR-SET-07#4).
  const flagShown = useFlagShown();
  const entries = useMemo(
    () => (flagShown ? all : all.filter((e) => e.action !== "transaction.flag")),
    [all, flagShown],
  );
  const [order, setOrder] = useState<"newest" | "oldest">("newest");
  const [action, setAction] = useState<string>(ALL);
  const [actor, setActor] = useState<string>(ALL);

  // The value of each field now: the last audited change wins over the row as the screen got it.
  const now = useMemo(() => {
    const values: Record<string, unknown> = { ...current };
    for (const entry of entries) for (const c of entry.changes) values[c.field] = c.new;
    return values;
  }, [entries, current]);
  const actionName = (name: string) =>
    t(`tx.history.action.${name}`, { defaultValue: t("tx.history.action.other") });
  const actions = [...new Set(entries.map((e) => e.action))];
  const nameOf = (e: HistoryEntry) => e.actorName || t("access.users.deleted");
  const actors = [...new Set(entries.map(nameOf))];
  const shown = entries
    .filter(
      (e) => (action === ALL || e.action === action) && (actor === ALL || nameOf(e) === actor),
    )
    .sort((a, b) => (order === "newest" ? -1 : 1) * a.occurredAt.localeCompare(b.occurredAt));

  const label = (c: HistoryChange, side: "old" | "new"): string => {
    const value = c[side];
    const text = side === "old" ? c.oldLabel : c.newLabel;
    if (text !== undefined) return text;
    if (c.field === "maaser_flag") return value ? t("table.filter.yes") : t("table.filter.no");
    if (c.field === "classification_source") return t(`tx.edit.source_value.${String(value)}`);
    return value === null || value === "" ? t("tx.edit.empty") : String(value);
  };
  const restorable = (c: HistoryChange) =>
    isRestorableField(c.field) &&
    JSON.stringify(c.old ?? null) !== JSON.stringify(now[c.field] ?? null);

  return (
    <Stack gap="sm" data-testid="tx-history">
      <Text fw={700}>{t("tx.edit.history")}</Text>
      {failed ? (
        <Text c="red" role="alert" data-testid="tx-history-failed">
          {t("tx.edit.historyFailed")}
        </Text>
      ) : entries.length === 0 ? (
        <Text c="dimmed">{t("tx.edit.noHistory")}</Text>
      ) : (
        <Group gap="xs" grow>
          <Select
            label={t("tx.history.filterAction")}
            data={[
              { value: ALL, label: t("tx.history.all") },
              ...actions.map((a) => ({ value: a, label: actionName(a) })),
            ]}
            value={action}
            onChange={(v) => setAction(v ?? ALL)}
            allowDeselect={false}
          />
          <Select
            label={t("tx.history.filterUser")}
            data={[{ value: ALL, label: t("tx.history.all") }, ...actors]}
            value={actor}
            onChange={(v) => setActor(v ?? ALL)}
            allowDeselect={false}
          />
          <Select
            label={t("tx.history.order")}
            data={[
              { value: "newest", label: t("tx.history.newest") },
              { value: "oldest", label: t("tx.history.oldest") },
            ]}
            value={order}
            onChange={(v) => setOrder(v === "oldest" ? "oldest" : "newest")}
            allowDeselect={false}
          />
        </Group>
      )}
      {shown.map((entry) => (
        <Stack key={entry.id} gap={2} data-testid="tx-history-entry">
          <Text size="sm" fw={600}>
            {actionName(entry.action)}
          </Text>
          <Text size="sm" c="dimmed">
            {formatIsoDate(entry.occurredAt.slice(0, 10), i18n.language === "en" ? "en" : "he-IL")}{" "}
            {t("tx.edit.by")} {nameOf(entry)}
          </Text>
          {/* The source and the approval state have no line of their own: the action title already says
              "approved" or "approval removed", and neither field has a label in the catalog. */}
          {entry.changes
            .filter(
              (c) =>
                c.field !== "classification_source" &&
                c.field !== "approval_state" &&
                (flagShown || c.field !== "maaser_flag"),
            )
            .map((c) => (
              <Group key={c.field} gap="xs" wrap="nowrap">
                <Text size="sm" dir="auto">
                  {t("tx.edit.change", {
                    field: t(`tx.edit.field.${c.field}`),
                    from: label(c, "old"),
                    to: label(c, "new"),
                  })}
                </Text>
                {restorable(c) && isRestorableField(c.field) ? (
                  <Anchor
                    component="button"
                    type="button"
                    size="sm"
                    data-testid="tx-history-restore"
                    onClick={() => isRestorableField(c.field) && onRestore(entry, c.field)}
                  >
                    {t("tx.history.restore")}
                  </Anchor>
                ) : null}
              </Group>
            ))}
          {entry.reason === null ? null : (
            <Text size="sm" c="dimmed" dir="auto">
              {t("tx.history.reason", { reason: entry.reason })}
            </Text>
          )}
        </Stack>
      ))}
    </Stack>
  );
}
