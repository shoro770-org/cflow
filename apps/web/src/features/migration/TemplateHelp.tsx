import { Alert, Anchor, Table, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { TEMPLATE_NAMES, templateCsv, templateLayout, type TemplateFile } from "./templates.js";

/** Downloads the empty template of a file: its header row and nothing else. */
export function TemplateLink({ file }: { file: TemplateFile }) {
  const { t } = useTranslation();
  const label = t("migration.template.download");

  function download() {
    const header = templateLayout(file, t).columns.map((column) => column.name);
    const url = URL.createObjectURL(new Blob([templateCsv([header])], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = TEMPLATE_NAMES[file];
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Anchor
      component="button"
      type="button"
      size="sm"
      onClick={download}
      aria-label={`${label}: ${t(`migration.file.${file}`)}`}
      data-testid={`migration-template-${file}`}
    >
      {label}
    </Anchor>
  );
}

/** From this many columns on, a table laid out like the file hides its last ones on an ordinary screen. */
const MANY_COLUMNS = 5;

/** What to write in each column of a file, and example rows. Closed where the file is optional. */
export function FileLayout({ file, open = true }: { file: TemplateFile; open?: boolean }) {
  const { t } = useTranslation();
  const { columns, examples } = templateLayout(file, t);
  // Laid out like the file itself, or with one line per column where the file is wide.
  const wide = columns.length >= MANY_COLUMNS;
  const head = wide
    ? [
        t("migration.layout.head.column"),
        t("migration.layout.head.rule"),
        ...examples.map((_, n) => t("migration.layout.head.example", { number: n + 1 })),
      ]
    : columns.map((column) => column.name);
  const body = wide
    ? columns.map((column, n) => [column.name, column.rule, ...examples.map((row) => row[n] ?? "")])
    : [columns.map((column) => column.rule), ...examples];
  const isExample = (line: number, cell: number) => (wide ? cell > 1 : line > 0);
  return (
    <details open={open} data-testid={`migration-layout-${file}`}>
      <Text component="summary" size="sm">
        {t("migration.layout.title", { file: t(`migration.file.${file}`) })}
      </Text>
      <Table.ScrollContainer minWidth={head.length * 110}>
        <Table fz="xs" withTableBorder withColumnBorders>
          <Table.Thead>
            <Table.Tr>
              {head.map((name) => (
                <Table.Th key={name}>{name}</Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {body.map((cells, line) => (
              <Table.Tr key={line}>
                {cells.map((text, cell) => (
                  <Table.Td key={cell} {...(isExample(line, cell) ? { c: "dimmed" } : {})}>
                    {text}
                  </Table.Td>
                ))}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </details>
  );
}

/** Files that hold a header row and nothing below it, such as a template that was not filled in. */
export function EmptyFiles({
  files,
  advice,
}: {
  files: TemplateFile[];
  advice: "rules" | "sheet";
}) {
  const { t } = useTranslation();
  if (files.length === 0) return null;
  return (
    <Alert color="yellow" data-testid="migration-empty-files">
      {files.map((file) => (
        <Text size="sm" key={file}>
          {t("migration.empty.file", { file: t(`migration.file.${file}`) })}
        </Text>
      ))}
      <Text size="sm">
        {t(`migration.empty.${advice}`, { button: t("migration.rules.preview") })}
      </Text>
    </Alert>
  );
}
