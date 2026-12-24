import {
  Alert,
  Button,
  FileInput,
  Group,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toMinor } from "@cflow/domain";
import { formatAmount } from "../format/index.js";
import {
  httpTemplatesApi,
  TemplateApiError,
  type SampleResult,
  type TemplateData,
  type TemplateListItem,
  type TemplatesApi,
} from "./api.js";

// Provider templates screen (M6-02, docs/ux/screens/provider-templates.md). The person edits the main mapping
// fields, validates, and tests the draft against a sample file. Nothing is saved and the sample is kept only for
// the request (FR-IMP-04, FR-IMP-11); the message states that a change affects the next import only.
const COLUMN_KEYS = ["date", "description", "amount", "account"] as const;

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function Templates({ api = httpTemplatesApi }: { api?: TemplatesApi }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<TemplateListItem[]>([]);
  const [provider, setProvider] = useState<string | null>(null);
  const [draft, setDraft] = useState<TemplateData | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<SampleResult | null>(null);
  const [error, setError] = useState<TemplateApiError | null>(null);
  const [valid, setValid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    api
      .list()
      .then(setItems)
      .catch(() => setLoadFailed(true));
  }, [api]);

  useEffect(() => {
    setDraft(null);
    setResult(null);
    setError(null);
    setValid(false);
    if (provider === null) return;
    api
      .get(provider)
      .then(setDraft)
      .catch(() => setLoadFailed(true));
  }, [api, provider]);

  const change = (next: TemplateData) => {
    setDraft(next);
    setValid(false);
    setResult(null);
    setError(null);
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof TemplateApiError ? e : new TemplateApiError("failed"));
    } finally {
      setBusy(false);
    }
  };

  const validate = () =>
    run(async () => {
      if (draft === null) return;
      await api.validate(draft);
      setValid(true);
    });

  const test = () =>
    run(async () => {
      if (draft === null || file === null) return;
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
      setResult(await api.test(draft, ext, toBase64(new Uint8Array(await file.arrayBuffer()))));
    });

  const money = (value: string) => formatAmount(toMinor(BigInt(value)));

  return (
    <Stack p="md" data-testid="templates">
      <Title order={2}>{t("templates.title")}</Title>
      {loadFailed && <Alert color="red">{t("templates.error.load")}</Alert>}
      <Select
        label={t("templates.provider")}
        data={items.map((item) => ({ value: item.provider, label: item.provider }))}
        value={provider}
        onChange={setProvider}
        data-testid="template-provider"
      />
      {draft !== null && (
        <Stack>
          <Select
            label={t("templates.kind")}
            data={[
              { value: "bank", label: t("templates.kindBank") },
              { value: "card", label: t("templates.kindCard") },
            ]}
            value={draft.kind}
            onChange={(value) => value && change({ ...draft, kind: value as "bank" | "card" })}
          />
          <TextInput
            label={t("templates.dateFormat")}
            value={draft.dateFormat}
            onChange={(e) => change({ ...draft, dateFormat: e.currentTarget.value })}
            data-testid="template-date-format"
          />
          <TextInput
            label={t("templates.headerMarker")}
            value={draft.header.marker ?? ""}
            onChange={(e) =>
              change({ ...draft, header: { ...draft.header, marker: e.currentTarget.value } })
            }
          />
          {COLUMN_KEYS.map((key) =>
            key === "amount" && draft.columns["amount"] === undefined ? null : (
              <TextInput
                key={key}
                label={t(`templates.column.${key}`)}
                value={draft.columns[key] ?? ""}
                onChange={(e) =>
                  change({ ...draft, columns: { ...draft.columns, [key]: e.currentTarget.value } })
                }
              />
            ),
          )}
          <Group>
            <Button onClick={validate} loading={busy} data-testid="template-validate">
              {t("templates.validate")}
            </Button>
          </Group>
          {valid && <Alert color="green">{t("templates.valid")}</Alert>}
          <FileInput
            label={t("templates.sample")}
            value={file}
            onChange={(f) => {
              setFile(f);
              setResult(null);
            }}
            accept=".csv,.xlsx"
            data-testid="template-sample"
          />
          <Button
            onClick={test}
            disabled={file === null}
            loading={busy}
            data-testid="template-test"
          >
            {t("templates.test")}
          </Button>
          <Text size="sm">{t("templates.nextImportOnly")}</Text>
        </Stack>
      )}
      {error !== null && (
        <Alert color="red" data-testid="template-error">
          {t(`templates.error.${error.code}`, {
            defaultValue: t("templates.error.failed"),
            ...error.retry,
          })}
          {error.paths.length > 0 && ` (${error.paths.join(", ")})`}
        </Alert>
      )}
      {result !== null && (
        <Stack data-testid="template-result">
          <Text>
            {t("templates.result", { rows: result.rowCount, errors: result.errors.length })}
          </Text>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t("templates.column.date")}</Table.Th>
                <Table.Th>{t("templates.column.description")}</Table.Th>
                <Table.Th>{t("templates.direction")}</Table.Th>
                <Table.Th>{t("templates.column.amount")}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {result.rows.map((row) => (
                <Table.Tr key={row.line}>
                  <Table.Td>{row.date}</Table.Td>
                  <Table.Td>{row.description}</Table.Td>
                  <Table.Td>{t(`templates.dir.${row.direction}`)}</Table.Td>
                  <Table.Td>{money(row.amountMinor)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
          {result.errors.length > 0 && (
            <Text c="red" size="sm">
              {t("templates.unparseable", { lines: result.errors.map((e) => e.line).join(", ") })}
            </Text>
          )}
        </Stack>
      )}
    </Stack>
  );
}
