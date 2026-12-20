import {
  ActionIcon,
  Alert,
  Anchor,
  Button,
  Collapse,
  Group,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Skeleton,
  Stack,
  Table,
  Text,
  Title,
  UnstyledButton,
} from "@mantine/core";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { CHARITY_DRILL_FIGURES, type CharityDrillFigure } from "@cflow/contracts";
import { Num } from "../dashboard/Num.js";
import { money } from "../dashboard/format.js";
import { currentMonth } from "../dashboard/period.js";
import { useLoaded } from "../dashboard/useLoaded.js";
import { BasisNote } from "../dashboard/PeriodSelector.js";
import { httpCharityApi, type CharityApi } from "./api.js";
import { DrillPanel } from "./DrillPanel.js";
import {
  figuresOf,
  isNegative,
  microText,
  periodLabel,
  progressPercent,
  stepCharity,
  switchUnit,
  throughOf,
  type CharityPeriod,
  type Unit,
} from "./figures.js";
import { percentText } from "./percent.js";

// Charity screen (route /charity, FR-CHR-04/08/09/10, FR-DASH-07): the hero of what is still to donate with
// the carried balance, the period cards, a table by period with the exact running balance, and the rows
// behind a figure. Period, unit and the open drill-down live in the URL. The extra percentage and the opening
// balance are read-only here (editing is M6-03). All figures come from the server in exact integers.
function readPeriod(params: URLSearchParams): CharityPeriod {
  const unit: Unit = params.get("unit") === "month" ? "month" : "year";
  const key = params.get("p") ?? "";
  const valid = unit === "year" ? /^\d{4}$/.test(key) : /^\d{4}-(0[1-9]|1[0-2])$/.test(key);
  if (valid) return { unit, key };
  const now = currentMonth().from.slice(0, 7);
  return unit === "year" ? { unit, key: now.slice(0, 4) } : { unit, key: now };
}

