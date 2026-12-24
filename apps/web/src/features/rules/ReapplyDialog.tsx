import {
  Alert,
  Button,
  Checkbox,
  Group,
  Modal,
  Radio,
  Stack,
  Table,
  Text,
  TextInput,
} from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  ReapplyClassification,
  ReapplyPreview,
  ReapplyResult,
  ReapplyScope,
} from "@cflow/contracts";
import { toMinor } from "@cflow/domain";
import { useFlagShown } from "../../charity/tracking.js";
import { formatAmount, formatIsoDate } from "../../format/index.js";
import { RulesApiError, type RulesApi } from "./api.js";

// "Apply the rules to transactions" (docs/ux/screens/rules.md section 5, FR-RUL-09/10, FR-APR-03/04, D-074): a
// scope step, then the impact preview (will change N, unchanged M, skipped manual X and approved Y, the rows with
// before and after), then the result summary. Nothing changes before the explicit confirm. "Include approved" is
// off every time; turned on it previews again, says how many approved rows it adds and makes the confirm red
// (level 3). Manual rows are always skipped; the dialog offers no way to include them.
interface Props {
  api: RulesApi;
  /** "Parent › sub" of a category id. */
  categoryName: (id: string) => string;
  onClose: () => void;
  /** After a confirm that changed rows (the list's "affects" counts are read again). */
  onApplied: () => void;
}

type ScopeKind = "unclassified" | "period" | "all";

