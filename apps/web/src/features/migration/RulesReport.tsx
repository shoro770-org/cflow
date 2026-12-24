import { Alert, Stack, Table, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { RulesPlanSummary } from "./api.js";
import { groupBy } from "./problems.js";
import { WORDS } from "./templates.js";

// What the preview of the rules step tells about the rules themselves (docs/ux/screens/migration.md, step 2): why
// the order matters, which rules need no migration and why, and what has to be fixed first. A rule is always shown
// by its keyword and its row in the person's file, never by a number alone.

const MAX_RULES = 10;
const LIST_FILES: Readonly<Record<string, string>> = {
  expense: "migration.file.expense",
  income: "migration.file.income",
};

type Rule = RulesPlanSummary["rules"][number];
const ruleKey = (list = "", position = 0): string => `${list}:${String(position)}`;
const rulesOf = (plan: RulesPlanSummary): Map<string, Rule> =>
  new Map(plan.rules.map((r) => [ruleKey(r.list, r.position), r]));

/** Each problem once, with its fix, the categories it concerns and the rules that name them. */
export function PlanIssues({ plan }: { plan: RulesPlanSummary }) {
  const { t } = useTranslation();
  const rules = rulesOf(plan);
  return (
    <Alert color="red" data-testid="migration-rules-issues">
      <Stack gap="sm">
        <Text size="sm" fw={600}>
          {t("migration.rules.issues")}
        </Text>
        {groupBy(plan.issues, (i) => i.code).map(([code, same]) => (
          <Stack gap={4} key={code}>
            <Text size="sm">{t([`migration.issue.${code}`, "migration.issue.other"], WORDS)}</Text>
            {groupBy(same, (i) => i.name).map(([name, of]) => (
              <Stack gap={0} ps="md" key={name} data-testid="migration-issue">
                <Text size="sm" fw={600}>
                  <bdi>{name}</bdi>
                </Text>
                {Object.entries(LIST_FILES).map(([list, label]) => {
                  const named = of.flatMap((i) => {
                    const rule = i.list === list ? rules.get(ruleKey(list, i.position)) : undefined;
                    return rule === undefined ? [] : [rule];
                  });
                  const subs = of.flatMap((i) => i.subs ?? []).filter((s) => s.kind === list);
                  if (named.length + subs.length === 0) return null;
                  const more = named.length - MAX_RULES;
                  return (
                    <Text size="sm" key={list}>
                      {`${t(subs.length > 0 ? `migration.list.${list}` : label)}: `}
                      {subs.length > 0
                        ? subs.map((s) => s.name).join(", ")
                        : named
                            .slice(0, MAX_RULES)
                            .map((r) =>
                              t("migration.rules.at", { line: r.line, keyword: r.keyword }),
                            )
                            .join(", ")}
                      {more > 0 ? ` ${t("migration.rules.more", { more })}` : null}
                    </Text>
                  );
                })}
              </Stack>
            ))}
          </Stack>
        ))}
      </Stack>
    </Alert>
  );
}

/** The rules that need no migration: how many and why, by reason, and then each one. */
export function CleanupReport({ plan }: { plan: RulesPlanSummary }) {
  const { t } = useTranslation();
  const rules = rulesOf(plan);
  return (
    <Stack gap="xs" data-testid="migration-cleanup">
      <Text fw={600}>{t("migration.cleanup.title", { count: plan.cleanup.length })}</Text>
      {groupBy(plan.cleanup, (c) => c.code).map(([code, same]) => (
        <Text size="sm" key={code} data-testid="migration-cleanup-reason">
          {t(`migration.cleanup.why.${code}`, { count: same.length })}
        </Text>
      ))}
      <Table>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t("migration.cleanup.keyword")}</Table.Th>
            <Table.Th>{t("migration.cleanup.category")}</Table.Th>
            <Table.Th>{t("migration.cleanup.place")}</Table.Th>
            <Table.Th>{t("migration.cleanup.reason")}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {plan.cleanup.map((c) => {
            const rule = rules.get(ruleKey(c.list, c.position));
            const first = rules.get(ruleKey(c.list, c.duplicateOf));
            return (
              <Table.Tr key={ruleKey(c.list, c.position)} data-testid="migration-cleanup-row">
                <Table.Td>
                  <bdi>{rule?.keyword}</bdi>
                </Table.Td>
                <Table.Td>
                  <bdi>{rule?.category}</bdi>
                </Table.Td>
                <Table.Td>
                  {t("migration.cleanup.at", {
                    file: t(LIST_FILES[c.list] ?? "migration.file.expense"),
                    line: rule?.line,
                  })}
                </Table.Td>
                <Table.Td>
                  {t(`migration.cleanup.code.${c.code}`, {
                    line: first?.line,
                    keyword: first?.keyword,
                  })}
                </Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </Stack>
  );
}