export function Charity({ api = httpCharityApi }: { api?: CharityApi }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "en" ? "en" : "he-IL";
  const [params, setParams] = useSearchParams();
  const period = readPeriod(params);
  const drillParam = params.get("drill");
  const drill = CHARITY_DRILL_FIGURES.find((f) => f === drillParam) ?? null;
  const [explainer, setExplainer] = useState(false);
  const through = throughOf(period);
  const loaded = useLoaded((signal) => api.overview(through, signal), through);
  const data = loaded.data;
  const figures = data === null ? null : figuresOf(data, period);

  const update = (next: CharityPeriod, nextDrill: CharityDrillFigure | null) => {
    const out = new URLSearchParams({ unit: next.unit, p: next.key });
    if (nextDrill !== null) out.set("drill", nextDrill);
    setParams(out, { replace: true });
  };
  const open = (figure: CharityDrillFigure) => update(period, figure);

  const owed = figures !== null && !isNegative(figures.closing);
  const percent = figures === null ? null : progressPercent(figures.donated, figures.required);
  const rows =
    data === null
      ? []
      : period.unit === "year"
        ? data.years.map((y) => ({ key: y.year, f: y }))
        : data.months
            .filter((m) => m.month.startsWith(period.key.slice(0, 4)))
            .map((m) => ({ key: m.month, f: m }));

  return (
    <Stack gap="md" data-testid="charity">
      <Title order={2} data-testid="charity-title">
        {t("charity.title")}
      </Title>
      <Group gap="xs" wrap="wrap">
        <ActionIcon
          variant="default"
          aria-label={t("period.previous")}
          data-testid="charity-previous"
          onClick={() => update(stepCharity(period, -1), drill)}
        >
          <span aria-hidden="true">{t("period.previousGlyph")}</span>
        </ActionIcon>
        <ActionIcon
          variant="default"
          aria-label={t("period.next")}
          data-testid="charity-next"
          onClick={() => update(stepCharity(period, 1), drill)}
        >
          <span aria-hidden="true">{t("period.nextGlyph")}</span>
        </ActionIcon>
        <SegmentedControl
          size="xs"
          aria-label={t("charity.unit")}
          data-testid="charity-unit"
          value={period.unit}
          onChange={(unit) => update(switchUnit(period, unit as Unit), drill)}
          data={[
            { value: "year", label: t("period.year") },
            { value: "month", label: t("period.month") },
          ]}
        />
        <Text fw={700} data-testid="charity-period">
          {periodLabel(period, locale)}
        </Text>
      </Group>
      <BasisNote />
      <Text size="sm" c="dimmed">
        {t("dash.charityBasis")} {t("charity.noManual")}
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
      ) : null}

      {figures === null || data === null ? (
        loaded.failed ? null : (
          <Skeleton height={160} />
        )
      ) : (
        <Stack gap="md" opacity={loaded.loading ? 0.6 : 1}>
          <Paper withBorder p="md" data-testid="charity-hero">
            <Stack gap={4}>
              <Text size="sm" c="dimmed" data-testid="charity-hero-label">
                {owed ? t("charity.toDonate") : t("charity.overpaid")}
              </Text>
              <Text fz={36} fw={700} data-testid="charity-hero-value">
                <Num>{microText(figures.closing)}</Num>
              </Text>
              <Text size="sm" data-testid="charity-hero-direction">
                {t("charity.closingDirection", {
                  direction: owed ? t("charity.owed") : t("charity.overpaidDirection"),
                })}
              </Text>
              <Text size="sm" data-testid="charity-period-remaining">
                {t("charity.periodRemaining")}
                {": "}
                <Num>{microText(figures.remaining)}</Num>
              </Text>
              {BigInt(data.openingBalanceMinor) !== 0n ? (
                <Text size="sm" data-testid="charity-opening">
                  {t("charity.opening", { amount: money(data.openingBalanceMinor) })}
                </Text>
              ) : null}
              {isNegative(figures.base) ? (
                <Text size="sm" data-testid="charity-negative-base">
                  {t("charity.negativeBase")}
                </Text>
              ) : BigInt(figures.base) === 0n ? (
                <Text size="sm" data-testid="charity-no-base">
                  {t("charity.noBase")}
                </Text>
              ) : null}
              {percent === null ? null : (
                <Text size="sm" data-testid="charity-progress">
                  {t("charity.progress", { percent })}
                </Text>
              )}
            </Stack>
          </Paper>

          <SimpleGrid cols={{ base: 1, sm: 3, lg: 6 }}>
            <Card
              id="base"
              label={t("charity.base")}
              value={money(figures.base)}
              onOpen={() => open("flagged_income")}
            />
            <Card id="maaser" label={t("charity.maaser")} value={microText(figures.maaser)} />
            <Card
              id="extra"
              label={t("charity.extra", { percent: percentText(data.extraHundredths) })}
              value={microText(figures.extra)}
            />
            <Card id="required" label={t("charity.required")} value={microText(figures.required)} />
            <Card
              id="donated"
              label={t("charity.donated")}
              value={microText(figures.donated)}
              onOpen={() => open("donated")}
            />
            <Card id="carried" label={t("charity.carried")} value={microText(figures.carriedIn)} />
          </SimpleGrid>

          <Anchor
            component="button"
            type="button"
            size="sm"
            onClick={() => setExplainer(!explainer)}
          >
            {t("charity.explainerTitle")}
          </Anchor>
          <Collapse in={explainer}>
            <Text size="sm" data-testid="charity-explainer">
              {t("charity.explainer")}
            </Text>
          </Collapse>

          {drill === null ? null : (
            <DrillPanel
              api={api}
              period={period.key}
              figure={drill}
              onFigure={(figure) => update(period, figure)}
            />
          )}

          <Table data-testid="charity-table" aria-label={t("charity.tableTitle")}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t("charity.colPeriod")}</Table.Th>
                <Table.Th>{t("charity.base")}</Table.Th>
                <Table.Th>{t("charity.colRequired")}</Table.Th>
                <Table.Th>{t("charity.donated")}</Table.Th>
                <Table.Th>{t("charity.colRemaining")}</Table.Th>
                <Table.Th>{t("charity.colClosing")}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map(({ key, f }) => (
                <Table.Tr key={key} data-testid={`charity-row-${key}`}>
                  <Table.Td>{key}</Table.Td>
                  <Table.Td>
                    <Num>{money(f.base)}</Num>
                  </Table.Td>
                  <Table.Td>
                    <Num>{microText(f.required)}</Num>
                  </Table.Td>
                  <Table.Td>
                    <Num>{microText(f.donated)}</Num>
                  </Table.Td>
                  <Table.Td>
                    <Num>{microText(f.remaining)}</Num>
                  </Table.Td>
                  <Table.Td>
                    <Num>{microText(f.closing)}</Num>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Stack>
      )}
    </Stack>
  );
}

function Card({
  id,
  label,
  value,
  onOpen,
}: {
  id: string;
  label: string;
  value: ReactNode;
  onOpen?: () => void;
}) {
  const body = (
    <Stack gap={2}>
      <Text size="sm" c="dimmed">
        {label}
      </Text>
      <Text fz={20} fw={700} data-testid={`card-${id}-value`}>
        <Num>{value}</Num>
      </Text>
    </Stack>
  );
  return (
    <Paper withBorder p="md" data-testid={`card-${id}`}>
      {onOpen === undefined ? (
        body
      ) : (
        <UnstyledButton onClick={onOpen} data-testid={`card-${id}-open`}>
          {body}
        </UnstyledButton>
      )}
    </Paper>
  );
}
