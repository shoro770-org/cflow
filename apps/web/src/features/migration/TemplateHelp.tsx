import { Anchor, Table, Text } from "@mantine/core";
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

/** What to write in each column of a file, and example rows. Closed where the file is optional. */
export function FileLayout({ file, open = true }: { file: TemplateFile; open?: boolean }) {
  const { t } = useTranslation();
  const { columns, examples } = templateLayout(file, t);
  return (
    <details open={open} data-testid={`migration-layout-${file}`}>
      <Text component="summary" size="sm">
        {t("migration.layout.title", { file: t(`migration.file.${file}`) })}
      </Text>
      <Table.ScrollContainer minWidth={columns.length * 130}>
        <Table fz="xs" withTableBorder withColumnBorders>
          <Table.Thead>
            <Table.Tr>
              {columns.map((column) => (
                <Table.Th key={column.name}>{column.name}</Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            <Table.Tr>
              {columns.map((column) => (
                <Table.Td key={column.name}>{column.rule}</Table.Td>
              ))}
            </Table.Tr>
            {examples.map((row, line) => (
              <Table.Tr key={line}>
                {row.map((cell, index) => (
                  <Table.Td key={index} c="dimmed">
                    {cell}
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
