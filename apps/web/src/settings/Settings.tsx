import {
  Alert,
  Card,
  Radio,
  Select,
  Stack,
  Switch,
  Table,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  DIRECTION_SETTINGS,
  isLanguage,
  type DirectionSetting,
  type Language,
} from "../i18n/index.js";
import {
  saveCharityTracking,
  useCharityTracking,
  useIncomeCounts,
  type CharityTracking,
} from "../charity/tracking.js";
import { AccountName } from "./AccountName.js";
import { AddAccount } from "./AddAccount.js";
import { ExtraPercentage } from "./ExtraPercentage.js";

interface AccountItem {
  id: string;
  name: string;
  providerCode: string;
  provider: string;
  active: boolean;
  openingBalance: string;
  changedAt: string | null;
}

export interface AppliedSettings {
  language: Language;
  direction: DirectionSetting;
}

// The settings page (M6-03): language and direction, and the optional account opening balances. The server
// validates and audits every change; this page sends the value and shows the answer. Each section saves on its
// own, as soon as the value changes (settings screen, section 1).
export function Settings({
  csrfToken,
  onApply,
  onCharity,
}: {
  csrfToken: string;
  onCharity: (next: CharityTracking) => void;
  onApply: (next: AppliedSettings) => void;
}) {
  const { t } = useTranslation();
  const charity = useCharityTracking();
  const incomeCounts = useIncomeCounts();
  const [savingCharity, setSavingCharity] = useState(false);
  const [language, setLanguage] = useState<Language>("he");
  const [direction, setDirection] = useState<DirectionSetting>("auto");
  const [accounts, setAccounts] = useState<AccountItem[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<Record<string, string>>({});

  const note = (key: string, text: string | null) =>
    setMessages((current) => {
      const rest = Object.fromEntries(Object.entries(current).filter(([k]) => k !== key));
      return text === null ? rest : { ...rest, [key]: text };
    });

  const load = useCallback(async () => {
    const [s, a] = await Promise.all([fetch("/api/settings"), fetch("/api/accounts")]).catch(() => [
      null,
      null,
    ]);
    if (s === null || a === null) return;
    if (s.ok) {
      const stored = (await s.json()) as { language: string; direction: DirectionSetting };
      if (isLanguage(stored.language)) setLanguage(stored.language);
      setDirection(stored.direction);
    }
    if (a.ok) setAccounts(((await a.json()) as { accounts: AccountItem[] }).accounts);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const send = (method: string, url: string, body: unknown) =>
    fetch(url, {
      method,
      headers: { "x-csrf-token": csrfToken, "content-type": "application/json" },
      body: JSON.stringify(body),
    });

  async function saveSettings(next: AppliedSettings) {
    note("language", null);
    const response = await send("PATCH", "/api/settings", next);
    if (!response.ok) return note("language", t("settings.language.failed"));
    setLanguage(next.language);
    setDirection(next.direction);
    onApply(next);
    note("language", t("settings.language.saved"));
  }

  async function saveBalance(account: AccountItem) {
    const draft = drafts[account.id];
    if (draft === undefined || draft.trim() === account.openingBalance) return;
    note(account.id, null);
    const response = await send("PUT", `/api/accounts/${account.id}/opening-balance`, {
      openingBalance: draft.trim(),
    });
    if (response.status === 400) return note(account.id, t("settings.balances.invalid"));
    if (!response.ok) return note(account.id, t("settings.balances.failed"));
    setDrafts((current) => {
      return Object.fromEntries(Object.entries(current).filter(([k]) => k !== account.id));
    });
    await load();
    note(account.id, t("settings.balances.saved"));
  }

  return (
    <Stack gap="md" data-testid="settings">
      <Title order={2}>{t("settings.title")}</Title>
      <Card withBorder data-testid="language-card">
        <Stack gap="sm">
          <Title order={3}>{t("settings.language.title")}</Title>
          <Select
            label={t("settings.language.label")}
            data={[
              { value: "he", label: t("settings.language.he") },
              { value: "en", label: t("settings.language.en") },
            ]}
            value={language}
            allowDeselect={false}
            data-testid="setting-language"
            onChange={(value) => {
              if (isLanguage(value)) void saveSettings({ language: value, direction });
            }}
          />
          <Radio.Group
            label={t("settings.language.directionLabel")}
            value={direction}
            onChange={(value) =>
              void saveSettings({ language, direction: value as DirectionSetting })
            }
          >
            <Stack gap="xs" mt="xs">
              {DIRECTION_SETTINGS.map((option) => (
                <Radio
                  key={option}
                  value={option}
                  label={t(`settings.language.${option}`)}
                  data-testid={`setting-direction-${option}`}
                />
              ))}
            </Stack>
          </Radio.Group>
          {messages.language ? (
            <Text data-testid="language-message">{messages.language}</Text>
          ) : null}
        </Stack>
      </Card>
      <Card withBorder data-testid="charity-card">
        <Stack gap="sm">
          <Title order={3}>{t("settings.charityTracking.title")}</Title>
          <Switch
            label={t("settings.charityTracking.label")}
            description={t(
              incomeCounts ? "settings.charityTracking.hintAll" : "settings.charityTracking.hint",
            )}
            checked={charity === "on"}
            disabled={charity === undefined || savingCharity}
            data-testid="setting-charity"
            onChange={(event) => {
              const choice = event.currentTarget.checked ? "on" : "off";
              note("charity", t("settings.charityTracking.saving"));
              setSavingCharity(true);
              void saveCharityTracking(csrfToken, choice).then((saved) => {
                setSavingCharity(false);
                if (saved === null) return note("charity", t("charity.choice.failed"));
                onCharity(saved);
                note(
                  "charity",
                  t(
                    saved === "off"
                      ? "settings.balances.saved"
                      : incomeCounts
                        ? "settings.charityTracking.switchedOnAll"
                        : "settings.charityTracking.switchedOn",
                  ),
                );
              });
            }}
          />
          {messages.charity ? (
            <Text role="status" data-testid="charity-message">
              {messages.charity}
            </Text>
          ) : null}
        </Stack>
      </Card>
      {charity === "on" ? <ExtraPercentage csrfToken={csrfToken} /> : null}
      <Card withBorder data-testid="add-account-card">
        <Stack gap="sm">
          <Title order={3}>{t("settings.addAccount.title")}</Title>
          <AddAccount
            csrfToken={csrfToken}
            onStart={() => note("added", null)}
            onAdded={(account, ready) => {
              note(
                "added",
                t(ready ? "settings.addAccount.added" : "settings.addAccount.addedLater", {
                  name: account.name,
                }),
              );
              void load();
            }}
          />
          {messages.added ? (
            <Text role="status" data-testid="add-account-message">
              {messages.added}
            </Text>
          ) : null}
        </Stack>
      </Card>
      <Card withBorder data-testid="balances-card">
        <Stack gap="sm">
          <Title order={3}>{t("settings.balances.title")}</Title>
          <Text size="sm">{t("settings.balances.hint")}</Text>
          {accounts !== null && accounts.length === 0 ? (
            <Text data-testid="balances-empty">{t("settings.balances.empty")}</Text>
          ) : (
            <Table>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t("settings.balances.account")}</Table.Th>
                  <Table.Th>{t("settings.balances.provider")}</Table.Th>
                  <Table.Th>{t("settings.balances.balance")}</Table.Th>
                  <Table.Th>{t("settings.balances.changed")}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {(accounts ?? []).map((account) => (
                  <Table.Tr key={account.id} data-testid="balance-row">
                    <Table.Td>
                      <AccountName account={account} csrfToken={csrfToken} onChanged={load} />
                    </Table.Td>
                    <Table.Td>
                      {t(`import.provider.${account.providerCode}`, {
                        defaultValue: account.provider,
                      })}
                    </Table.Td>
                    <Table.Td>
                      <TextInput
                        aria-label={t("settings.balances.balance")}
                        value={drafts[account.id] ?? account.openingBalance}
                        data-testid="balance-input"
                        dir="ltr"
                        onChange={(event) => {
                          const value = event.currentTarget.value;
                          setDrafts((current) => ({ ...current, [account.id]: value }));
                        }}
                        onBlur={() => void saveBalance(account)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") void saveBalance(account);
                        }}
                      />
                      {messages[account.id] ? (
                        <Alert p="xs" data-testid="balance-message">
                          {messages[account.id]}
                        </Alert>
                      ) : null}
                    </Table.Td>
                    <Table.Td>
                      {account.changedAt === null
                        ? t("settings.balances.never")
                        : new Date(account.changedAt).toLocaleDateString(undefined, {
                            timeZone: "UTC",
                          })}
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
        </Stack>
      </Card>
    </Stack>
  );
}
