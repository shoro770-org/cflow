import { Alert, Button, Group, Select, Stack, Text, TextInput } from "@mantine/core";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

export interface AddedAccount {
  id: string;
  key: string;
  name: string;
  provider: string;
}

// Adds an account or card (FR-MGT-07), so a person can start without the legacy sheet. Used on the settings page
// and, with the provider already chosen, on the import screen. The server decides everything, the key included.
export function AddAccount({
  csrfToken,
  provider: fixedProvider,
  onAdded,
}: {
  csrfToken: string;
  provider?: string;
  onAdded: (account: AddedAccount) => void;
}) {
  const { t } = useTranslation();
  const [providers, setProviders] = useState<string[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [balance, setBalance] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const provider = fixedProvider ?? chosen;

  useEffect(() => {
    if (fixedProvider !== undefined) return;
    void fetch("/api/import/options")
      .then(async (response) => {
        if (!response.ok) return;
        const body = (await response.json()) as { providers: { code: string }[] };
        setProviders(body.providers.map((p) => p.code));
      })
      .catch(() => undefined);
  }, [fixedProvider]);

  async function save() {
    setBusy(true);
    setError(null);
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
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: { code?: string } };
        const code = body.error?.code ?? "";
        const known = ["name_taken", "name_has_number", "invalid_request"].includes(code);
        return setError(t(`settings.addAccount.error.${known ? code : "failed"}`));
      }
      const { account } = (await response.json()) as { account: AddedAccount };
      setName("");
      setBalance("");
      setChosen(null);
      onAdded(account);
    } catch {
      setError(t("settings.addAccount.error.failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Stack gap="sm" data-testid="add-account">
      {fixedProvider === undefined ? (
        <Select
          label={t("settings.addAccount.provider")}
          placeholder={t("settings.addAccount.providerPlaceholder")}
          data={providers.map((code) => ({
            value: code,
            label: t(`import.provider.${code}`, { defaultValue: code }),
          }))}
          value={chosen}
          onChange={setChosen}
          data-testid="add-account-provider"
        />
      ) : null}
      <TextInput
        label={t("settings.addAccount.name")}
        description={t("settings.addAccount.nameHint")}
        value={name}
        maxLength={60}
        data-testid="add-account-name"
        onChange={(event) => setName(event.currentTarget.value)}
      />
      <TextInput
        label={t("settings.addAccount.balance")}
        description={t("settings.addAccount.balanceHint")}
        value={balance}
        placeholder="0.00"
        dir="ltr"
        inputMode="decimal"
        data-testid="add-account-balance"
        onChange={(event) => setBalance(event.currentTarget.value)}
      />
      {error !== null ? (
        <Alert color="red" role="alert" data-testid="add-account-error">
          {error}
        </Alert>
      ) : null}
      <Group gap="sm">
        <Button
          onClick={() => void save()}
          loading={busy}
          disabled={provider === null || name.trim() === ""}
          data-testid="add-account-save"
        >
          {t("settings.addAccount.save")}
        </Button>
        {provider === null || name.trim() === "" ? (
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
  );
}
