import {
  Alert,
  Button,
  Group,
  Loader,
  Radio,
  Select,
  Stack,
  Stepper,
  Text,
  Title,
} from "@mantine/core";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DragEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  httpImportApi,
  ImportApiError,
  type AdoptionChoice,
  type CommitResult,
  type ImportApi,
  type ImportOptions,
  type Staged,
} from "./api.js";
import { DuplicateTable, PreviewStep, UnparseableTable } from "./PreviewStep.js";
import { AddAccount } from "../../settings/AddAccount.js";
import type { Retry } from "../../format/retry.js";
import { useApproval } from "../approval/useApproval.js";

type Step = "file" | "preview" | "report";

// Marks, for this browser tab only, that a preview is open. Only the page's own steps (confirm, cancel, back,
// expiry) and choosing a new file clear it, so after a reload, a closed page or leaving mid-preview the file step
// can say that the preview was closed and nothing was saved (TC-E2E-002). The mark holds no file data.
const HELD_KEY = "cflow.import.previewOpen";
function readHeld(): boolean {
  try {
    return window.sessionStorage.getItem(HELD_KEY) !== null;
  } catch {
    return false;
  }
}
function writeHeld(held: boolean): void {
  try {
    if (held) window.sessionStorage.setItem(HELD_KEY, "1");
    else window.sessionStorage.removeItem(HELD_KEY);
  } catch {
    // Storage may be unavailable; the notice is then not shown.
  }
}

