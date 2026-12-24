import { Alert, Badge, Button, Card, Group, Radio, Stack, Table, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useFlagShown } from "../../charity/tracking.js";
import { Num } from "../../dashboard/Num.js";
import { formatIsoDate } from "../../format/index.js";
import type { AdoptionChoice, AdoptionGroup, AdoptionPair, DiffSegment, Preview } from "./api.js";
import { dateLocale, signedAmount } from "./PreviewStep.js";

// The adoption step of the preview (ADR 0021 section 4, docs/ux/screens/import.md): proposed pairs side by side,
// grouped, with a character-level highlight. Text appears only in this browser; nothing here is logged.

/** The owner's decisions: a clear group is confirmed or rejected as a whole; an ambiguous row picks a legacy ID or "none". */
export interface AdoptionDecisions {
  readonly groups: Readonly<Record<number, "confirm" | "reject">>;
  readonly rows: Readonly<Record<number, string>>;
}
export const NO_DECISIONS: AdoptionDecisions = { groups: {}, rows: {} };
export const NONE = "none";

const linesOf = (group: AdoptionGroup): number[] => [...new Set(group.pairs.map((p) => p.line))];

/** The pairs to send with the commit, whether every proposal is decided, and whether a legacy row is chosen twice. */
export function resolveDecisions(
  groups: readonly AdoptionGroup[],
  decisions: AdoptionDecisions,
): { choices: AdoptionChoice[]; pending: boolean; conflict: boolean } {
  const choices: AdoptionChoice[] = [];
  let pending = false;
  for (const group of groups) {
    if (group.ambiguous) {
      for (const line of linesOf(group)) {
        const chosen = decisions.rows[line];
        if (chosen === undefined) pending = true;
        else if (chosen !== NONE) choices.push({ line, legacyId: chosen });
      }
    } else {
      const decision = decisions.groups[group.id];
      if (decision === undefined) pending = true;
      else if (decision === "confirm") {
        for (const p of group.pairs) choices.push({ line: p.line, legacyId: p.legacyId });
      }
    }
  }
  const conflict = new Set(choices.map((c) => c.legacyId)).size !== choices.length;
  return { choices, pending, conflict };
}

