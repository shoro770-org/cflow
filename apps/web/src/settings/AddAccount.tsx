import { Alert, Button, Group, Select, Stack, Text, TextInput } from "@mantine/core";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { accountError } from "./accountError.js";

export interface AddedAccount {
  id: string;
  key: string;
  name: string;
  provider: string;
}

/** The error code that belongs to the balance; every other field error is about the nickname. */
const BALANCE = "balance_invalid";
const NICKNAME = ["name_taken", "name_has_number", "name_invalid"];

// Adds an account or card (FR-MGT-07), so a person can start without the legacy sheet. Used on the settings page
// and, with the provider already chosen, on the import screen. The server decides everything, the key included.
export function AddAccount({
  csrfToken,
  provider: fixedProvider,
  onStart,
  onAdded,
  onClose,
}: {
  csrfToken: string;
  provider?: string;
  onStart?: () => void;
  /** `ready`: files of this company can be imported today. */
  onAdded: (account: AddedAccount, ready: boolean) => void;
  /** Shows a button that closes the form without adding anything. */
  onClose?: () => void;
}) {
  const { t } = useTranslation();
  const [providers, setProviders] = useState<{ code: string; ready: boolean }[]>([]);
  const [listFailed, setListFailed] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [balance, setBalance] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const provider = fixedProvider ?? chosen;
  // The import screen offers this form only for a company whose files it can read.
  const ready =
    fixedProvider !== undefined || (providers.find((p) => p.code === provider)?.ready ?? false);

  const loadProviders = useCallback(() => {
    setListFailed(false);
    void fetch("/api/import/options")
      .then(async (response) => {
        if (!response.ok) return setListFailed(true);
        const body = (await response.json()) as { providers: { code: string; ready: boolean }[] };
        setProviders(body.providers);
      })
      .catch(() => setListFailed(true));
  }, []);
  useEffect(() => {
    if (fixedProvider === undefined) loadProviders();
  }, [fixedProvider, loadProviders]);

  const incomplete = provider === null || name.trim() === "";

  async function save(event: FormEvent) {
    event.preventDefault();
    if (incomplete || busy) return;
    setBusy(true);
    setError(null);
    onStart?.();
    try {
      const response = await fetch("/api/accounts", {
        method: "POST",
        headers: { "x-csrf-token": csrfToken, "content-type": "application/json" },
        body: JSON.stringify({
          provider,
          name,
          ...(balance.trim() === "" ? {} : { openingBalance: balance.trim() }),
        }),
      });
      if (!response.ok) return setError(await accountError(response));
      const { account } = (await response.json()) as { account: AddedAccount };
      setName("");
      setBalance("");
      setChosen(null);
      onAdded(account, ready);
    } catch {
      setError("failed");
    } finally {
      setBusy(false);
    }
  }

  // The reason stands at its field, so a screen reader reads both together.
  const errorText =
    error === null ? null : (
      <span role="alert" data-testid="add-account-error">
        {t([`settings.addAccount.error.${error}`, "settings.addAccount.error.failed"])}
      </span>
    );
  const atName = error !== null && NICKNAME.includes(error);
  return (
    <form onSubmit={(event) => void save(event)} noValidate>
      <Stack gap="sm" data-testid="add-account">
        {listFailed ? (
          <Alert color="red" role="alert" data-testid="add-account-list-failed">
            <Group gap="sm">
              <Text size="sm">{t("settings.addAccount.listFailed")}</Text>
              <Button size="xs" variant="default" onClick={loadProviders}>
                {t("settings.addAccount.retry")}
              </Button>
            </Group>
          </Alert>
        ) : null}
        {fixedProvider === undefined ? (
          <Select
            label={t("settings.addAccount.provider")}
            placeholder={t("settings.addAccount.providerPlaceholder")}
            data={providers.map(({ code }) => ({
              value: code,
              label: t(`import.provider.${code}`, { defaultValue: code }),
            }))}
            value={chosen}
            onChange={setChosen}
            data-testid="add-account-provider"
          />
        ) : null}
        {provider !== null && !ready ? (
          <Text size="sm" data-testid="add-account-not-ready">
            {t("settings.addAccount.notReady")}
          </Text>
        ) : null}
        <TextInput
          label={t("settings.addAccount.name")}
          description={t("settings.addAccount.nameHint")}
          value={name}
          maxLength={60}
          dir="auto"
          error={atName ? errorText : null}
          data-testid="add-account-name"
          onChange={(event) => setName(event.currentTarget.value)}
        />
        <TextInput
          label={t("settings.addAccount.balance")}
          description={t("settings.addAccount.balanceHint")}
          value={balance}
          dir="ltr"
          inputMode="decimal"
          error={error === BALANCE ? errorText : null}
          data-testid="add-account-balance"
          onChange={(event) => setBalance(event.currentTarget.value)}
        />
        {error !== null && !atName && error !== BALANCE ? (
          <Alert color="red">{errorText}</Alert>
        ) : null}
        <Group gap="sm">
          <Button type="submit" loading={busy} disabled={incomplete} data-testid="add-account-save">
            {t("settings.addAccount.save")}
          </Button>
          {onClose === undefined ? null : (
            <Button variant="subtle" onClick={onClose} data-testid="add-account-close">
              {t("settings.addAccount.close")}
            </Button>
          )}
          {incomplete ? (
            <Text size="sm" c="dimmed">
              {t(
                fixedProvider === undefined
                  ? "settings.addAccount.needBoth"
                  : "settings.addAccount.needName",
              )}
            </Text>
          ) : null}
        </Group>
      </Stack>
    </form>
  );
}
