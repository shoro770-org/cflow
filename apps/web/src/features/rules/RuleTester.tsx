import { Badge, Group, Paper, Stack, Text, TextInput } from "@mantine/core";
import { forwardRef, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { RuleView } from "@cflow/contracts";
import { keywordMatches, normalizeDescription } from "@cflow/domain";
import { useFlagShown } from "../../charity/tracking.js";

// "Check a description" (docs/ux/screens/rules.md section 3, FR-RUL-02): the rules of the shown list that match
// the typed text, in position order, with the domain engine's own matching. The first one whose category is
// active decides; the others are listed greyed with their positions. A rule whose category is cancelled is
// skipped by the engine (ADR 0018), so it never decides here either.
interface Props {
  rules: readonly RuleView[];
  /** Ids of the target categories that are active. */
  activeCategories: ReadonlySet<string>;
}

export const RuleTester = forwardRef<HTMLInputElement, Props>(function RuleTester(
  { rules, activeCategories },
  ref,
) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const matches = useMemo(() => {
    const normalized = normalizeDescription(text);
    if (normalized === "") return [];
    return [...rules]
      .sort((a, b) => a.position - b.position)
      .filter((r) => keywordMatches(normalized, normalizeDescription(r.keyword), r.wholeWord));
  }, [rules, text]);
  const first = matches.find((r) => activeCategories.has(r.targetCategoryId));
  const others = matches.filter((r) => r !== first);
  const flagShown = useFlagShown();
  const flag = (r: RuleView) => (r.maaserFlag ? t("rules.flag.on") : t("rules.flag.off"));

  return (
    <Paper withBorder p="sm" data-testid="rules-tester">
      <Stack gap="xs">
        <TextInput
          ref={ref}
          label={t("rules.tester.label")}
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
          dir="auto"
          data-testid="rules-tester-input"
        />
        {text.trim() === "" ? null : first === undefined ? (
          <Text size="sm" data-testid="rules-tester-none">
            {t("rules.tester.none")}
          </Text>
        ) : (
          <Group gap="xs" data-testid="rules-tester-first">
            <Text size="sm" fw={700}>
              {t(flagShown ? "rules.tester.first" : "rules.tester.firstNoFlag", {
                position: first.position,
                keyword: first.keyword,
                category: `${first.targetParentName} › ${first.targetCategoryName}`,
                flag: flag(first),
              })}
            </Text>
            {first.wholeWord ? <Badge variant="light">{t("rules.tag.wholeWord")}</Badge> : null}
          </Group>
        )}
        {others.length === 0 ? null : (
          <Text size="sm" c="dimmed" data-testid="rules-tester-others">
            {t("rules.tester.others", {
              list: others.map((r) => `#${r.position} "${r.keyword}"`).join(" · "),
            })}
          </Text>
        )}
      </Stack>
    </Paper>
  );
});
