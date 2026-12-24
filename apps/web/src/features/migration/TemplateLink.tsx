import { Anchor } from "@mantine/core";
import { useTranslation } from "react-i18next";
import expenseUrl from "../../i18n/locales/he/migration-templates/1-expense-rules.csv?url&no-inline";
import incomeUrl from "../../i18n/locales/he/migration-templates/2-income-rules.csv?url&no-inline";
import mappingUrl from "../../i18n/locales/he/migration-templates/3-category-mapping.csv?url&no-inline";
import sheetUrl from "../../i18n/locales/he/migration-templates/4-history-sheet.csv?url&no-inline";

// Example files for the migration wizard, in the layout the server reads (docs/architecture/migration-spec.md
// section 2). Every row is invented. They hold the sheet's own Hebrew words, so they live with the Hebrew locale
// and are the same in both languages. TC-MIG-019 uploads them, so a change of the reader cannot leave them behind.
const TEMPLATES = {
  expense: { url: expenseUrl, name: "1-expense-rules.csv" },
  income: { url: incomeUrl, name: "2-income-rules.csv" },
  mapping: { url: mappingUrl, name: "3-category-mapping.csv" },
  sheet: { url: sheetUrl, name: "4-history-sheet.csv" },
} as const;

export function TemplateLink({ file }: { file: keyof typeof TEMPLATES }) {
  const { t } = useTranslation();
  const label = t("migration.template.download");
  return (
    <Anchor
      href={TEMPLATES[file].url}
      download={TEMPLATES[file].name}
      size="sm"
      aria-label={`${label}: ${t(`migration.file.${file}`)}`}
      data-testid={`migration-template-${file}`}
    >
      {label}
    </Anchor>
  );
}
