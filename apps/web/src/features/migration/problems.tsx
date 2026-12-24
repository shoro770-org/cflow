import { Alert, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { Retry } from "../../format/retry.js";
import { MigrationApiError } from "./api.js";

// What the migration wizard says when something is wrong with a file (docs/ux/screens/migration.md section 2):
// which file, column and rows, what is accepted there and how to fix it. Rows with the same problem share one
// line. No code of the server reaches the screen, and no text of a row is shown.

export interface RowProblem {
  /** Absent for the data sheet of the transactions step. */
  readonly file?: string;
  readonly line: number;
  readonly code: string;
}

// The words the sheet's own cells hold, as escapes (docs/guidelines/english-only.md). The server reads the same
// ones (apps/server/src/migration/vocabulary.ts).
export const WORDS = {
  yes: "\u05DB\u05DF",
  expense: "\u05D4\u05D5\u05E6\u05D0\u05D4",
  income: "\u05D4\u05DB\u05E0\u05E1\u05D4",
};

type Layout = "rules" | "mapping" | "sheet";
type Column = readonly [letter: string, name: string];

const FILES: Readonly<Record<string, { label: string; layout: Layout }>> = {
  expenseRules: { label: "migration.file.expense", layout: "rules" },
  incomeRules: { label: "migration.file.income", layout: "rules" },
  mapping: { label: "migration.file.mapping", layout: "mapping" },
  dataSheet: { label: "migration.file.sheet", layout: "sheet" },
};

/** Where each problem sits in the file: the letter the person's spreadsheet shows, and the column's name. */
const COLUMNS: Readonly<Record<Layout, Readonly<Record<string, Column>>>> = {
  rules: { category_empty: ["B", "category"], flag_invalid: ["C", "maaser"] },
  mapping: { sub_empty: ["A", "sub"], parent_empty: ["B", "parent"] },
  sheet: {
    date_invalid: ["B", "date"],
    date_pattern_mismatch: ["B", "date"],
    amount_not_a_number: ["C", "amount"],
    amount_precision: ["C", "amount"],
    amount_too_large: ["C", "amount"],
    amount_sign_ambiguous: ["C", "amount"],
    description_empty: ["D", "description"],
    source_empty: ["E", "source"],
    account_unmapped: ["E", "source"],
    category_unknown: ["F", "category"],
    category_direction_mismatch: ["F", "category"],
    direction_invalid: ["G", "direction"],
    flag_invalid: ["H", "maaser"],
  },
};

/** From this many rows in one file, a wrong column order is likelier than a mistake in each row. */
const MANY_ROWS = 10;
const MAX_RANGES = 12;

/** Row numbers as a person writes them: 2, 3, 4 and 9 become "2-4" and "9". */
export function lineRanges(lines: readonly number[]): { text: string; count: number }[] {
  const ranges: { from: number; to: number }[] = [];
  for (const line of [...new Set(lines)].sort((a, b) => a - b)) {
    const last = ranges.at(-1);
    if (last !== undefined && line === last.to + 1) last.to = line;
    else ranges.push({ from: line, to: line });
  }
  return ranges.map(({ from, to }) => ({
    text: from === to ? String(from) : `${String(from)}-${String(to)}`,
    count: to - from + 1,
  }));
}

export function groupBy<T>(items: readonly T[], keyOf: (item: T) => string): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item]);
  return [...groups];
}

/** The unreadable rows, by file and then by problem. */
export function RowProblems({ rows }: { rows: readonly RowProblem[] }) {
  const { t } = useTranslation();
  return (
    <Stack gap="sm">
      {groupBy(rows, (r) => r.file ?? "dataSheet").map(([file, inFile]) => {
        const { label, layout } = FILES[file] ?? { label: "migration.file.sheet", layout: "sheet" };
        return (
          <Stack gap={4} key={file} data-testid="migration-file-problems">
            <Text size="sm" fw={600}>
              {t(label)}
            </Text>
            {groupBy(inFile, (r) => r.code).map(([code, same]) => {
              const column = COLUMNS[layout][code];
              const ranges = lineRanges(same.map((r) => r.line));
              const shown = ranges.slice(0, MAX_RANGES);
              const more = ranges.slice(MAX_RANGES).reduce((sum, r) => sum + r.count, 0);
              const lines = shown.map((r) => r.text).join(", ");
              return (
                <Text size="sm" key={code} data-testid="migration-problem">
                  {column === undefined
                    ? null
                    : `${t("migration.problem.column", {
                        letter: column[0],
                        name: t(`migration.problem.columnName.${column[1]}`),
                      })}, `}
                  {more > 0
                    ? t("migration.problem.rowsMore", { lines, more })
                    : t("migration.problem.rows", { lines })}{" "}
                  {t([`migration.problem.code.${code}`, "migration.problem.code.other"], WORDS)}
                </Text>
              );
            })}
            <Text size="sm">{t(`migration.problem.layout.${layout}`)}</Text>
            {inFile.length >= MANY_ROWS ? (
              <Text size="sm">{t("migration.problem.manyRows")}</Text>
            ) : null}
          </Stack>
        );
      })}
    </Stack>
  );
}

/** The sentence of a failed step: its own, that of a file which cannot be read, or a plain one. */
export function failureKeys(caught: unknown): string[] {
  const plain = "migration.error.failed";
  // The browser refuses to read a chosen file that was saved again, moved or deleted since.
  if (caught instanceof DOMException) return ["migration.error.file_changed", plain];
  if (!(caught instanceof MigrationApiError)) return [plain];
  if (caught.code === "compat_check_failed") return ["migration.compat.blocked", plain];
  if (caught.status === 413) return ["migration.error.too_large", plain];
  return [
    `migration.error.${caught.code}`,
    ...(caught.status === 422 ? [`import.file.${caught.code}`] : []),
    // A refused new account: the reasons of the form that adds one.
    ...(caught.status === 409 ? [`settings.addAccount.error.${caught.code}`] : []),
    plain,
  ];
}

/** What the sentence fills in: when a refused upload is worth trying again. */
export const failureValues = (caught: unknown): Partial<Retry> =>
  caught instanceof MigrationApiError ? (caught.retry ?? {}) : {};

export function FailureNotice({ failure }: { failure: unknown }) {
  const { t } = useTranslation();
  const known = failure instanceof MigrationApiError ? failure : null;
  const file = FILES[known?.file ?? ""];
  return (
    <Alert color="red" role="alert" data-testid="migration-error">
      <Stack gap="sm">
        <Text size="sm">
          {file === undefined ? null : `${t(file.label)}: `}
          {known?.source === undefined ? null : (
            <>
              <bdi>{known.source}</bdi>
              {": "}
            </>
          )}
          {t(failureKeys(failure), failureValues(failure))}
        </Text>
        {known !== null && known.rows.length > 0 ? <RowProblems rows={known.rows} /> : null}
      </Stack>
    </Alert>
  );
}
