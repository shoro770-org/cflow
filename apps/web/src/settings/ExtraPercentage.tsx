import { parseExtraPercent } from "@cflow/domain";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Group,
  Modal,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

interface Preview {
  from: string;
  to: string;
  years: { period: string; before: string; after: string; difference: string }[];
  months: { period: string; before: string; after: string; difference: string }[];
  closingBefore: string;
  closingAfter: string;
}

/** Hundredths of a percent as text: 1250 is "12.5". Exact integer arithmetic only. */
function percentText(hundredths: bigint): string {
  const fraction = (hundredths % 100n).toString().padStart(2, "0").replace(/0+$/, "");
  return fraction === "" ? (hundredths / 100n).toString() : `${hundredths / 100n}.${fraction}`;
}

// The extra percentage (M6-03, FR-MGT-04, FR-CHR-03, FR-APR-09): the field never saves directly; it opens the
// impact preview (required before and after per period, from the server) and the change needs the tick box.
export function ExtraPercentage({ csrfToken }: { csrfToken: string }) {
  const { t } = useTranslation();
  const [saved, setSaved] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [reconfirm, setReconfirm] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch("/api/settings/extra-percentage").catch(() => null);
    if (response?.ok === true) {
      const { percent } = (await response.json()) as { percent: string };
      setSaved(percent);
      setDraft(percent);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const parsed = parseExtraPercent(draft);
  const total = parsed.ok ? percentText(1000n + parsed.hundredths) : null;
  const changed = saved !== null && draft.trim() !== saved;

  const send = (method: string, url: string, body: unknown) =>
    fetch(url, {
      method,
      headers: { "x-csrf-token": csrfToken, "content-type": "application/json" },
      body: JSON.stringify(body),
    });

  async function openPreview() {
    setMessage(null);
    setReconfirm(false);
    if (draft.trim() === "") return setError(t("settings.charity.empty"));
    if (!parsed.ok) return setError(t("settings.charity.invalid"));
    setError(null);
    const response = await fetch(
      `/api/settings/extra-percentage/preview?percent=${encodeURIComponent(draft.trim())}`,
    ).catch(() => null);
    if (response === null || !response.ok) return setError(t("settings.charity.previewFailed"));
    setAcknowledged(false);
    setPreview((await response.json()) as Preview);
  }

  // Cancel leaves the saved value and restores the field to it.
  function cancel() {
    setPreview(null);
    setDraft(saved ?? "");
    setError(null);
  }

  async function confirm() {
    if (preview === null) return;
    const response = await send("PUT", "/api/settings/extra-percentage", {
      percent: preview.to,
      from: preview.from,
      acknowledged,
    }).catch(() => null);
    if (response?.ok === true) {
      setPreview(null);
      await load();
      return setMessage(t("settings.charity.saved"));
    }
    const code = (
      (await response?.json().catch(() => ({}))) as { error?: { code?: string } } | undefined
    )?.error?.code;
    setPreview(null);
    if (code === "reconfirm_required") {
      setReconfirm(true);
      return setMessage(t("settings.charity.reconfirm"));
    }
    if (code === "stale_preview") {
      await load();
      return setMessage(t("settings.charity.stale"));
    }
    setMessage(t("settings.charity.failed"));
  }

  return (
    <Card withBorder data-testid="charity-card">
      <Stack gap="sm">
        <Title order={3}>{t("settings.charity.title")}</Title>
        <Text>
          {t("settings.charity.fixed")}: {t("settings.charity.fixedValue")}
        </Text>
        <TextInput
          label={t("settings.charity.extra")}
          value={draft}
          dir="ltr"
          data-testid="extra-percent-input"
          error={error}
          rightSection="%"
          onChange={(event) => {
            setDraft(event.currentTarget.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && changed) void openPreview();
          }}
        />
        <Text data-testid="extra-percent-total">
          {t("settings.charity.total")}: {total === null ? "" : `${total}%`}
        </Text>
        <Text size="sm">{t("settings.charity.period")}</Text>
        <Text size="sm">{t("settings.charity.later")}</Text>
        {changed ? (
          <Button onClick={() => void openPreview()} data-testid="extra-percent-view">
            {t("settings.charity.view")}
          </Button>
        ) : null}
        {message ? (
          <Alert data-testid="extra-percent-message">
            {message}
            {reconfirm ? (
              <Button
                ms="sm"
                size="xs"
                onClick={() => window.location.assign("/api/auth/google/start?reconfirm=1")}
              >
                {t("settings.charity.reconfirmButton")}
              </Button>
            ) : null}
          </Alert>
        ) : null}
      </Stack>
      <Modal
        opened={preview !== null}
        onClose={cancel}
        size="lg"
        title={
          preview === null
            ? ""
            : t("settings.charity.previewTitle", { from: preview.from, to: preview.to })
        }
        data-testid="extra-percent-preview"
      >
        {preview === null ? null : (
          <Stack gap="sm">
            <Table data-testid="extra-percent-table">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t("settings.charity.periodCol")}</Table.Th>
                  <Table.Th>{t("settings.charity.beforeCol")}</Table.Th>
                  <Table.Th>{t("settings.charity.afterCol")}</Table.Th>
                  <Table.Th>{t("settings.charity.diffCol")}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {[...preview.years, ...preview.months].map((row) => (
                  <Table.Tr key={row.period} data-testid="preview-row">
                    <Table.Td>{row.period}</Table.Td>
                    <Table.Td dir="ltr">{row.before}</Table.Td>
                    <Table.Td dir="ltr">{row.after}</Table.Td>
                    <Table.Td dir="ltr">{row.difference}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
            <Text data-testid="preview-closing">
              {t("settings.charity.closing")}: {preview.closingBefore} {"->"} {preview.closingAfter}
            </Text>
            <Text size="sm">{t("settings.charity.warning")}</Text>
            <Checkbox
              label={t("settings.charity.ack")}
              checked={acknowledged}
              data-testid="extra-percent-ack"
              onChange={(event) => setAcknowledged(event.currentTarget.checked)}
            />
            <Group justify="flex-end">
              <Button variant="default" onClick={cancel} data-testid="extra-percent-cancel">
                {t("settings.charity.cancel")}
              </Button>
              <Button
                disabled={!acknowledged}
                onClick={() => void confirm()}
                data-testid="extra-percent-confirm"
              >
                {t("settings.charity.confirm", { to: preview.to })}
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </Card>
  );
}
