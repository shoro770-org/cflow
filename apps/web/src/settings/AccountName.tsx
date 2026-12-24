import { Button, Group, Switch, Text, TextInput } from "@mantine/core";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { accountError } from "./accountError.js";

export interface AccountIdentity {
  id: string;
  name: string;
  active: boolean;
}

// Corrects a mistake in the list of accounts (FR-MGT-07#2): the nickname, and whether the account is in use. There
// is no delete: a switched-off account only stops taking files, its transactions stay.
export function AccountName({
  account,
  csrfToken,
  onChanged,
}: {
  account: AccountIdentity;
  csrfToken: string;
  onChanged: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function change(body: { name: string } | { active: boolean }) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "x-csrf-token": csrfToken, "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) return setError(await accountError(response));
      await onChanged();
      setDraft(null);
    } catch {
      setError("changeFailed");
    } finally {
      setBusy(false);
    }
  }
  const errorText =
    error === null ? null : (
      <span role="alert" data-testid="account-change-error">
        {t([`settings.addAccount.error.${error}`, "settings.addAccount.error.changeFailed"])}
      </span>
    );

  if (draft !== null)
    return (
      <form
        noValidate
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          if (draft.trim() !== "") void change({ name: draft });
        }}
      >
        <Group gap="xs" align="flex-start">
          <TextInput
            aria-label={t("settings.addAccount.name")}
            value={draft}
            maxLength={60}
            dir="auto"
            autoFocus
            error={errorText}
            data-testid="account-name-input"
            onChange={(event) => setDraft(event.currentTarget.value)}
          />
          <Button
            type="submit"
            size="sm"
            loading={busy}
            disabled={draft.trim() === ""}
            data-testid="account-name-save"
          >
            {t("settings.balances.saveName")}
          </Button>
          <Button
            size="sm"
            variant="subtle"
            onClick={() => {
              setDraft(null);
              setError(null);
            }}
          >
            {t("settings.addAccount.close")}
          </Button>
        </Group>
      </form>
    );
  return (
    <>
      <Group gap="xs">
        <Text span dir="auto">
          {account.name}
        </Text>
        <Button
          size="compact-xs"
          variant="subtle"
          aria-label={t("settings.balances.renameOf", { name: account.name })}
          onClick={() => setDraft(account.name)}
          data-testid="account-rename"
        >
          {t("settings.balances.rename")}
        </Button>
        <Switch
          size="xs"
          label={t("settings.balances.inUse")}
          aria-label={t("settings.balances.inUseOf", { name: account.name })}
          checked={account.active}
          disabled={busy}
          onChange={(event) => void change({ active: event.currentTarget.checked })}
          data-testid="account-active"
        />
      </Group>
      {errorText === null ? null : (
        <Text size="sm" c="red">
          {errorText}
        </Text>
      )}
    </>
  );
}
