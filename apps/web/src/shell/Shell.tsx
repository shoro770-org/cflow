import { AppShell, Badge, Burger, Button, Group, NavLink, Text, Title } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { useTranslation } from "react-i18next";
import { Link, Outlet, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { useCharityTracking } from "../charity/tracking.js";
import type { Language } from "../i18n/index.js";
import { useQueueCount } from "../features/queue/useQueueCount.js";

export function Shell({
  onSwitchLanguage,
  onSignOut,
  displayName,
  notice,
}: {
  onSwitchLanguage: (language: Language) => void;
  onSignOut?: (() => void | Promise<void>) | undefined;
  displayName?: string | null | undefined;
  /** Shown above every screen. */
  notice?: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const next: Language = i18n.language === "en" ? "he" : "en";
  const [navOpen, { toggle, close }] = useDisclosure(false);
  const { pathname } = useLocation();
  const queueCount = useQueueCount(pathname);
  const charity = useCharityTracking() === "on";
  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{ width: 220, breakpoint: "sm", collapsed: { mobile: !navOpen } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group gap="xs">
            <Burger
              opened={navOpen}
              onClick={toggle}
              hiddenFrom="sm"
              size="sm"
              aria-label={t("nav.label")}
              data-testid="nav-burger"
            />
            <Title order={3}>{t("app.name")}</Title>
          </Group>
          <Group gap="xs">
            {displayName ? <Text data-testid="user-name">{displayName}</Text> : null}
            <Button
              variant="subtle"
              data-testid="language-switch"
              aria-label={t("language.switchLabel")}
              onClick={() => onSwitchLanguage(next)}
            >
              {t("language.nativeName", { lng: next })}
            </Button>
            {onSignOut ? (
              <Button variant="subtle" data-testid="sign-out" onClick={() => void onSignOut()}>
                {t("nav.signOut")}
              </Button>
            ) : null}
          </Group>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="md" data-testid="main-nav" aria-label={t("nav.label")}>
        <NavLink
          component={Link}
          to="/"
          label={t("nav.overview")}
          active={pathname === "/"}
          data-testid="nav-overview"
          onClick={close}
        />
        <NavLink
          component={Link}
          to="/transactions"
          label={t("nav.transactions")}
          active={pathname.startsWith("/transactions")}
          data-testid="nav-transactions"
          onClick={close}
        />
        <NavLink
          component={Link}
          to="/queue"
          label={t("nav.queue")}
          active={pathname.startsWith("/queue")}
          data-testid="nav-queue"
          onClick={close}
          rightSection={
            queueCount === null || queueCount === 0 ? null : (
              <Badge size="sm" variant="filled" data-testid="nav-queue-count">
                {queueCount}
              </Badge>
            )
          }
        />
        {charity ? (
          <NavLink
            component={Link}
            to="/charity"
            label={t("nav.charity")}
            active={pathname.startsWith("/charity")}
            data-testid="nav-charity"
            onClick={close}
          />
        ) : null}
        <NavLink
          component={Link}
          to="/categories"
          label={t("nav.categories")}
          active={pathname.startsWith("/categories")}
          data-testid="nav-categories"
          onClick={close}
        />
        <NavLink
          component={Link}
          to="/rules"
          label={t("nav.rules")}
          active={pathname.startsWith("/rules")}
          data-testid="nav-rules"
          onClick={close}
        />
        <NavLink
          component={Link}
          to="/templates"
          label={t("nav.templates")}
          active={pathname.startsWith("/templates")}
          data-testid="nav-templates"
          onClick={close}
        />
        <NavLink
          component={Link}
          to="/settings"
          label={t("nav.settings")}
          active={pathname === "/settings"}
          data-testid="nav-settings"
          onClick={close}
        />
        <NavLink
          component={Link}
          to="/import"
          label={t("nav.import")}
          active={pathname.startsWith("/import")}
          data-testid="nav-import"
          onClick={close}
        />
        <NavLink
          component={Link}
          to="/migration"
          label={t("nav.migration")}
          active={pathname.startsWith("/migration")}
          data-testid="nav-migration"
          onClick={close}
        />
        <NavLink
          component={Link}
          to="/settings/users"
          label={t("nav.access")}
          active={pathname.startsWith("/settings/users")}
          data-testid="nav-access"
          onClick={close}
        />
      </AppShell.Navbar>
      <AppShell.Main>
        {notice}
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}
