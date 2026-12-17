import { Alert, Button, Center, Paper, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { Language } from "../i18n/index.js";

export function LoginScreen({
  onSwitchLanguage,
}: {
  onSwitchLanguage: (language: Language) => void;
}) {
  const { t, i18n } = useTranslation();
  const error = new URLSearchParams(window.location.search).get("error");
  const message =
    error === "not_allowed" ? t("login.notAllowed") : error === "failed" ? t("login.failed") : null;
  const next: Language = i18n.language === "en" ? "he" : "en";
  return (
    <Center mih="100vh">
      <Paper withBorder p="xl" maw={420} w="100%">
        <Stack gap="md">
          <Title order={1}>{t("app.name")}</Title>
          <Title order={2}>{t("login.title")}</Title>
          <Text>{t("login.description")}</Text>
          {message ? (
            <Alert color="red" data-testid="login-error">
              {message}
            </Alert>
          ) : null}
          <Button component="a" href="/api/auth/google/start" data-testid="sign-in">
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
