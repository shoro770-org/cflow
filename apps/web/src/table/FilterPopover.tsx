import { Button, Checkbox, Group, SegmentedControl, Stack, Text, TextInput } from "@mantine/core";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ColumnDef, ColumnValue, Filter } from "@cflow/contracts";
import { minorToDecimalString, toMinor } from "@cflow/domain";
import type { QueryApi } from "./api.js";
import { enumValueLabel } from "./chips.js";
import { rangeFilter } from "./state.js";

// The filter control of one column; the control follows only the column type (global-patterns section 1).
interface Props {
  view: string;
  column: ColumnDef;
  current: Filter | undefined;
  api: QueryApi;
  onApply: (filter: Filter | null) => void;
}

export function FilterPopover({ view, column, current, api, onApply }: Props) {
  const { t } = useTranslation();
  const shown = (value: string | undefined): string =>
    value === undefined
      ? ""
      : column.type === "money"
        ? minorToDecimalString(toMinor(BigInt(value)))
        : value;
  const emptyNow = current?.op === "is_empty" && current.value;

  const [text, setText] = useState(current?.op === "contains" ? current.value : "");
  const [min, setMin] = useState(current?.op === "range" ? shown(current.min) : "");
  const [max, setMax] = useState(current?.op === "range" ? shown(current.max) : "");
  const [empty, setEmpty] = useState(emptyNow);
  const [flag, setFlag] = useState(current?.op === "is" ? String(current.value) : "any");
  const [chosen, setChosen] = useState<readonly (string | null)[]>(
    current?.op === "in" ? current.values : [],
  );
  const [options, setOptions] = useState<ColumnValue[] | null>(null);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    if (column.type !== "enum") return;
    const controller = new AbortController();
    api
      .values(view, column.id, controller.signal)
      .then((result) => setOptions(result.values))
      .catch(() => setOptions([]));
    return () => controller.abort();
  }, [api, view, column.id, column.type]);

  const apply = () => {
    setInvalid(false);
    if (column.type === "boolean") {
      onApply(flag === "any" ? null : { column: column.id, op: "is", value: flag === "true" });
    } else if (column.type === "enum") {
      onApply(chosen.length === 0 ? null : { column: column.id, op: "in", values: [...chosen] });
    } else if (empty) {
      onApply({ column: column.id, op: "is_empty", value: true });
    } else if (column.type === "text") {
      onApply(text.trim() === "" ? null : { column: column.id, op: "contains", value: text });
    } else {
      const result = rangeFilter(column, min, max);
      if (result.error) setInvalid(true);
      else onApply(result.filter);
    }
  };

  const toggle = (value: string | null, on: boolean) =>
    setChosen((now) => (on ? [...now, value] : now.filter((v) => v !== value)));

  return (
    <Stack gap="xs" miw={220} data-testid={`filter-${column.id}`}>
      {column.type === "boolean" ? (
        <SegmentedControl
          value={flag}
          onChange={setFlag}
          data={[
            { value: "any", label: t("table.filter.all") },
            {
              value: "true",
              label:
                column.valueLabelKey === undefined
                  ? t("table.filter.yes")
                  : t(`${column.valueLabelKey}.true`),
            },
            {
              value: "false",
              label:
                column.valueLabelKey === undefined
                  ? t("table.filter.no")
                  : t(`${column.valueLabelKey}.false`),
            },
          ]}
        />
      ) : null}
      {column.type === "enum" ? (
        <Stack gap={4} mah={240} style={{ overflowY: "auto" }}>
          {(options ?? []).map((option) => (
            <Checkbox
              key={option.value ?? "(empty)"}
              checked={chosen.includes(option.value)}
              onChange={(event) => toggle(option.value, event.currentTarget.checked)}
              label={`${option.value === null ? t("table.empty") : enumValueLabel(column, t, option.value, option.label)} (${option.count})`}
            />
          ))}
        </Stack>
      ) : null}
      {column.type === "text" ? (
        <TextInput
          label={t("table.filter.contains")}
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
          disabled={empty}
        />
      ) : null}
      {column.type === "number" || column.type === "money" || column.type === "date" ? (
        <Group grow gap="xs" align="flex-start">
          <TextInput
            label={t("table.filter.min")}
            type={column.type === "date" ? "date" : "text"}
            inputMode={column.type === "date" ? undefined : "decimal"}
            value={min}
            onChange={(event) => setMin(event.currentTarget.value)}
            disabled={empty}
            error={invalid}
          />
          <TextInput
            label={t("table.filter.max")}
            type={column.type === "date" ? "date" : "text"}
            inputMode={column.type === "date" ? undefined : "decimal"}
            value={max}
            onChange={(event) => setMax(event.currentTarget.value)}
            disabled={empty}
            error={invalid}
          />
        </Group>
      ) : null}
      {invalid ? (
        <Text size="xs" c="red">
          {t("table.filter.invalid")}
        </Text>
      ) : null}
      {column.type !== "boolean" && column.type !== "enum" ? (
        <Checkbox
          checked={empty}
          onChange={(event) => setEmpty(event.currentTarget.checked)}
          label={t("table.filter.onlyEmpty")}
        />
      ) : null}
      <Group justify="space-between">
        <Button variant="subtle" size="xs" onClick={() => onApply(null)}>
          {t("table.filter.clear")}
        </Button>
        <Button size="xs" onClick={apply} data-testid={`apply-${column.id}`}>
          {t("table.filter.apply")}
        </Button>
      </Group>
    </Stack>
  );
}
