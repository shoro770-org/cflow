import { Alert, Button, Group, Stack, Text } from "@mantine/core";
import { createContext, useContext, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

// Charity tracking is a choice (FR-SET-07, D-139): `ask` until a new user answers. Anything but `on` hides the
// charity screens and figures; the data stays as it is. Unknown (undefined) until the server says who is signed in.
export type CharityTracking = "ask" | "on" | "off";

export const CharityTrackingContext = createContext<CharityTracking | undefined>("on");
export const useCharityTracking = () => useContext(CharityTrackingContext);

/** Saves the choice; the answer is what the server stored, or null when it was not saved. */
export async function saveCharityTracking(
  csrfToken: string,
  choice: "on" | "off",
): Promise<CharityTracking | null> {
  try {
    const response = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "x-csrf-token": csrfToken, "content-type": "application/json" },
      body: JSON.stringify({ charityTracking: choice }),
    });
    if (!response.ok) return null;
    return ((await response.json()) as { charityTracking: CharityTracking }).charityTracking;
  } catch {
    return null;
  }
}

/** The question a new user sees above every screen until they answer. */
export function CharityQuestion({
  csrfToken,
  onAnswer,
}: {
  csrfToken: string;
  onAnswer: (next: CharityTracking) => void;
}) {
  const { t } = useTranslation();
  const tracking = useCharityTracking();
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState<"on" | "off" | null>(null);
  if (tracking !== "ask") return null;
  const answer = async (choice: "on" | "off") => {
    setFailed(false);
    setSaving(choice);
    const saved = await saveCharityTracking(csrfToken, choice);
    setSaving(null);
    if (saved === null) setFailed(true);
    else onAnswer(saved);
  };
  return (
    <Alert mb="md" title={t("charity.choice.title")} data-testid="charity-question">
      <Stack gap="sm">
        <Text size="sm">{t("charity.choice.text")}</Text>
        <Group gap="sm">
          <Button
            size="xs"
            variant="default"
            loading={saving === "on"}
            disabled={saving !== null}
            onClick={() => void answer("on")}
            data-testid="charity-yes"
          >
            {t("charity.choice.yes")}
          </Button>
          <Button
            size="xs"
            variant="default"
            loading={saving === "off"}
            disabled={saving !== null}
            onClick={() => void answer("off")}
            data-testid="charity-no"
          >
            {t("charity.choice.no")}
          </Button>
        </Group>
        {failed ? (
          <Text size="sm" c="red" role="alert">
            {t("charity.choice.failed")}
          </Text>
        ) : null}
      </Stack>
    </Alert>
  );
}

/** What the charity address shows while tracking is not on. */
export function CharityOff() {
  const { t } = useTranslation();
  return (
    <Stack gap="sm" data-testid="charity-off">
      <Text>{t("charity.choice.isOff")}</Text>
      <Button component={Link} to="/settings" variant="default" style={{ alignSelf: "flex-start" }}>
        {t("nav.settings")}
      </Button>
    </Stack>
  );
}
