import { ActionIcon, Group, SegmentedControl, Text, TextInput } from "@mantine/core";
import { useTranslation } from "react-i18next";
import {
  isIsoDate,
  monthText,
  parseMonthText,
  rangePeriod,
  stepPeriod,
  yearPeriod,
  type Period,
  type PeriodMode,
} from "./period.js";

// Period control of the page header (global-patterns section 2, FR-DASH-02): step by month or year, pick a
// month, a year or a custom range with both ends inclusive. The date basis is named next to it (FR-DASH-08);
// until M5 adds the effective-date basis there is a single, fixed basis: the original date.
export function PeriodSelector({
  period,
  onChange,
}: {
  period: Period;
  onChange: (period: Period) => void;
}) {
  const { t } = useTranslation();
  const stepAllowed = period.mode !== "range";

  const setMode = (mode: string) => {
    const next = mode as PeriodMode;
    if (next === period.mode) return;
    const year = Number(period.from.slice(0, 4));
    if (next === "year") onChange(yearPeriod(year));
    else if (next === "month") onChange(parseMonthText(monthText(period)) ?? period);
    else onChange(rangePeriod(period.from, period.to));
  };

  const setRange = (from: string, to: string) => {
    if (isIsoDate(from) && isIsoDate(to) && from <= to) onChange(rangePeriod(from, to));
  };

  return (
    <Group gap="xs" data-testid="period-selector" wrap="wrap">
      <ActionIcon
        variant="default"
        aria-label={t("period.previous")}
        data-testid="period-previous"
        disabled={!stepAllowed}
        onClick={() => onChange(stepPeriod(period, -1))}
      >
        <span aria-hidden="true">{t("period.previousGlyph")}</span>
      </ActionIcon>
      <ActionIcon
        variant="default"
        aria-label={t("period.next")}
        data-testid="period-next"
        disabled={!stepAllowed}
        onClick={() => onChange(stepPeriod(period, 1))}
      >
        <span aria-hidden="true">{t("period.nextGlyph")}</span>
      </ActionIcon>
      <SegmentedControl
        size="xs"
        data-testid="period-mode"
        aria-label={t("period.mode")}
        value={period.mode}
        onChange={setMode}
        data={[
          { value: "month", label: t("period.month") },
          { value: "year", label: t("period.year") },
          { value: "range", label: t("period.range") },
        ]}
      />
      {period.mode === "month" ? (
        <TextInput
          type="month"
          size="xs"
          aria-label={t("period.month")}
          data-testid="period-month"
          value={monthText(period)}
          onChange={(event) => {
            const next = parseMonthText(event.currentTarget.value);
            if (next !== null) onChange(next);
          }}
        />
      ) : null}
      {period.mode === "year" ? (
        <TextInput
          type="number"
          size="xs"
          w={90}
          aria-label={t("period.year")}
          data-testid="period-year"
          value={period.from.slice(0, 4)}
          onChange={(event) => {
            const year = Number(event.currentTarget.value);
            if (Number.isInteger(year) && year >= 1900 && year <= 2999) onChange(yearPeriod(year));
          }}
        />
      ) : null}
      {period.mode === "range" ? (
        <Group gap={4} wrap="nowrap">
          <TextInput
            type="date"
            size="xs"
            aria-label={t("period.from")}
            data-testid="period-from"
            value={period.from}
            onChange={(event) => setRange(event.currentTarget.value, period.to)}
          />
          <Text size="xs">{t("period.until")}</Text>
          <TextInput
            type="date"
            size="xs"
            aria-label={t("period.to")}
            data-testid="period-to"
            value={period.to}
            onChange={(event) => setRange(period.from, event.currentTarget.value)}
          />
        </Group>
      ) : null}
    </Group>
  );
}

/** The date basis, named in words. Only the original date exists until M5, so it is a fixed label, not a switch. */
export function BasisNote() {
  const { t } = useTranslation();
  return (
    <Text size="sm" data-testid="date-basis">
      {t("period.basisLine", { basis: t("period.basisOriginal") })}
    </Text>
  );
}
