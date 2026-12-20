import {
  Alert,
  Anchor,
  Button,
  Group,
  Paper,
  Progress,
  SegmentedControl,
  Skeleton,
  Stack,
  Text,
} from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { CharityDrillFigure } from "@cflow/contracts";
import { Num } from "../dashboard/Num.js";
import { money } from "../dashboard/format.js";
import type { Period } from "../dashboard/period.js";
import { useLoaded } from "../dashboard/useLoaded.js";
import { httpCharityApi, type CharityApi } from "./api.js";
import {
  figuresOf,
  isNegative,
  microText,
  periodLabel,
  periodOfPage,
  progressPercent,
  switchUnit,
  throughOf,
  type CharityPeriod,
  type Unit,
} from "./figures.js";

// Charity widget of the Overview (FR-DASH-07, FR-CHR-04/08/10, D-063, D-108). It shows one whole month or
// calendar year by the original date and ignores the dashboard filters. The big number is what is still to
// donate including the balance carried in; a negative value is an overpayment and is never clamped. Every
// number is the exact server figure formatted, with up to six decimals when the value has them (D-053).
export function CharityWidget({
  api = httpCharityApi,
  period,
  filtered,
}: {
  api?: CharityApi;
  period: Period;
  filtered: boolean;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "en" ? "en" : "he-IL";
  const [unitChoice, setUnitChoice] = useState<Unit | null>(null);
  const page = periodOfPage(period);
  const shown: CharityPeriod = unitChoice === null ? page : switchUnit(page, unitChoice);
  const through = throughOf(shown);
  const loaded = useLoaded((signal) => api.overview(through, signal), through);
  const figures = loaded.data === null ? null : figuresOf(loaded.data, shown);
  const label = periodLabel(shown, locale);
  const rangeNote = period.mode === "range" && unitChoice === null;
  const link = (figure?: CharityDrillFigure) =>
    `/charity?unit=${shown.unit}&p=${shown.key}${figure === undefined ? "" : `&drill=${figure}`}`;
  const owed = figures !== null && !isNegative(figures.closing);
  const percent = figures === null ? null : progressPercent(figures.donated, figures.required);

  return (
    <Paper withBorder p="md" data-testid="charity-widget" aria-busy={loaded.loading}>
      <Stack gap="xs">
        <Group justify="space-between" align="flex-start">
          <Text fw={700}>{t("dash.charity")}</Text>
          <Group gap="xs">
            <SegmentedControl
              size="xs"
              aria-label={t("charity.unit")}
              data-testid="charity-unit"
              value={shown.unit}
              onChange={(unit) => setUnitChoice(unit as Unit)}
              data={[
                { value: "month", label: t("period.month") },
                { value: "year", label: t("period.year") },
              ]}
            />
            <Anchor component={Link} size="sm" to={link()} data-testid="charity-link">
              {t("charity.openLink")}
            </Anchor>
          </Group>
        </Group>
        <Text size="sm" data-testid="charity-period-label">
          {rangeNote
            ? t("charity.periodShownRange", {
                period: label,
                from: period.from,
                to: period.to,
              })
            : t("charity.periodShown", { period: label })}
        </Text>
        {loaded.failed ? (
          <Alert color="red" data-testid="charity-error">
            <Group justify="space-between">
              <Text>{t("charity.unavailable")}</Text>
              <Button size="xs" onClick={loaded.retry}>
                {t("table.retry")}
              </Button>
            </Group>
          </Alert>
        ) : figures === null ? (
          <Skeleton height={90} />
        ) : (
          <Stack gap={4} opacity={loaded.loading ? 0.6 : 1}>
            <Text size="sm" c="dimmed" data-testid="charity-hero-label">
              {owed ? t("charity.toDonate") : t("charity.overpaid")}
            </Text>
            <Text fz={32} fw={700} data-testid="charity-hero-value">
              <Num>{microText(figures.closing)}</Num>
            </Text>
            {BigInt(figures.base) === 0n && BigInt(figures.required) === 0n ? (
              <Text size="sm" data-testid="charity-no-base">
                {t("charity.noBase")}
              </Text>
            ) : null}
            {isNegative(figures.base) ? (
              <Text size="sm" data-testid="charity-negative-base">
                {t("charity.negativeBase")}
              </Text>
            ) : null}
            <Text size="sm" data-testid="charity-period-remaining">
              {t("charity.periodRemaining")}
              {": "}
              <Num>{microText(figures.remaining)}</Num>
            </Text>
            <Text size="sm" data-testid="charity-equation">
              <Anchor component={Link} to={link("flagged_income")} size="sm">
                {t("charity.base")}
              </Anchor>
              {": "}
              <Num>{money(figures.base)}</Num>
              {" · "}
              {t("charity.equation", {
                required: microText(figures.required),
                maaser: microText(figures.maaser),
                extra: microText(figures.extra),
              })}
            </Text>
            <Group gap="xs">
              <Text size="sm" data-testid="charity-donated">
                <Anchor component={Link} to={link("donated")} size="sm">
                  {t("charity.donated")}
                </Anchor>
                {": "}
                <Num>{microText(figures.donated)}</Num>
              </Text>
              {percent === null ? null : (
                <Progress
                  value={percent}
                  w={160}
                  aria-label={t("charity.progress", { percent })}
                  data-testid="charity-progress"
                />
              )}
            </Group>
            {BigInt(figures.carriedIn) !== 0n ? (
              <Text size="sm" data-testid="charity-carried">
                {t("charity.carried")}
                {": "}
                <Num>{microText(figures.carriedIn)}</Num>{" "}
                {isNegative(figures.carriedIn) ? t("charity.overpaidDirection") : t("charity.owed")}
              </Text>
            ) : null}
          </Stack>
        )}
        <Text size="sm" c="dimmed">
          {t("dash.charityBasis")}
          {filtered ? ` ${t("charity.unaffectedByFilters")}` : ""}
        </Text>
      </Stack>
    </Paper>
  );
}
