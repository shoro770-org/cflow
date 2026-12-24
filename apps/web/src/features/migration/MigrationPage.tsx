import {
  Alert,
  Badge,
  Button,
  FileInput,
  Group,
  Select,
  Stack,
  Stepper,
  Table,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { Minor } from "@cflow/domain";
import { formatAmount } from "../../format/index.js";
import {
  httpMigrationApi,
  MigrationApiError,
  type Acceptance,
  type AccountChoice,
  type CompatChecks,
  type CompatResult,
  type HistoryPreview,
  type HistoryResult,
  type MigrationApi,
  type MigrationOptions,
  type MigrationStatus,
  type ReconciliationReport,
  type RulesPlanSummary,
} from "./api.js";
import { FileLayout, TemplateLink } from "./TemplateHelp.js";

const money = (text: string): string => formatAmount(BigInt(text) as Minor);
const slug = (label: string): string =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

interface Mapping {
  mode: "existing" | "new";
  key: string;
  provider: string;
  displayName: string;
}

// Migration wizard (route /migration, docs/ux/screens/migration.md): explanation, rules and categories,
// transactions, reconciliation. Files are chosen here and held in the browser only; nothing is written before
// the owner presses a migrate button, and both migrate steps are safe to run again (FR-MIG-05). Error texts
// name the problem class only, never a file name or content.
export function MigrationPage({ csrfToken, api }: { csrfToken: string; api?: MigrationApi }) {
  const { t } = useTranslation();
  const client = useMemo(() => api ?? httpMigrationApi(csrfToken), [api, csrfToken]);
  const [step, setStep] = useState(0);
  const [status, setStatus] = useState<MigrationStatus | null>(null);
  const [options, setOptions] = useState<MigrationOptions | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [errorRows, setErrorRows] = useState<{ file?: string; line: number; code: string }[]>([]);

  const [expenseRules, setExpenseRules] = useState<File | null>(null);
  const [incomeRules, setIncomeRules] = useState<File | null>(null);
  const [mapping, setMapping] = useState<File | null>(null);
  const [sheet, setSheet] = useState<File | null>(null);
  const [plan, setPlan] = useState<RulesPlanSummary | null>(null);
  const [rulesDone, setRulesDone] = useState(false);

  const [preview, setPreview] = useState<HistoryPreview | null>(null);
  const [accountMap, setAccountMap] = useState<Record<string, Mapping>>({});
  const [aliases, setAliases] = useState<Record<string, string>>({});
  const [result, setResult] = useState<HistoryResult | null>(null);

  useEffect(() => {
    client.status().then(setStatus, () => undefined);
    client.options().then(setOptions, () => undefined);
  }, [client]);

  async function guard(work: () => Promise<void>) {
    setBusy(true);
    setErrorKey(null);
    setErrorRows([]);
    try {
      await work();
    } catch (caught) {
      if (caught instanceof MigrationApiError) {
        setErrorRows(caught.rows);
        setErrorKey(
          ["unreadable_rows", "migration_blocked", "account_unusable", "provider_unknown"].includes(
            caught.code,
          )
            ? `migration.error.${caught.code}`
            : "migration.error.failed",
        );
      } else setErrorKey("migration.error.failed");
    } finally {
      setBusy(false);
    }
  }

  const rulesFiles =
    expenseRules !== null && incomeRules !== null && mapping !== null
      ? { expenseRules, incomeRules, mapping, dataSheet: sheet }
      : null;

  const runRules = (mode: "preview" | "apply") =>
    guard(async () => {
      if (rulesFiles === null) return;
      const next = await client.rules(mode, rulesFiles);
      setPlan(next);
      if (mode === "apply") {
        setRulesDone(true);
        setOptions(await client.options());
      }
    });

  const loadPreview = () =>
    guard(async () => {
      if (sheet === null) return;
      const next = await client.historyPreview(sheet);
      setPreview(next);
      setOptions(await client.options());
      setAccountMap((previous) => {
        const out: Record<string, Mapping> = {};
        for (const s of next.sources)
          out[s.label] = previous[s.label] ?? {
            mode: "new",
            key: slug(s.label),
            provider: "",
            displayName: s.label,
          };
        return out;
      });
    });

  const choices = (): Record<string, AccountChoice> | null => {
    if (preview === null) return null;
    const out: Record<string, AccountChoice> = {};
    for (const s of preview.sources) {
      const m = accountMap[s.label];
      if (m === undefined || m.key === "") return null;
      if (m.mode === "existing") out[s.label] = { accountKey: m.key };
      else {
        if (m.provider === "" || m.displayName.trim() === "") return null;
        out[s.label] = {
          accountKey: m.key,
          create: { provider: m.provider, displayName: m.displayName },
        };
      }
    }
    return out;
  };
  const accountChoices = choices();
  const aliasesDone = preview?.unknownCategories.every((n) => (aliases[n] ?? "") !== "") ?? false;
  const blocking = preview !== null && preview.errors.length > 0;

  const load = () =>
    guard(async () => {
      if (sheet === null || accountChoices === null) return;
      const next = await client.historyLoad({
        sheet,
        accounts: accountChoices,
        categoryAliases: aliases,
      });
      setResult(next);
      setStatus(await client.status());
      setStep(3);
    });

  const last = status?.last ?? null;
  const report: ReconciliationReport | null =
    result?.report.reconciliation ?? last?.report.reconciliation ?? null;

  return (
    <Stack gap="md" data-testid="migration-page">
      <Title order={2}>{t("migration.title")}</Title>
      <Stepper active={step} allowNextStepsSelect={false} aria-label={t("migration.steps.label")}>
        <Stepper.Step label={t("migration.steps.intro")} />
        <Stepper.Step label={t("migration.steps.rules")} />
        <Stepper.Step label={t("migration.steps.transactions")} />
        <Stepper.Step label={t("migration.steps.reconciliation")} />
        <Stepper.Step label={t("migration.steps.compat")} />
      </Stepper>
      {errorKey !== null ? (
        <Alert color="red" role="alert" data-testid="migration-error">
          <Text size="sm">{t(errorKey)}</Text>
          {errorRows.length > 0 ? (
            <Text size="xs">
              {errorRows
                .slice(0, 20)
                .map((r) => `${r.file === undefined ? "" : `${r.file} `}${r.line}: ${r.code}`)
                .join(" · ")}
            </Text>
          ) : null}
        </Alert>
      ) : null}

      {step === 0 ? (
        <Stack gap="sm" data-testid="migration-intro">
          <Text>{t("migration.intro.what")}</Text>
          <Text>{t("migration.intro.asIs")}</Text>
          <Text>{t("migration.intro.approved")}</Text>
          <Text>{t("migration.intro.rerun")}</Text>
          <Text fw={600}>{t("migration.intro.bring")}</Text>
          <ul>
            <li>
              {t("migration.intro.fileExpense")} <TemplateLink file="expense" />
            </li>
            <li>
              {t("migration.intro.fileIncome")} <TemplateLink file="income" />
            </li>
            <li>
              {t("migration.intro.fileMapping")} <TemplateLink file="mapping" />
            </li>
            <li>
              {t("migration.intro.fileSheet")} <TemplateLink file="sheet" />
            </li>
          </ul>
          <Text size="sm">{t("migration.template.note")}</Text>
          {last !== null ? (
            <Alert color="blue" data-testid="migration-already">
              {t("migration.already", {
                added: last.rowsAdded,
                duplicate: last.rowsDuplicate,
                matches: t(last.report.reconciliation.matches ? "migration.yes" : "migration.no"),
              })}
            </Alert>
          ) : null}
          <Group>
            <Button onClick={() => setStep(1)} data-testid="migration-start">
              {t(last === null ? "migration.start" : "migration.runAgain")}
            </Button>
            {last !== null ? (
              <Button variant="default" onClick={() => setStep(3)}>
                {t("migration.showReport")}
              </Button>
            ) : null}
          </Group>
        </Stack>
      ) : null}

      {step === 1 ? (
        <Stack gap="sm" data-testid="migration-rules-step">
          <FileInput
            label={t("migration.file.expense")}
            description={
              <>
                {t("migration.fileHint.rules")} <TemplateLink file="expense" />
              </>
            }
            value={expenseRules}
            onChange={setExpenseRules}
            accept=".csv,.xlsx"
            data-testid="migration-file-expense"
          />
          <FileLayout file="expense" />
          <FileInput
            label={t("migration.file.income")}
            description={
              <>
                {t("migration.fileHint.rules")} <TemplateLink file="income" />
              </>
            }
            value={incomeRules}
            onChange={setIncomeRules}
            accept=".csv,.xlsx"
            data-testid="migration-file-income"
          />
          <FileLayout file="income" />
          <FileInput
            label={t("migration.file.mapping")}
            description={
              <>
                {t("migration.fileHint.mapping")} <TemplateLink file="mapping" />
              </>
            }
            value={mapping}
            onChange={setMapping}
            accept=".csv,.xlsx"
            data-testid="migration-file-mapping"
          />
          <FileLayout file="mapping" />
          <FileInput
            label={t("migration.file.sheetOptional")}
            description={
              <>
                {t("migration.fileHint.sheetOptional", { step: t("migration.steps.transactions") })}{" "}
                <TemplateLink file="sheet" />
              </>
            }
            value={sheet}
            onChange={setSheet}
            accept=".csv,.xlsx"
            data-testid="migration-file-sheet-rules"
          />
          <FileLayout file="sheet" open={false} />
          <Group>
            <Button
              variant="default"
              disabled={rulesFiles === null || busy}
              loading={busy}
              onClick={() => void runRules("preview")}
              data-testid="migration-rules-preview"
            >
              {t("migration.rules.preview")}
            </Button>
            <Button
              disabled={plan === null || plan.issues.length > 0 || busy || rulesDone}
              onClick={() => void runRules("apply")}
              data-testid="migration-rules-apply"
            >
              {t("migration.rules.apply")}
            </Button>
          </Group>
          {plan !== null ? <RulesSummary plan={plan} done={rulesDone} /> : null}
          <Group>
            <Button variant="default" onClick={() => setStep(0)}>
              {t("migration.back")}
            </Button>
            <Button onClick={() => setStep(2)} data-testid="migration-to-transactions">
              {t(rulesDone ? "migration.continue" : "migration.skipRules")}
            </Button>
          </Group>
        </Stack>
      ) : null}

      {step === 2 ? (
        <Stack gap="sm" data-testid="migration-transactions-step">
          <FileInput
            label={t("migration.file.sheet")}
            description={
              <>
                {t("migration.fileHint.sheet")} <TemplateLink file="sheet" />
              </>
            }
            value={sheet}
            onChange={(file) => {
              setSheet(file);
              setPreview(null);
            }}
            accept=".csv,.xlsx"
            data-testid="migration-file-sheet"
          />
          <FileLayout file="sheet" />
          <Group>
            <Button
              disabled={sheet === null || busy}
              loading={busy && preview === null}
              onClick={() => void loadPreview()}
              data-testid="migration-history-preview"
            >
              {t("migration.history.preview")}
            </Button>
          </Group>
          {preview !== null && options !== null ? (
            <>
              <HistorySummary preview={preview} />
              {preview.unknownCategories.length > 0 ? (
                <Stack gap="xs" data-testid="migration-aliases">
                  <Text fw={600}>{t("migration.aliases.title")}</Text>
                  <Text size="sm">{t("migration.aliases.hint")}</Text>
                  {preview.unknownCategories.map((name) => (
                    <Select
                      key={name}
                      label={name}
                      placeholder={t("migration.aliases.choose")}
                      data={options.categories.map((c) => c.name)}
                      value={aliases[name] ?? null}
                      onChange={(value) => setAliases({ ...aliases, [name]: value ?? "" })}
                      searchable
                    />
                  ))}
                </Stack>
              ) : null}
              <AccountMapping
                preview={preview}
                options={options}
                value={accountMap}
                onChange={setAccountMap}
              />
              {blocking ? <Alert color="yellow">{t("migration.history.errorsNote")}</Alert> : null}
              <Group>
                <Button
                  disabled={accountChoices === null || !aliasesDone || busy}
                  loading={busy}
                  onClick={() => void load()}
                  data-testid="migration-history-load"
                >
                  {t("migration.history.load", { count: preview.rows })}
                </Button>
              </Group>
            </>
          ) : null}
          <Group>
            <Button variant="default" onClick={() => setStep(1)}>
              {t("migration.back")}
            </Button>
          </Group>
        </Stack>
      ) : null}

      {step === 3 ? (
        <Stack gap="sm" data-testid="migration-report-step">
          {result !== null ? (
            <Alert color={result.added === 0 ? "blue" : "green"} data-testid="migration-result">
              {result.added === 0
                ? t("migration.result.already", { count: result.duplicate })
                : t("migration.result.added", {
                    added: result.added,
                    duplicate: result.duplicate,
                    unparseable: result.unparseable,
                  })}
            </Alert>
          ) : null}
          {result !== null && result.report.unparseable.length > 0 ? (
            <Text size="sm" data-testid="migration-unparseable">
              {t("migration.result.unparseable")}{" "}
              {result.report.unparseable.map((u) => `${u.line}: ${u.code}`).join(" · ")}
            </Text>
          ) : null}
          {report === null ? (
            <Text>{t("migration.report.none")}</Text>
          ) : (
            <Reconciliation report={report} />
          )}
          <Group>
            <Button variant="default" onClick={() => setStep(0)}>
              {t("migration.back")}
            </Button>
            <Button onClick={() => setStep(4)} data-testid="migration-to-compat">
              {t("migration.toCompat")}
            </Button>
            <Button component={Link} to="/queue" variant="light">
              {t("migration.toQueue")}
            </Button>
            <Button component={Link} to="/rules" variant="light">
              {t("migration.toRules")}
            </Button>
          </Group>
        </Stack>
      ) : null}
      {step === 4 ? <CompatStep client={client} onBack={() => setStep(3)} /> : null}
    </Stack>
  );
}

// Step 5: the owner-run compatibility check per account (FR-MIG-07) and the acceptance gate. The export is
// sent for a dry run and never stored; only pass/fail and counts come back and are kept.
function CompatStep({ client, onBack }: { client: MigrationApi; onBack: () => void }) {
  const { t } = useTranslation();
  const [checks, setChecks] = useState<CompatChecks | null>(null);
  const [gate, setGate] = useState<Acceptance | null>(null);
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [results, setResults] = useState<Record<string, CompatResult>>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const reload = async () => {
    setChecks(await client.compatChecks());
    setGate(await client.acceptance());
  };
  useEffect(() => {
    reload().catch(() => setFailed("migration.error.failed"));
  }, [client]);

  const work = async (job: () => Promise<void>) => {
    setBusy(true);
    setFailed(null);
    try {
      await job();
      await reload();
    } catch (caught) {
      setFailed(
        caught instanceof MigrationApiError && caught.code === "compat_check_failed"
          ? "migration.compat.blocked"
          : "migration.error.failed",
      );
      await reload().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };

  const accounts = (checks?.providers ?? []).flatMap((p) =>
    p.accounts.map((a) => ({ provider: p.code, ...a })),
  );
  const countsText = (c: CompatResult["counts"]) =>
    t("migration.compat.counts", {
      byId: c.matchedById,
      loose: c.looseA + c.looseB,
      ambiguous: c.ambiguousGroups,
      fresh: c.newInExport,
      missing: c.missingFromExport,
    });

  return (
    <Stack gap="sm" data-testid="migration-compat-step">
      <Text size="sm">{t("migration.compat.intro")}</Text>
      {failed !== null ? (
        <Alert color="red" role="alert" data-testid="migration-compat-error">
          {t(failed)}
        </Alert>
      ) : null}
      {checks !== null && accounts.length === 0 ? <Text>{t("migration.compat.none")}</Text> : null}
      {accounts.map((a) => {
        const result = results[a.key];
        const latest = a.latest;
        return (
          <Stack gap={4} key={a.key} data-testid="migration-compat-account">
            <Group>
              <Text fw={600}>{a.displayName}</Text>
              <Badge
                color={latest === null ? "gray" : latest.passed ? "green" : "red"}
                data-testid="migration-compat-status"
              >
                {t(
                  latest === null
                    ? "migration.compat.notChecked"
                    : latest.passed
                      ? "migration.compat.passed"
                      : "migration.compat.failed",
                )}
              </Badge>
            </Group>
            {latest !== null ? <Text size="sm">{countsText(latest.counts)}</Text> : null}
            {result?.adoptionNeeded === true ? (
              <Text size="sm">{t("migration.compat.adoptionNeeded")}</Text>
            ) : null}
            <Group align="flex-end">
              <FileInput
                label={t("migration.compat.file")}
                value={files[a.key] ?? null}
                onChange={(file) => setFiles({ ...files, [a.key]: file })}
                accept=".csv,.xlsx"
                data-testid="migration-compat-file"
              />
              <Button
                disabled={(files[a.key] ?? null) === null || busy}
                loading={busy}
                onClick={() =>
                  void work(async () => {
                    const file = files[a.key];
                    if (file === null || file === undefined) return;
                    const next = await client.compatCheck(a.provider, a.key, file);
                    setResults({ ...results, [a.key]: next });
                  })
                }
                data-testid="migration-compat-run"
              >
                {t("migration.compat.run")}
              </Button>
            </Group>
          </Stack>
        );
      })}
      {gate !== null && gate.unchecked.length > 0 ? (
        <Text size="sm" data-testid="migration-compat-skipped">
          {t("migration.compat.skipped", {
            names: gate.unchecked.map((u) => u.displayName).join(", "),
          })}
        </Text>
      ) : null}
      {gate !== null && gate.blocking.length > 0 ? (
        <Alert color="yellow" data-testid="migration-compat-blocking">
          {t("migration.compat.blocking", {
            names: gate.blocking.map((u) => u.displayName).join(", "),
          })}
        </Alert>
      ) : null}
      {gate?.accepted != null ? (
        <Alert color="green" data-testid="migration-accepted">
          {t("migration.compat.accepted")}
        </Alert>
      ) : null}
      <Group>
        <Button variant="default" onClick={onBack}>
          {t("migration.back")}
        </Button>
        <Button
          disabled={gate === null || !gate.canAccept || gate.accepted !== null || busy}
          onClick={() => void work(async () => void (await client.accept()))}
          data-testid="migration-accept"
        >
          {t("migration.compat.accept")}
        </Button>
      </Group>
    </Stack>
  );
}

function RulesSummary({ plan, done }: { plan: RulesPlanSummary; done: boolean }) {
  const { t } = useTranslation();
  return (
    <Stack gap="xs" data-testid="migration-rules-summary">
      {done ? <Alert color="green">{t("migration.rules.done")}</Alert> : null}
      <Text size="sm" data-testid="migration-rules-counts">
        {t("migration.rules.counts", {
          expense: plan.counts.rulesRead.expense,
          income: plan.counts.rulesRead.income,
          added: plan.counts.rulesAdded,
          parents: plan.counts.parentsCreated,
          subs: plan.counts.subsCreated,
        })}
      </Text>
      {plan.issues.length > 0 ? (
        <Alert color="red" data-testid="migration-rules-issues">
          <Text size="sm" fw={600}>
            {t("migration.rules.issues")}
          </Text>
          {plan.issues.map((i, n) => (
            <Text size="sm" key={n}>
              {t(`migration.issue.${i.code}`, { defaultValue: i.code })}
              {": "}
              {i.name}
            </Text>
          ))}
        </Alert>
      ) : null}
      {plan.cleanup.length > 0 ? (
        <>
          <Text fw={600}>{t("migration.cleanup.title", { count: plan.cleanup.length })}</Text>
          <Table data-testid="migration-cleanup">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t("migration.cleanup.list")}</Table.Th>
                <Table.Th>{t("migration.cleanup.position")}</Table.Th>
                <Table.Th>{t("migration.cleanup.reason")}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {plan.cleanup.map((c) => (
                <Table.Tr key={`${c.list}-${c.position}`}>
                  <Table.Td>{t(`migration.list.${c.list}`)}</Table.Td>
                  <Table.Td>{c.position}</Table.Td>
                  <Table.Td>
                    {t(`migration.cleanup.code.${c.code}`, { of: c.duplicateOf ?? "" })}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </>
      ) : null}
    </Stack>
  );
}

function HistorySummary({ preview }: { preview: HistoryPreview }) {
  const { t } = useTranslation();
  const outside = Object.values(preview.outsideYear).reduce((a, b) => a + b, 0);
  return (
    <Stack gap={2} data-testid="migration-history-summary">
      <Text size="sm">
        {t("migration.history.counts", {
          rows: preview.rows,
          from: preview.dateMin ?? "",
          to: preview.dateMax ?? "",
        })}
      </Text>
      <Text size="sm">
        {t("migration.history.classes", {
          classified: preview.classified,
          unclassified: preview.unclassified,
          transfers: preview.internalTransfers,
          notes: preview.withNotes,
        })}
      </Text>
      {outside > 0 ? (
        <Text size="sm">{t("migration.history.outside", { count: outside })}</Text>
      ) : null}
      {preview.errors.length > 0 ? (
        <Text size="sm" c="red">
          {t("migration.history.unreadable", { count: preview.errors.length })}{" "}
          {preview.errors
            .slice(0, 20)
            .map((e) => `${e.line}: ${e.code}`)
            .join(" · ")}
        </Text>
      ) : null}
    </Stack>
  );
}

function AccountMapping({
  preview,
  options,
  value,
  onChange,
}: {
  preview: HistoryPreview;
  options: MigrationOptions;
  value: Record<string, Mapping>;
  onChange: (next: Record<string, Mapping>) => void;
}) {
  const { t } = useTranslation();
  const set = (label: string, patch: Partial<Mapping>) =>
    onChange({ ...value, [label]: { ...(value[label] as Mapping), ...patch } });
  return (
    <Stack gap="xs" data-testid="migration-accounts">
      <Text fw={600}>{t("migration.accounts.title")}</Text>
      <Text size="sm">{t("migration.accounts.hint")}</Text>
      {preview.sources.map((s) => {
        const m = value[s.label];
        if (m === undefined) return null;
        return (
          <Group key={s.label} align="flex-end" gap="xs" data-testid="migration-account-row">
            <Stack gap={0} miw={160}>
              <Text size="sm" fw={600}>
                {s.label}
              </Text>
              <Text size="xs" c="dimmed">
                {t("migration.accounts.rows", { count: s.rows })}
              </Text>
            </Stack>
            <Select
              aria-label={t("migration.accounts.mode")}
              data={[
                { value: "new", label: t("migration.accounts.new") },
                { value: "existing", label: t("migration.accounts.existing") },
              ]}
              value={m.mode}
              allowDeselect={false}
              onChange={(mode) =>
                set(s.label, {
                  mode: mode === "existing" ? "existing" : "new",
                  key: mode === "existing" ? "" : slug(s.label),
                })
              }
              w={160}
            />
            {m.mode === "existing" ? (
              <Select
                aria-label={t("migration.accounts.account")}
                placeholder={t("migration.accounts.choose")}
                data={options.accounts.map((a) => ({ value: a.key, label: a.displayName }))}
                value={m.key === "" ? null : m.key}
                onChange={(key) => set(s.label, { key: key ?? "" })}
              />
            ) : (
              <>
                <Select
                  aria-label={t("migration.accounts.provider")}
                  placeholder={t("migration.accounts.provider")}
                  data={options.providers.map((p) => ({
                    value: p.code,
                    label: t(`import.provider.${p.code}`, { defaultValue: p.code }),
                  }))}
                  value={m.provider === "" ? null : m.provider}
                  onChange={(provider) => set(s.label, { provider: provider ?? "" })}
                />
                <TextInput
                  aria-label={t("migration.accounts.name")}
                  placeholder={t("migration.accounts.name")}
                  value={m.displayName}
                  onChange={(event) => set(s.label, { displayName: event.currentTarget.value })}
                />
                <TextInput
                  aria-label={t("migration.accounts.key")}
                  placeholder={t("migration.accounts.key")}
                  description={t("migration.accounts.keyNote")}
                  value={m.key}
                  onChange={(event) =>
                    set(s.label, {
                      key: event.currentTarget.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                    })
                  }
                />
              </>
            )}
          </Group>
        );
      })}
    </Stack>
  );
}

function Reconciliation({ report }: { report: ReconciliationReport }) {
  const { t } = useTranslation();
  const [onlyDifferences, setOnlyDifferences] = useState(true);
  const cells = onlyDifferences ? report.cells.filter((c) => c.difference !== "0") : report.cells;
  const categoryLabel = (c: { category: string; reserved: boolean }) =>
    c.reserved ? t(`migration.reserved.${c.category}`, { defaultValue: c.category }) : c.category;
  return (
    <Stack gap="sm" data-testid="migration-reconciliation">
      <Text size="sm" c="dimmed">
        {t("migration.report.basis")}
      </Text>
      {report.matches && report.differences === 0 ? (
        <Alert color="green" data-testid="migration-matches">
          {t("migration.report.match", { rows: report.sourceRows })}
        </Alert>
      ) : (
        <Alert color="yellow" data-testid="migration-differences">
          <Text size="sm">{t("migration.report.differences", { count: report.differences })}</Text>
          <Text size="sm">
            {t("migration.report.rowCounts", {
              missing: report.missingFromLedger,
              differing: report.differingFromStored,
            })}
          </Text>
          <Text size="sm">{t("migration.report.reasons")}</Text>
        </Alert>
      )}
      <Group>
        <Button
          size="xs"
          variant={onlyDifferences ? "filled" : "default"}
          onClick={() => setOnlyDifferences(true)}
        >
          {t("migration.report.onlyDifferences")}
        </Button>
        <Button
          size="xs"
          variant={onlyDifferences ? "default" : "filled"}
          onClick={() => setOnlyDifferences(false)}
        >
          {t("migration.report.all")}
        </Button>
      </Group>
      <Table data-testid="migration-cells">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t("migration.report.category")}</Table.Th>
            <Table.Th>{t("migration.report.month")}</Table.Th>
            <Table.Th>{t("migration.report.sheet")}</Table.Th>
            <Table.Th>{t("migration.report.cflow")}</Table.Th>
            <Table.Th>{t("migration.report.difference")}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {cells.map((c) => (
            <Table.Tr key={`${c.category}-${c.month}-${String(c.reserved)}`}>
              <Table.Td>{categoryLabel(c)}</Table.Td>
              <Table.Td>{c.month}</Table.Td>
              <Table.Td>{money(c.source)}</Table.Td>
              <Table.Td>{money(c.migrated)}</Table.Td>
              <Table.Td>
                {money(c.difference)}
                {c.difference !== "0" ? (
                  <Badge ms="xs" color="red">
                    {"≠"}
                  </Badge>
                ) : null}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
      <SeparateLines title={t("migration.report.transfers")} lines={report.internalTransfers} />
      <SeparateLines title={t("migration.report.refunds")} lines={report.refunds} />
      <SeparateLines title={t("migration.report.unclassified")} lines={report.unclassified} />
    </Stack>
  );
}

function SeparateLines({
  title,
  lines,
}: {
  title: string;
  lines: ReconciliationReport["refunds"];
}) {
  const { t } = useTranslation();
  if (lines.length === 0) return null;
  return (
    <Stack gap={2}>
      <Text fw={600}>{title}</Text>
      <Table>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t("migration.report.month")}</Table.Th>
            <Table.Th>{t("migration.report.sheet")}</Table.Th>
            <Table.Th>{t("migration.report.cflow")}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {lines.map((l) => (
            <Table.Tr key={l.month}>
              <Table.Td>{l.month}</Table.Td>
              <Table.Td>
                {l.sourceCount}
                {" · "}
                {money(l.sourceTotal)}
              </Table.Td>
              <Table.Td>
                {l.migratedCount}
                {" · "}
                {money(l.migratedTotal)}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Stack>
  );
}
