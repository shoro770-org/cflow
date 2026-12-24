import { Stack, Text } from "@mantine/core";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { HistoryChange, HistoryEntry } from "@cflow/contracts";
import { useFlagShown } from "../../charity/tracking.js";
import type { RulesApi } from "./api.js";

// The change history of one rule (FR-HIS-01, server: GET /api/rules/:id/history), newest first: what changed,
// who and when, previous -> new. Read only: a rule is changed again through the edit drawer, so no "restore".
// Every entry is the action rule.change; its kind (added, edited, moved, deleted) follows from its changes.
interface Props {
  ruleId: string;
  api: RulesApi;
}

type Kind = "created" | "deleted" | "moved" | "edited";

function kindOf(entry: HistoryEntry): Kind {
  if (entry.changes.length > 0 && entry.changes.every((c) => c.old === null)) return "created";
  if (entry.changes.length > 0 && entry.changes.every((c) => c.new === null)) return "deleted";
  if (entry.changes.length === 1 && entry.changes[0]?.field === "position") return "moved";
  return "edited";
}

export function RuleHistory({ ruleId, api }: Props) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "en" ? "en" : "he-IL";
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  // While charity tracking is off the ma'aser flag shows nowhere, its history included (FR-SET-07#4).
  const flagShown = useFlagShown();
  const visible = (c: HistoryChange) => flagShown || c.field !== "maaser_flag";

  useEffect(() => {
    const controller = new AbortController();
    api.history(ruleId, controller.signal).then(
      (list) => setEntries([...list].reverse()),
      () => {
        if (!controller.signal.aborted) setFailed(true);
      },
    );
    return () => controller.abort();
  }, [api, ruleId]);

  const value = (c: HistoryChange, side: "old" | "new"): string => {
    const label = side === "old" ? c.oldLabel : c.newLabel;
    if (label !== undefined) return label;
    const v = c[side];
    if (v === null || v === undefined || v === "") return t("rules.history.empty");
    if (typeof v === "boolean") return v ? t("rules.history.yes") : t("rules.history.no");
    if (c.field === "match_mode") return t(`rules.history.mode.${String(v)}`);
    if (c.field === "list") return t(`rules.tab.${String(v)}`);
    return String(v);
  };
  const when = (iso: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(
      new Date(iso),
    );

  return (
    <Stack gap="xs" data-testid="rule-history">
      <Text fw={700}>{t("rules.history.title")}</Text>
      {failed ? (
        <Text size="sm" c="red">
          {t("rules.history.failed")}
        </Text>
      ) : entries === null ? (
        <Text size="sm" c="dimmed">
          {t("rules.loading")}
        </Text>
      ) : entries.length === 0 ? (
        <Text size="sm" c="dimmed">
          {t("rules.history.none")}
        </Text>
      ) : (
        entries
          .filter((e) => e.changes.some(visible))
          .map((entry) => {
            const kind = kindOf(entry);
            return (
              <Stack gap={2} key={entry.id} data-testid="rule-history-entry">
                <Text size="sm" fw={600}>
                  {t("rules.history.head", {
                    kind: t(`rules.history.kind.${kind}`),
                    actor: entry.actorName || t("access.users.deleted"),
                    when: when(entry.occurredAt),
                  })}
                </Text>
                {kind === "created" || kind === "deleted"
                  ? null
                  : entry.changes.filter(visible).map((c) => (
                      <Text size="sm" key={c.field} dir="auto">
                        {t("rules.history.change", {
                          field: t(`rules.history.field.${c.field}`, { defaultValue: c.field }),
                          old: value(c, "old"),
                          new: value(c, "new"),
                        })}
                      </Text>
                    ))}
                {entry.reason === null ? null : (
                  <Text size="sm" c="dimmed">
                    {t("rules.history.reason", { reason: entry.reason })}
                  </Text>
                )}
              </Stack>
            );
          })
      )}
    </Stack>
  );
}
