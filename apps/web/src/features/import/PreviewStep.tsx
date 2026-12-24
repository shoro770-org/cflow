import { Alert, Anchor, Badge, Button, Group, List, Stack, Table, Tabs, Text } from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { Minor } from "@cflow/domain";
import { Num } from "../../dashboard/Num.js";
import { formatAmount, formatIsoDate } from "../../format/index.js";
import { rangePeriod } from "../../dashboard/period.js";
import { writeState } from "../../dashboard/screenState.js";
import type { AdoptionChoice, Preview } from "./api.js";
import {
  AdoptionPanel,
  NO_DECISIONS,
  resolveDecisions,
  type AdoptionDecisions,
} from "./AdoptionStep.js";

/** The signed amount of a row: a debit shows a minus sign (agorot arrive as a decimal string, never a number). */
export function signedAmount(amountMinor: string, direction: "debit" | "credit"): string {
  const value = BigInt(amountMinor);
  return formatAmount((direction === "debit" ? -value : value) as Minor);
}

export function dateLocale(language: string): string {
  return language === "en" ? "en-GB" : "he-IL";
}

// Step 2: what the commit would do, from the server's preview. Informational lists never block; only a file with
// nothing to add replaces the confirm button with its reason.
export function PreviewStep({
  preview,
  busy,
  onConfirm,
  onCancel,
  onBack,
}: {
  preview: Preview;
  busy: boolean;
  onConfirm: (adoptions: AdoptionChoice[]) => void;
  onCancel: () => void;
  onBack: () => void;
}) {
  const { t, i18n } = useTranslation();
  const locale = dateLocale(i18n.language);
  const { counts, warnings } = preview;
  const [decisions, setDecisions] = useState<AdoptionDecisions>(NO_DECISIONS);
  const { choices, pending, conflict } = resolveDecisions(preview.adoption.groups, decisions);
  const hasMatches = preview.adoption.groups.length > 0;
  const nothingToAdd = counts.new === 0;
  const unreadable = nothingToAdd && counts.duplicate === 0 && counts.unparseable > 0;
  return (
    <Stack gap="md" data-testid="import-preview">
      <Alert color="blue" data-testid="import-preview-banner">
        {t("import.previewBanner")}
      </Alert>
      <Text size="sm">{t("import.tempNotice")}</Text>
      <Group
        gap="sm"
        role="group"
        aria-label={t("import.summary.label")}
        data-testid="import-summary"
      >
        <Badge size="lg" variant="light">
          {t("import.summary.new", { count: counts.new })}
        </Badge>
        <Badge size="lg" variant="light" color="gray">
          {t("import.summary.duplicate", { count: counts.duplicate })}
        </Badge>
        <Badge size="lg" variant="light" color={counts.unparseable > 0 ? "orange" : "gray"}>
          {t("import.summary.unparseable", { count: counts.unparseable })}
        </Badge>
      </Group>

      <Stack gap="xs" data-testid="import-warnings">
        {unreadable ? <Alert color="red">{t("import.warn.allUnparseable")}</Alert> : null}
        {nothingToAdd && !unreadable ? (
          <Alert color="yellow">{t("import.warn.zeroNew")}</Alert>
        ) : null}
        {warnings.severalAccounts ? (
          <Alert color="yellow">
            {t("import.warn.severalAccounts", { count: warnings.severalAccounts.accounts })}
          </Alert>
        ) : null}
        {warnings.inOtherAccount ? (
          <Alert color="yellow">
            {t("import.warn.inOtherAccount", { count: warnings.inOtherAccount.rows })}
          </Alert>
        ) : null}
        {warnings.sameDayOtherBatch ? (
          <Alert color="yellow">
            {t("import.warn.sameDay", { rows: warnings.sameDayOtherBatch.rows })}
          </Alert>
        ) : null}
        {warnings.lateArrival ? (
          <Alert color="yellow">
            {t("import.warn.late", {
              rows: warnings.lateArrival.rows,
              date: formatIsoDate(warnings.lateArrival.latestImportedDate, locale),
            })}
            {warnings.lateArrival.inApprovedMonths > 0
              ? ` ${t("import.warn.lateApproved", { count: warnings.lateArrival.inApprovedMonths })}`
              : ""}
          </Alert>
        ) : null}
        {counts.zeroAmount > 0 ? (
          <Alert color="yellow">{t("import.warn.zeroAmount", { count: counts.zeroAmount })}</Alert>
        ) : null}
        {counts.floatNoiseNormalized > 0 ? (
          <Alert color="yellow">
            {t("import.warn.floatNoise", { count: counts.floatNoiseNormalized })}
          </Alert>
        ) : null}
      </Stack>

      <Tabs
        defaultValue={
          hasMatches
            ? "matches"
            : counts.new > 0 || counts.unparseable === 0
              ? "new"
              : "unparseable"
        }
      >
        <Tabs.List>
          <Tabs.Tab value="new">{t("import.tabs.new")}</Tabs.Tab>
          {hasMatches ? (
            <Tabs.Tab value="matches" data-testid="import-tab-matches">
              {t("import.adoption.tab")}
            </Tabs.Tab>
          ) : null}
          <Tabs.Tab value="duplicate">{t("import.tabs.duplicate")}</Tabs.Tab>
          <Tabs.Tab value="unparseable">{t("import.tabs.unparseable")}</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="new" pt="sm">
          <Stack gap="xs">
            <Text size="sm">
              {t("import.sampleNote", { shown: preview.sample.length, count: counts.new })}
            </Text>
            <Table data-testid="import-new-rows">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t("import.col.line")}</Table.Th>
                  <Table.Th>{t("import.col.date")}</Table.Th>
                  <Table.Th>{t("import.col.description")}</Table.Th>
                  <Table.Th>{t("import.col.amount")}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {preview.sample.map((row) => (
                  <Table.Tr key={row.line}>
                    <Table.Td>
                      <Num>{row.line}</Num>
                    </Table.Td>
                    <Table.Td>{formatIsoDate(row.date, locale)}</Table.Td>
                    <Table.Td dir="auto">{row.description}</Table.Td>
                    <Table.Td>
                      <Num>{signedAmount(row.amountMinor, row.direction)}</Num>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Stack>
        </Tabs.Panel>
        {hasMatches ? (
          <Tabs.Panel value="matches" pt="sm">
            <AdoptionPanel
              adoption={preview.adoption}
              decisions={decisions}
              onChange={setDecisions}
              busy={busy}
            />
          </Tabs.Panel>
        ) : null}
        <Tabs.Panel value="duplicate" pt="sm">
          <Stack gap="xs">
            <Text size="sm">{t("import.dup.statement")}</Text>
            <DuplicateTable duplicates={preview.duplicates} />
          </Stack>
        </Tabs.Panel>
        <Tabs.Panel value="unparseable" pt="sm">
          <Stack gap="xs">
            <Text size="sm">{t("import.unparsed.statement")}</Text>
            <UnparseableTable rows={preview.unparseable} />
          </Stack>
        </Tabs.Panel>
      </Tabs>

      {preview.groups.length > 0 ? (
        <Stack gap={4} data-testid="import-groups">
          <Text fw={600}>{t("import.warn.groups")}</Text>
          <Text size="sm">{t("import.warn.groupsNote")}</Text>
          <List size="sm">
            {preview.groups.map((g) => (
              <List.Item key={g.line}>
                <span dir="auto">
                  {t("import.warn.groupRow", {
                    description: g.description,
                    inFile: g.inFile,
                    inLedger: g.inLedger,
                    toAdd: g.toAdd,
                  })}
                </span>
              </List.Item>
            ))}
          </List>
        </Stack>
      ) : null}

      {preview.changedRows.length > 0 ? (
        <Stack gap={4} data-testid="import-changed-rows">
          <Text fw={600}>{t("import.preview.changedRows.title")}</Text>
          <List size="sm">
            {preview.changedRows.map((row) => (
              <List.Item key={row.line}>
                {t(`import.preview.changedRows.${row.reason}`, { line: row.line })}
              </List.Item>
            ))}
          </List>
        </Stack>
      ) : null}

      <Group justify="space-between">
        <Group gap="xs">
          <Button variant="default" onClick={onCancel} disabled={busy} data-testid="import-cancel">
            {t("import.cancel")}
          </Button>
          <Button variant="subtle" onClick={onBack} disabled={busy} data-testid="import-back">
            {t("import.back")}
          </Button>
        </Group>
        <Button
          onClick={() => onConfirm(choices)}
          loading={busy}
          disabled={nothingToAdd || pending || conflict}
          data-testid="import-confirm"
        >
          {unreadable
            ? t("import.cannot")
            : nothingToAdd
              ? t("import.confirmDisabledNone")
              : choices.length > 0
                ? t("import.confirmWithMatches", {
                    new: counts.new - choices.length,
                    matched: choices.length,
                  })
                : t("import.confirm", { count: counts.new })}
        </Button>
      </Group>
    </Stack>
  );
}

// The whole ledger: a duplicate's date is not in the preview, so its link filters by ID over every date.
const ALL_DATES = { from: "1900-01-01", to: "9999-12-31" };

/**
 * The Transactions screen showing only the existing transaction with this ID (FR-IMP-06, TC-E2E-003). The link
 * opens a new tab, so following it from the preview does not leave the page and discard the held file.
 */
export function existingLink(existingId: string): string {
  return `/transactions?${writeState({
    period: rangePeriod(ALL_DATES.from, ALL_DATES.to),
    filters: { id: { column: "id", op: "contains", value: existingId } },
  }).toString()}`;
}

export function DuplicateTable({ duplicates }: { duplicates: Preview["duplicates"] }) {
  const { t } = useTranslation();
  if (duplicates.length === 0) return <Text size="sm">{t("import.none")}</Text>;
  return (
    <Table data-testid="import-duplicates">
      <Table.Thead>
        <Table.Tr>
          <Table.Th>{t("import.col.line")}</Table.Th>
          <Table.Th>{t("import.col.existing")}</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {duplicates.map((d) => (
          <Table.Tr key={d.line}>
            <Table.Td>
              <Num>{d.line}</Num>
            </Table.Td>
            <Table.Td>
              <Anchor
                component={Link}
                to={existingLink(d.existingId)}
                title={t("import.dup.open")}
                target="_blank"
                rel="noopener"
                data-testid="import-duplicate-link"
              >
                <Num>{d.existingId}</Num>
              </Anchor>
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}

export function UnparseableTable({ rows }: { rows: Preview["unparseable"] }) {
  const { t } = useTranslation();
  if (rows.length === 0) return <Text size="sm">{t("import.unparsed.empty")}</Text>;
  return (
    <Table data-testid="import-unparseable">
      <Table.Thead>
        <Table.Tr>
          <Table.Th>{t("import.col.line")}</Table.Th>
          <Table.Th>{t("import.col.reason")}</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {rows.map((r) => (
          <Table.Tr key={r.line}>
            <Table.Td>
              <Num>{r.line}</Num>
            </Table.Td>
            <Table.Td>{t(`import.rowError.${r.code}`, { defaultValue: r.code })}</Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}