const SHOWN_ROWS = 50;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function ReapplyDialog({ api, categoryName, onClose, onApplied }: Props) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "en" ? "en" : "he-IL";
  const [kind, setKind] = useState<ScopeKind>("unclassified");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [includeApproved, setIncludeApproved] = useState(false);
  const [preview, setPreview] = useState<ReapplyPreview | null>(null);
  const [result, setResult] = useState<ReapplyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const periodValid = ISO.test(from) && ISO.test(to) && from <= to;
  const scope = (): ReapplyScope => (kind === "period" ? { kind: "period", from, to } : { kind });

  const runPreview = async (withApproved: boolean) => {
    setBusy(true);
    setError(null);
    try {
      setPreview(await api.reapplyPreview({ scope: scope(), includeApproved: withApproved }));
    } catch {
      setError(t("rules.reapply.error.failed"));
    } finally {
      setBusy(false);
    }
  };

  const toggleApproved = (on: boolean) => {
    setIncludeApproved(on);
    void runPreview(on);
  };

  const confirm = async () => {
    if (preview === null) return;
    setBusy(true);
    setError(null);
    try {
      const done = await api.reapply({
        scope: scope(),
        includeApproved: preview.includeApproved,
        confirm: true,
        expectedCount: preview.willChange,
        ...(preview.includeApproved ? { expectedApprovedCount: preview.approved.count } : {}),
      });
      setResult(done);
      if (done.changed > 0) onApplied();
    } catch (failure) {
      const code = failure instanceof RulesApiError ? failure.code : "failed";
      setError(
        code === "preview_stale" ? t("rules.reapply.error.stale") : t("rules.reapply.error.failed"),
      );
      if (code === "preview_stale") void runPreview(includeApproved);
    } finally {
      setBusy(false);
    }
  };

  const flagShown = useFlagShown();
  const classification = (c: ReapplyClassification) =>
    flagShown
      ? t("rules.reapply.classification", {
          category: categoryName(c.categoryId),
          flag: c.maaserFlag ? t("rules.flag.on") : t("rules.flag.off"),
        })
      : categoryName(c.categoryId);

  return (
    <Modal
      opened
      onClose={onClose}
      title={t("rules.reapply.title")}
      size="xl"
      data-testid="reapply"
    >
      {result !== null ? (
        <Stack gap="sm">
          <Text data-testid="reapply-result">
            {t("rules.reapply.result", {
              changed: result.changed,
              unchanged: result.unchanged,
              skipped: result.skippedManual + result.skippedApproved,
              manual: result.skippedManual,
              approved: result.skippedApproved,
            })}
          </Text>
          <Group justify="flex-end">
            <Button onClick={onClose} data-testid="reapply-close">
              {t("rules.reapply.close")}
            </Button>
          </Group>
        </Stack>
      ) : preview === null ? (
        <Stack gap="sm">
          <Radio.Group
            label={t("rules.reapply.scope")}
            value={kind}
            onChange={(value) => setKind(value as ScopeKind)}
          >
            <Stack gap={4} mt={4}>
              <Radio
                value="unclassified"
                label={t("rules.reapply.scopeUnclassified")}
                data-testid="reapply-scope-unclassified"
              />
              <Radio
                value="period"
                label={t("rules.reapply.scopePeriod")}
                data-testid="reapply-scope-period"
              />
              <Radio
                value="all"
                label={t("rules.reapply.scopeAll")}
                data-testid="reapply-scope-all"
              />
            </Stack>
          </Radio.Group>
          {kind === "period" ? (
            <Group grow>
              <TextInput
                type="date"
                label={t("rules.reapply.from")}
                value={from}
                onChange={(event) => setFrom(event.currentTarget.value)}
                data-testid="reapply-from"
              />
              <TextInput
                type="date"
                label={t("rules.reapply.to")}
                value={to}
                onChange={(event) => setTo(event.currentTarget.value)}
                data-testid="reapply-to"
              />
            </Group>
          ) : null}
          <Text size="sm" c="dimmed">
            {t("rules.reapply.manualNote")}
          </Text>
          {error === null ? null : (
            <Alert color="red" data-testid="reapply-error">
              {error}
            </Alert>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              {t("rules.cancel")}
            </Button>
            <Button
              onClick={() => void runPreview(false)}
              disabled={kind === "period" && !periodValid}
              loading={busy}
              data-testid="reapply-preview"
            >
              {t("rules.reapply.showPreview")}
            </Button>
          </Group>
        </Stack>
      ) : (
        <Stack gap="sm">
          <Text fw={700} data-testid="reapply-counts">
            {t("rules.reapply.counts", {
              change: preview.willChange,
              unchanged: preview.unchanged,
              manual: preview.skippedManual,
              approved: preview.skippedApproved,
            })}
          </Text>
          {preview.rows.length === 0 ? (
            <Text size="sm" data-testid="reapply-nothing">
              {t("rules.reapply.nothing")}
            </Text>
          ) : (
            <Table striped data-testid="reapply-rows">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t("rules.reapply.col.date")}</Table.Th>
                  <Table.Th>{t("rules.reapply.col.description")}</Table.Th>
                  <Table.Th>{t("rules.reapply.col.amount")}</Table.Th>
                  <Table.Th>{t("rules.reapply.col.before")}</Table.Th>
                  <Table.Th>{t("rules.reapply.col.after")}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {preview.rows.slice(0, SHOWN_ROWS).map((row) => (
                  <Table.Tr key={row.id} data-testid="reapply-row">
                    <Table.Td>{formatIsoDate(row.originalDate, locale)}</Table.Td>
                    <Table.Td dir="auto">{row.description}</Table.Td>
                    <Table.Td dir="ltr">
                      {row.direction === "credit"
                        ? t("rules.reapply.credit", {
                            amount: formatAmount(toMinor(BigInt(row.amountMinor))),
                          })
                        : formatAmount(toMinor(BigInt(row.amountMinor)))}
                    </Table.Td>
                    <Table.Td>{classification(row.before)}</Table.Td>
                    <Table.Td>
                      {classification(row.after)}
                      {row.approved ? ` ${t("rules.reapply.staysApproved")}` : ""}
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
          {preview.rows.length > SHOWN_ROWS ? (
            <Text size="sm" c="dimmed">
              {t("rules.reapply.more", { count: preview.rows.length - SHOWN_ROWS })}
            </Text>
          ) : null}
          <Checkbox
            label={t("rules.reapply.includeApproved", { count: preview.approved.count })}
            checked={includeApproved}
            disabled={busy}
            onChange={(event) => toggleApproved(event.currentTarget.checked)}
            data-testid="reapply-include-approved"
          />
          {preview.includeApproved ? (
            <Alert color="red" data-testid="reapply-approved-note">
              {t("rules.reapply.approvedNote", { count: preview.approved.count })}
            </Alert>
          ) : null}
          {error === null ? null : (
            <Alert color="red" data-testid="reapply-error">
              {error}
            </Alert>
          )}
          <Group justify="space-between">
            <Button
              variant="default"
              data-autofocus
              onClick={() => {
                setPreview(null);
                setIncludeApproved(false);
              }}
            >
              {t("rules.reapply.back")}
            </Button>
            <Button
              color={preview.includeApproved ? "red" : "blue"}
              onClick={() => void confirm()}
              disabled={preview.willChange === 0}
              loading={busy}
              data-testid="reapply-confirm"
            >
              {t("rules.reapply.confirm", { count: preview.willChange })}
            </Button>
          </Group>
        </Stack>
      )}
    </Modal>
  );
}
