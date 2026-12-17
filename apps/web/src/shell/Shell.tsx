import { AppShell, Button, Group, NavLink, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { Language } from "../i18n/index.js";

export function Shell({ onSwitchLanguage }: { onSwitchLanguage: (language: Language) => void }) {
  const { t, i18n } = useTranslation();
  const next: Language = i18n.language === "en" ? "he" : "en";
  return (
    <AppShell header={{ height: 56 }} navbar={{ width: 220, breakpoint: "sm" }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Title order={3}>{t("app.name")}</Title>
          <Button
            variant="subtle"
            data-testid="language-switch"
            aria-label={t("language.switchLabel")}
            onClick={() => onSwitchLanguage(next)}
          >
            {t("language.nativeName", { lng: next })}
          </Button>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="md" data-testid="main-nav" aria-label={t("nav.label")}>
        <NavLink href="/" label={t("nav.overview")} active />
      </AppShell.Navbar>
      <AppShell.Main>
        <Stack gap="sm">
          <Title order={2}>{t("overview.title")}</Title>
          <Text c="dimmed">{t("overview.empty")}</Text>
        </Stack>
      </AppShell.Main>
    </AppShell>
  );
}
