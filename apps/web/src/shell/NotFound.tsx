import { Anchor, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

export function NotFound() {
  const { t } = useTranslation();
  return (
    <div data-testid="not-found">
      <Title order={2}>{t("error.notFound")}</Title>
      <Text mt="sm">
        <Anchor component={Link} to="/">
          {t("nav.overview")}
        </Anchor>
      </Text>
    </div>
  );
}
