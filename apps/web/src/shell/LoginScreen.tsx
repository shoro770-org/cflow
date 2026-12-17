import { Button, Center, Paper, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { Language } from "../i18n/index.js";

export function LoginScreen({
  onSwitchLanguage,
}: {
  onSwitchLanguage: (language: Language) => void;
}) {
  const { t, i18n } = useTranslation();
  const next: Language = i18n.language === "en" ? "he" : "en";
  return (
    <Center mih="100vh">
      <Paper withBorder p="xl" maw={420} w="100%">
        <Stack gap="md">
          <Title order={1}>{t("app.name")}</Title>
          <Title order={2}>{t("login.title")}</Title>
          <Text>{t("login.description")}</Text>
          {/* The sign-in link goes live with task F-04 (Google OpenID Connect). */}
          <Button component="a" href="/api/auth/google/start">
            {t("login.button")}
          </Button>
          <Button
            variant="subtle"
            data-testid="language-switch"
            aria-label={t("language.switchLabel")}
            onClick={() => onSwitchLanguage(next)}
          >
            {t("language.nativeName", { lng: next })}
          </Button>
        </Stack>
      </Paper>
    </Center>
  );
}
