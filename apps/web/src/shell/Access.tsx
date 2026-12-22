import { Alert, Button, Card, Group, Stack, Text, TextInput, Title } from "@mantine/core";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "../confirm/ConfirmDialog.js";

interface UserItem {
  id: string;
  email: string;
  displayName: string | null;
  active: boolean;
  activeSessions: number;
  isSelf: boolean;
}
interface UserList {
  users: UserItem[];
  /** The operator invites, removes and resets; everyone else sees only themselves (ADR 0023). */
  canManage: boolean;
  maxActive: number;
}
interface BackupState {
  lastDownloadAt: string | null;
  banner: boolean;
}

type UserAction = "signOutAll" | "reset" | "remove";
const USER_ACTIONS: Record<UserAction, { method: string; url: (id: string) => string }> = {
  signOutAll: { method: "POST", url: (id) => `/api/users/${id}/sessions/revoke` },
  reset: { method: "POST", url: (id) => `/api/users/${id}/reset` },
  remove: { method: "DELETE", url: (id) => `/api/users/${id}` },
};

// Whole days, truncated with a bit-or (a day count, not money).
const DAY_MS = 24 * 60 * 60 * 1000;

// User management and the full-copy download (M6-04, M10-06). The server decides everything: this page lists, asks and
// shows the answer. A held sensitive action sends the person to Google to confirm again (ADR 0022).
export function Access({ csrfToken }: { csrfToken: string }) {
  const { t } = useTranslation();
  const [users, setUsers] = useState<UserList | null>(null);
  const [backup, setBackup] = useState<BackupState | null>(null);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);
  const [pending, setPending] = useState<{ kind: UserAction; user: UserItem } | null>(null);

  const load = useCallback(async () => {
    const [u, b] = await Promise.all([fetch("/api/users"), fetch("/api/backup/status")]);
    if (u.ok) setUsers((await u.json()) as UserList);
    if (b.ok) setBackup((await b.json()) as BackupState);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const reconfirm = () => window.location.assign("/api/auth/google/start?reconfirm=1");

  // Sends a change; maps the server's refusal codes to messages.
  async function change(method: string, url: string, body?: unknown) {
    setMessage(null);
    const response = await fetch(url, {
      method,
      headers: {
        "x-csrf-token": csrfToken,
        ...(body ? { "content-type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (response.ok) {
      await load();
      return true;
    }
    const code = ((await response.json().catch(() => ({}))) as { error?: { code?: string } }).error
      ?.code;
    if (code === "reconfirm_required") return reconfirm();
    setMessage(
      code === "allow_list_full"
        ? t("access.users.full", { count: users?.maxActive ?? 0 })
        : code === "already_listed"
          ? t("access.users.exists")
          : code === "invalid_request"
            ? t("access.users.invalid")
            : t("access.users.failed"),
    );
    return false;
  }

  async function download() {
    setMessage(null);
    setCopying(true);
    const response = await fetch("/api/backup/download").finally(() => setCopying(false));
    if (response.status === 403) return reconfirm();
    if (!response.ok) return setMessage(t("access.copy.failed"));
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = "cflow-full-copy.zip";
    link.click();
    URL.revokeObjectURL(url);
    await load();
  }

  const days =
    backup?.lastDownloadAt == null
      ? null
      : Math.max(0, ((Date.now() - new Date(backup.lastDownloadAt).getTime()) / DAY_MS) | 0);

  return (
    <Stack gap="md" data-testid="access">
      {pending ? (
        <ConfirmDialog
          title={t(`access.users.${pending.kind}Title`, {
            name: pending.user.displayName ?? pending.user.email,
          })}
          effect={t(`access.users.${pending.kind}Effect`, { count: pending.user.activeSessions })}
          confirmLabel={t(`access.users.${pending.kind}Confirm`)}
          onCancel={() => setPending(null)}
          onConfirm={() => {
            const { kind, user } = pending;
            setPending(null);
            void change(USER_ACTIONS[kind].method, USER_ACTIONS[kind].url(user.id));
          }}
        />
      ) : null}
      <Title order={2} data-testid="access-title">
        {t("access.title")}
      </Title>
      {message ? (
        <Alert color="red" data-testid="access-message">
          {message}
        </Alert>
      ) : null}
      <Card withBorder data-testid="users-card">
        <Stack gap="sm">
          <Title order={3}>
            {users?.canManage === true ? t("access.users.title") : t("access.users.ownTitle")}
          </Title>
          <Text size="sm">
            {users?.canManage === true
              ? t("access.users.hint", { count: users.maxActive })
              : t("access.users.ownHint")}
          </Text>
          {(users?.users ?? []).map((user) => (
            <Group key={user.id} justify="space-between" data-testid="user-row">
              <Stack gap={0}>
                <Text>
                  {user.displayName ?? user.email}
                  {user.isSelf ? ` (${t("access.users.you")})` : ""}
                  {user.active ? "" : ` - ${t("access.users.inactive")}`}
                </Text>
                {user.active ? (
                  <Text size="xs">
                    {t("access.users.sessions", { count: user.activeSessions })}
                  </Text>
                ) : null}
              </Stack>
              {user.active ? (
                <Group gap="xs">
                  <Button
                    size="xs"
                    variant="default"
                    data-testid="user-sign-out-all"
                    onClick={() => setPending({ kind: "signOutAll", user })}
                  >
                    {t("access.users.signOutAll")}
                  </Button>
                  {users?.canManage === true ? (
                    <Button
                      size="xs"
                      variant="default"
                      data-testid="user-reset"
                      onClick={() => setPending({ kind: "reset", user })}
                    >
                      {t("access.users.reset")}
                    </Button>
                  ) : null}
                  {user.isSelf || users?.canManage !== true ? null : (
                    <Button
                      size="xs"
                      color="red"
                      data-testid="user-remove"
                      onClick={() => setPending({ kind: "remove", user })}
                    >
                      {t("access.users.remove")}
                    </Button>
                  )}
                </Group>
              ) : null}
            </Group>
          ))}
          {users?.canManage === true ? (
            <Group align="flex-end">
              <TextInput
                label={t("access.users.email")}
                value={email}
                onChange={(event) => setEmail(event.currentTarget.value)}
                data-testid="user-email"
                type="email"
              />
              <Button
                data-testid="user-add"
                onClick={() =>
                  void change("POST", "/api/users", { email }).then(
                    (ok) => ok === true && setEmail(""),
                  )
                }
              >
                {t("access.users.add")}
              </Button>
            </Group>
          ) : null}
        </Stack>
      </Card>
      <Card withBorder data-testid="copy-card">
        <Stack gap="sm">
          <Title order={3}>{t("access.copy.title")}</Title>
          <Text size="sm">{t("access.copy.hint")}</Text>
          {backup?.banner ? (
            <Alert color="orange" data-testid="backup-banner">
              {t("access.copy.banner")}
            </Alert>
          ) : null}
          <Text data-testid="copy-age">
            {days === null ? t("access.copy.never") : t("access.copy.age", { count: days })}
          </Text>
          <Group>
            <Button data-testid="copy-download" loading={copying} onClick={() => void download()}>
              {t("access.copy.download")}
            </Button>
          </Group>
        </Stack>
      </Card>
    </Stack>
  );
}