function Highlighted({ segments }: { segments: readonly DiffSegment[] }) {
  return (
    <span dir="auto">
      {segments.map((s, i) =>
        s.changed ? (
          <mark key={i} data-testid="adoption-diff">
            {s.text}
          </mark>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </span>
  );
}

function PairView({ pair }: { pair: AdoptionPair }) {
  const { t, i18n } = useTranslation();
  const locale = dateLocale(i18n.language);
  const { incoming, legacy } = pair;
  const flagShown = useFlagShown();
  const row = (label: string, legacyCell: React.ReactNode, incomingCell: React.ReactNode) => (
    <Table.Tr>
      <Table.Th scope="row">{label}</Table.Th>
      <Table.Td>{legacyCell}</Table.Td>
      <Table.Td>{incomingCell}</Table.Td>
    </Table.Tr>
  );
  return (
    <Stack gap={4} data-testid="adoption-pair">
      <Group gap="xs">
        <Badge variant="light">{t(`import.adoption.class.${pair.class}`)}</Badge>
        {pair.dateDiffers ? (
          <Badge variant="light" color="orange">
            {t("import.adoption.dateDiffers")}
          </Badge>
        ) : null}
        {incoming.installmentNo !== null ? (
          <Badge variant="light" color="gray">
            {t("import.adoption.installment", {
              no: incoming.installmentNo,
              total: incoming.installmentTotal,
            })}
          </Badge>
        ) : null}
      </Group>
      <Table withRowBorders>
        <Table.Thead>
          <Table.Tr>
            <Table.Th />
            <Table.Th>{t("import.adoption.side.legacy")}</Table.Th>
            <Table.Th>{t("import.adoption.side.incoming")}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {row(
            t("import.adoption.field.date"),
            formatIsoDate(legacy.date, locale),
            formatIsoDate(incoming.date, locale),
          )}
          {incoming.billingDate !== null
            ? row(
                t("import.adoption.field.billing"),
                "",
                formatIsoDate(incoming.billingDate, locale),
              )
            : null}
          {row(
            t("import.adoption.field.amount"),
            <Num key="l">{signedAmount(pair.amountMinor, pair.direction)}</Num>,
            <Num key="r">{signedAmount(pair.amountMinor, pair.direction)}</Num>,
          )}
          {row(
            t("import.adoption.field.description"),
            <span dir="auto">{legacy.description}</span>,
            <span dir="auto">{incoming.description}</span>,
          )}
          {row(
            t("import.adoption.field.normalized"),
            <Highlighted segments={legacy.diff} />,
            <Highlighted segments={incoming.diff} />,
          )}
          {row(t("import.adoption.field.category"), <span dir="auto">{legacy.category}</span>, "")}
          {flagShown
            ? row(
                t("import.adoption.field.flag"),
                legacy.maaserFlag ? t("import.adoption.yes") : t("import.adoption.no"),
                "",
              )
            : null}
          {legacy.notes !== null && legacy.notes !== ""
            ? row(t("import.adoption.field.notes"), <span dir="auto">{legacy.notes}</span>, "")
            : null}
          {row(
            t("import.adoption.field.approval"),
            legacy.approved ? t("import.adoption.approved") : t("import.adoption.unapproved"),
            "",
          )}
        </Table.Tbody>
      </Table>
    </Stack>
  );
}

export function AdoptionPanel({
  adoption,
  decisions,
  onChange,
  busy,
}: {
  adoption: Preview["adoption"];
  decisions: AdoptionDecisions;
  onChange: (next: AdoptionDecisions) => void;
  busy: boolean;
}) {
  const { t } = useTranslation();
  const { counters, groups } = adoption;
  const { pending, conflict } = resolveDecisions(groups, decisions);
  const clear = groups.filter((g) => !g.ambiguous);
  const setGroup = (id: number, decision: "confirm" | "reject") =>
    onChange({ ...decisions, groups: { ...decisions.groups, [id]: decision } });
  const setAll = (decision: "confirm" | "reject") =>
    onChange({
      ...decisions,
      groups: Object.fromEntries(clear.map((g) => [g.id, decision])),
    });
  const rejectEverything = () =>
    onChange({
      groups: Object.fromEntries(clear.map((g) => [g.id, "reject" as const])),
      rows: Object.fromEntries(
        groups.filter((g) => g.ambiguous).flatMap((g) => linesOf(g).map((l) => [l, NONE])),
      ),
    });
  return (
    <Stack gap="sm" data-testid="adoption-panel">
      <Text size="sm">{t("import.adoption.intro")}</Text>
      <Group gap="xs" data-testid="adoption-counters">
        {(
          [
            ["duplicateById", counters.duplicateById],
            ["proposedA", counters.proposedA],
            ["proposedB", counters.proposedB],
            ["ambiguous", counters.ambiguousGroups],
            ["new", counters.new],
            ["unmatched", counters.legacyUnmatchedInRange],
          ] as const
        ).map(([key, count]) => (
          <Badge key={key} variant="light" color="gray" size="lg">
            {t(`import.adoption.chips.${key}`, { count })}
          </Badge>
        ))}
      </Group>
      <Group gap="xs">
        <Button
          size="xs"
          onClick={() => setAll("confirm")}
          disabled={busy || clear.length === 0}
          data-testid="adoption-confirm-all"
        >
          {t("import.adoption.confirmAll")}
        </Button>
        <Button
          size="xs"
          variant="default"
          onClick={rejectEverything}
          disabled={busy}
          data-testid="adoption-reject-all"
        >
          {t("import.adoption.rejectAll")}
        </Button>
      </Group>
      {conflict ? <Alert color="red">{t("import.adoption.conflict")}</Alert> : null}
      {pending ? (
        <Alert color="yellow" data-testid="adoption-pending">
          {t("import.adoption.pending")}
        </Alert>
      ) : null}
      {groups.map((group) => (
        <Card key={group.id} withBorder data-testid="adoption-group">
          {group.ambiguous ? (
            <Stack gap="sm">
              <Text fw={600}>{t("import.adoption.ambiguousTitle")}</Text>
              <Alert color="orange">{t("import.adoption.ambiguousWarn")}</Alert>
              {linesOf(group).map((line) => {
                const candidates = group.pairs.filter((p) => p.line === line);
                return (
                  <Radio.Group
                    key={line}
                    value={decisions.rows[line] ?? ""}
                    onChange={(value) =>
                      onChange({ ...decisions, rows: { ...decisions.rows, [line]: value } })
                    }
                    data-testid="adoption-ambiguous-row"
                  >
                    <Stack gap="xs">
                      {candidates.map((pair) => (
                        <Radio
                          key={pair.legacyId}
                          value={pair.legacyId}
                          label={<PairView pair={pair} />}
                          disabled={busy}
                        />
                      ))}
                      <Radio value={NONE} label={t("import.adoption.none")} disabled={busy} />
                    </Stack>
                  </Radio.Group>
                );
              })}
            </Stack>
          ) : (
            <Stack gap="sm">
              {group.pairs.map((pair) => (
                <PairView key={pair.legacyId} pair={pair} />
              ))}
              <Group gap="xs">
                <Button
                  size="xs"
                  variant={decisions.groups[group.id] === "confirm" ? "filled" : "light"}
                  onClick={() => setGroup(group.id, "confirm")}
                  disabled={busy}
                  data-testid="adoption-confirm"
                >
                  {t("import.adoption.confirmGroup")}
                </Button>
                <Button
                  size="xs"
                  variant={decisions.groups[group.id] === "reject" ? "filled" : "light"}
                  color="gray"
                  onClick={() => setGroup(group.id, "reject")}
                  disabled={busy}
                  data-testid="adoption-reject"
                >
                  {t("import.adoption.rejectGroup")}
                </Button>
                {decisions.groups[group.id] !== undefined ? (
                  <Text size="sm" role="status">
                    {t(
                      decisions.groups[group.id] === "confirm"
                        ? "import.adoption.decided.confirmed"
                        : "import.adoption.decided.rejected",
                    )}
                  </Text>
                ) : null}
              </Group>
            </Stack>
          )}
        </Card>
      ))}
    </Stack>
  );
}