// Import screen (route /import, docs/ux/screens/import.md): file and provider, preview, report. Nothing is saved
// before the confirm; leaving the page during the preview discards the held file (FR-IMP-05). Error texts name
// the problem class only, never the file name or content (FR-IMP-11). The server decides everything.
export function ImportPage({ csrfToken, api }: { csrfToken: string; api?: ImportApi }) {
  const { t } = useTranslation();
  const client = useMemo(() => api ?? httpImportApi(csrfToken), [api, csrfToken]);
  const [step, setStep] = useState<Step>("file");
  const [options, setOptions] = useState<ImportOptions | null>(null);
  const [optionsFailed, setOptionsFailed] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [several, setSeveral] = useState(false);
  const [provider, setProvider] = useState<string | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const [staged, setStaged] = useState<Staged | null>(null);
  const [result, setResult] = useState<CommitResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [retry, setRetry] = useState<Retry>();
  const [previewLost, setPreviewLost] = useState(readHeld);
  const picker = useRef<HTMLInputElement>(null);
  // The report offers to approve the whole import (FR-APR-02, docs/ux/screens/approval.md section 2).
  const approval = useApproval({ onChanged: () => undefined });

  const loadOptions = useCallback(() => {
    setOptionsFailed(false);
    client.options().then(setOptions, () => setOptionsFailed(true));
  }, [client]);
  useEffect(() => loadOptions(), [loadOptions]);

  // Browsing away or closing the tab during the preview discards the held file.
  const heldToken = useRef<string | null>(null);
  heldToken.current = step === "preview" && staged !== null ? staged.token : null;
  useEffect(() => {
    const discard = () => {
      if (heldToken.current !== null) void client.cancel(heldToken.current, true);
    };
    window.addEventListener("pagehide", discard);
    return () => {
      window.removeEventListener("pagehide", discard);
      discard();
    };
  }, [client]);

  // The form of a new account closes once it is saved: the focus goes on to the account that it chose.
  const accountField = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (added !== null) accountField.current?.focus();
  }, [added]);
  const chosenProvider = useRef(provider);
  chosenProvider.current = provider;

  const accounts = (options?.accounts ?? []).filter((a) => a.provider === provider);
  const providerOk = provider !== null;
  const reason =
    file === null || !providerOk
      ? "import.needBoth"
      : account === null
        ? "import.needAccount"
        : null;

  function chooseFiles(files: FileList | readonly File[]) {
    // The file picker was closed without a choice: the file chosen before stays.
    if (files.length === 0) return;
    setErrorKey(null);
    setPreviewLost(false);
    writeHeld(false);
    setSeveral(files.length > 1);
    setFile(files.length > 1 ? null : (files[0] ?? null));
  }
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    chooseFiles(event.dataTransfer.files);
  };

  async function stage() {
    if (file === null || provider === null || account === null) return;
    setBusy(true);
    setErrorKey(null);
    try {
      const next = await client.stage({ file, provider, account });
      setStaged(next);
      setStep("preview");
      writeHeld(true);
    } catch (error) {
      setRetry(error instanceof ImportApiError ? error.retry : undefined);
      setErrorKey(
        error instanceof ImportApiError ? `import.file.${error.code}` : "import.file.network",
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirm(adoptions: AdoptionChoice[]) {
    if (staged === null || file === null) return;
    setBusy(true);
    setErrorKey(null);
    try {
      setResult(await client.commit(staged.token, file.name, adoptions));
      setStaged(null);
      setStep("report");
      writeHeld(false);
    } catch (error) {
      if (error instanceof ImportApiError && (error.status === 404 || error.status === 409)) {
        // Expired, or the ledger changed since the preview (adoption_changed): the held file is gone either way.
        setStaged(null);
        setStep("file");
        setErrorKey(error.status === 409 ? "import.adoption.changed" : "import.expired");
        writeHeld(false);
      } else {
        setErrorKey("import.commitFailed");
      }
    } finally {
      setBusy(false);
    }
  }

  async function discard(keepFile: boolean) {
    if (staged !== null) await client.cancel(staged.token).catch(() => undefined);
    setStaged(null);
    writeHeld(false);
    if (!keepFile) setFile(null);
    setStep("file");
  }

  function startOver() {
    setResult(null);
    setFile(null);
    setErrorKey(null);
    setStep("file");
  }

  // The first file of a card can come before the card exists here: it is added in place, then chosen.
  const addAccount =
    provider === null ? null : (
      <AddAccount
        key={provider}
        csrfToken={csrfToken}
        provider={provider}
        {...(accounts.length === 0 ? {} : { onClose: () => setAdding(false) })}
        onAdded={(account) => {
          setOptions((current) =>
            current === null
              ? current
              : {
                  ...current,
                  accounts: [
                    ...current.accounts,
                    { key: account.key, displayName: account.name, provider: account.provider },
                  ],
                },
          );
          // Another company was chosen while the account was being saved: it is in the list, not chosen.
          if (chosenProvider.current !== account.provider) return;
          setAccount(account.key);
          setAdding(false);
          setAdded(account.name);
        }}
      />
    );

  const active = step === "file" ? 0 : step === "preview" ? 1 : 2;
  return (
    <Stack gap="md" data-testid="import-page">
      <Title order={2}>{t("import.title")}</Title>
      <Stepper active={active} allowNextStepsSelect={false} aria-label={t("import.steps.label")}>
        <Stepper.Step label={t("import.steps.file")} />
        <Stepper.Step label={t("import.steps.preview")} />
        <Stepper.Step label={t("import.steps.report")} />
      </Stepper>
      {errorKey !== null ? (
        <Alert color="red" data-testid="import-error" role="alert">
          {/* A code without a text of its own still gets a sentence, never the bare key. */}
          {t([errorKey, "import.file.failed"], retry ?? {})}
        </Alert>
      ) : null}
      {previewLost && step === "file" ? (
        <Alert color="blue" data-testid="import-preview-lost" role="status">
          {t("import.previewLost")}
        </Alert>
      ) : null}

      {step === "file" ? (
        <Stack gap="md" data-testid="import-file-step">
          <Text size="sm">{t("import.intro")}</Text>
          <div
            onDragOver={(event) => event.preventDefault()}
            onDrop={onDrop}
            style={{
              border: "2px dashed var(--mantine-color-gray-5)",
              borderRadius: 8,
              padding: "var(--mantine-spacing-lg)",
            }}
            data-testid="import-dropzone"
          >
            <Group gap="xs">
              <Text>{t("import.drop.prompt")}</Text>
              <Button
                variant="light"
                onClick={() => picker.current?.click()}
                data-testid="import-choose"
              >
                {t("import.drop.choose")}
              </Button>
              <Text size="sm" c="dimmed">
                {t("import.drop.types")}
              </Text>
            </Group>
            <input
              ref={picker}
              type="file"
              multiple
              hidden
              accept=".xlsx,.csv"
              onChange={(event) => chooseFiles(event.currentTarget.files ?? [])}
              data-testid="import-file-input"
            />
            {file !== null ? (
              <Text size="sm" mt="xs" dir="auto" data-testid="import-file-name">
                {t("import.drop.selected", { name: file.name })}
              </Text>
            ) : null}
            {several ? (
              <Text size="sm" mt="xs">
                {t("import.drop.several")}
              </Text>
            ) : null}
          </div>

          {options === null && !optionsFailed ? (
            <Group gap="xs">
              <Loader size="xs" />
              <Text size="sm">{t("import.loading.options")}</Text>
            </Group>
          ) : null}
          {optionsFailed ? (
            <Alert color="red">
              <Group gap="sm">
                <Text size="sm">{t("import.optionsFailed")}</Text>
                <Button size="xs" variant="default" onClick={loadOptions}>
                  {t("import.retry")}
                </Button>
              </Group>
            </Alert>
          ) : null}
          {options !== null ? (
            <Radio.Group
              label={t("import.provider.legend")}
              value={provider ?? ""}
              onChange={(value) => {
                // The choice is always the person's: no provider is preselected (FR-IMP-02).
                setProvider(value);
                setAccount(null);
                setAdding(false);
                setAdded(null);
              }}
              data-testid="import-providers"
            >
              <Stack gap="xs" mt="xs">
                {options.providers.map((p) => (
                  <Radio
                    key={p.code}
                    value={p.code}
                    disabled={!p.ready}
                    label={
                      <>
                        {t(`import.provider.${p.code}`, { defaultValue: p.code })}{" "}
                        <Text span size="xs" c="dimmed">
                          {t(`import.provider.${p.kind}`)}
                          {p.ready ? "" : ` · ${t("import.provider.notReady")}`}
                        </Text>
                      </>
                    }
                  />
                ))}
              </Stack>
            </Radio.Group>
          ) : null}
          {providerOk ? (
            accounts.length === 0 ? (
              <Stack gap="sm">
                <Text size="sm">{t("import.account.none")}</Text>
                {addAccount}
              </Stack>
            ) : (
              <Stack gap="xs">
                <Select
                  ref={accountField}
                  label={t("import.account.label")}
                  placeholder={t("import.account.placeholder")}
                  data={accounts.map((a) => ({ value: a.key, label: a.displayName }))}
                  value={account}
                  onChange={setAccount}
                  allowDeselect={false}
                  data-testid="import-account"
                />
                {added === null ? null : (
                  <Text size="sm" role="status" data-testid="import-account-added">
                    {t("import.account.added", { name: added })}
                  </Text>
                )}
                {adding ? (
                  addAccount
                ) : (
                  <Button
                    variant="subtle"
                    size="xs"
                    style={{ alignSelf: "flex-start" }}
                    onClick={() => setAdding(true)}
                    data-testid="import-add-account"
                  >
                    {t("import.account.add")}
                  </Button>
                )}
              </Stack>
            )
          ) : null}
          <Group gap="sm">
            <Button
              onClick={() => void stage()}
              disabled={reason !== null}
              loading={busy}
              data-testid="import-continue"
            >
              {t("import.continue")}
            </Button>
            {busy ? (
              <Text size="sm" role="status">
                {t("import.loading.parsing")}
              </Text>
            ) : reason !== null ? (
              <Text size="sm" c="dimmed" data-testid="import-reason">
                {t(reason)}
              </Text>
            ) : null}
          </Group>
        </Stack>
      ) : null}

      {step === "preview" && staged !== null ? (
        <PreviewStep
          preview={staged.preview}
          busy={busy}
          onConfirm={(adoptions) => void confirm(adoptions)}
          onCancel={() => void discard(false)}
          onBack={() => void discard(true)}
        />
      ) : null}

      {step === "report" && result !== null ? (
        <Stack gap="md" data-testid="import-report">
          <Alert color="green" title={t("import.report.done")} role="status">
            <Text data-testid="import-report-counts">
              {t("import.report.counts", {
                added: result.added,
                duplicate: result.duplicate,
                unparseable: result.unparseable,
              })}
            </Text>
            <Text size="sm">{t("import.report.unclassified", { count: result.added })}</Text>
          </Alert>
          {result.report.duplicates.length > 0 ? (
            <Stack gap="xs">
              <Text fw={600}>{t("import.report.dupHeading")}</Text>
              <DuplicateTable duplicates={result.report.duplicates} />
            </Stack>
          ) : null}
          {result.report.unparseable.length > 0 ? (
            <Stack gap="xs">
              <Text fw={600}>{t("import.report.unparsedHeading")}</Text>
              <UnparseableTable rows={result.report.unparseable} />
            </Stack>
          ) : null}
          {approval.notice}
          <Group gap="sm">
            <Button
              variant="light"
              onClick={() =>
                approval.start({
                  action: "approve",
                  scope: { kind: "batch", batchId: result.batchId },
                  scopeLabel: file?.name ?? "",
                })
              }
              data-testid="import-approve"
            >
              {t("approval.batch.approve")}
            </Button>
            <Button component={Link} to="/transactions" data-testid="import-view-rows">
              {t("import.report.viewRows")}
            </Button>
            <Button variant="default" onClick={startOver} data-testid="import-another">
              {t("import.report.another")}
            </Button>
          </Group>
          {approval.dialog}
        </Stack>
      ) : null}
    </Stack>
  );
}
