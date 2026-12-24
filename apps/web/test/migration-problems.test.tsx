// @vitest-environment jsdom
import { MantineProvider } from "@mantine/core";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MigrationApiError,
  type MigrationApi,
  type RulesPlanSummary,
} from "../src/features/migration/api.js";
import { MigrationPage } from "../src/features/migration/MigrationPage.js";
import { failureKeys, lineRanges, RowProblems } from "../src/features/migration/problems.js";
import { CleanupReport, PlanIssues } from "../src/features/migration/RulesReport.js";
import { createI18n } from "../src/i18n/index.js";

// The screen's side of TC-MIG-008: what is wrong with a file, and what the preview does with each rule, in the
// person's words. The codes below
// are every one that the migration endpoints send (apps/server/src/migration, apps/server/src/import/types.ts).
const ROW_CODES = {
  expenseRules: ["category_empty", "flag_invalid"],
  mapping: ["sub_empty", "parent_empty"],
  dataSheet: [
    "date_invalid",
    "date_pattern_mismatch",
    "amount_not_a_number",
    "amount_precision",
    "amount_too_large",
    "amount_sign_ambiguous",
    "description_empty",
    "source_empty",
    "direction_invalid",
    "flag_invalid",
    "account_unmapped",
    "category_unknown",
    "category_direction_mismatch",
  ],
};
const FAILURES: [number, string][] = [
  ...[
    "empty_file",
    "too_large",
    "too_many_rows",
    "unsupported_type",
    "invalid_encoding",
    "parse_failed",
    "parse_timeout",
    "resource_limit",
    "template_invalid",
    "header_not_found",
    "column_missing",
    "column_repeated",
    "column_moved",
    "unreadable_rows",
  ].map((code): [number, string] => [422, code]),
  [409, "migration_blocked"],
  [409, "account_unusable"],
  [409, "provider_unknown"],
  [409, "compat_check_failed"],
  [400, "invalid_request"],
  [401, "unauthenticated"],
  [403, "csrf"],
  [403, "not_permitted"],
];
const ISSUES = [
  "unknown_category",
  "category_ambiguous",
  "sub_in_two_parents",
  "sub_kind_conflict",
  "parent_kind_conflict",
  "charity_rule_flagged",
];
const LANGUAGES = ["he", "en"] as const;
/** A reason code or a catalog key that reached the screen. */
const RAW = /[a-z]+_[a-z]+|migration\.[a-z]|\{\{/;

const planOf = (part: Partial<RulesPlanSummary>): RulesPlanSummary => ({
  counts: {
    rulesRead: { expense: 1, income: 1 },
    mappingRead: 1,
    rulesAdded: 0,
    rulesAlreadyPresent: 0,
    parentsCreated: 0,
    subsCreated: 0,
    subsAlreadyPresent: 0,
  },
  cleanup: [],
  issues: [],
  rules: [],
  ...part,
});

let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const show = (screen: ReactElement, language: (typeof LANGUAGES)[number] = "en") =>
  act(async () =>
    root.render(
      <I18nextProvider i18n={createI18n(language)}>
        <MantineProvider>
          <MemoryRouter>{screen}</MemoryRouter>
        </MantineProvider>
      </I18nextProvider>,
    ),
  );
const texts = (id: string) =>
  [...document.querySelectorAll(`[data-testid="${id}"]`)].map((e) => e.textContent ?? "");
const click = (id: string) =>
  act(async () => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)?.click());

describe("TC-MIG-008 the screen explains a file that cannot be read", () => {
  it("TC-MIG-008 rows with one problem share a line that names the file, the column, the rows and the fix", async () => {
    const lines = (from: number, to: number) =>
      Array.from({ length: to - from + 1 }, (_, i) => from + i);
    const refusal = new MigrationApiError("unreadable_rows", 422, [
      ...lines(2, 7).map((line) => ({ file: "expenseRules", line, code: "flag_invalid" })),
      ...lines(8, 31).map((line) => ({ file: "expenseRules", line, code: "category_empty" })),
      { file: "mapping", line: 4, code: "parent_empty" },
    ]);
    const api = {
      status: async () => ({ last: null }),
      options: async () => ({ providers: [], accounts: [], categories: [] }),
      rules: async () => Promise.reject(refusal),
    } as unknown as MigrationApi;
    await show(<MigrationPage csrfToken="c" api={api} />);
    await click("migration-start");
    for (const n of [0, 1, 2])
      await act(async () => {
        const input = document.querySelectorAll<HTMLInputElement>('input[type="file"]')[n];
        if (input === undefined) throw new Error("No file input");
        Object.defineProperty(input, "files", { value: [new File(["a"], "invented.csv")] });
        input.dispatchEvent(new Event("change", { bubbles: true }));
      });
    await click("migration-rules-preview");

    const [alert = ""] = texts("migration-error");
    expect(alert).toMatch(/nothing was migrated yet/);
    expect(alert).not.toMatch(RAW);
    const problems = texts("migration-problem");
    expect(problems).toHaveLength(3);
    expect(problems[0]).toMatch(/^Column C \(ma'aser\), rows: 2-7\. .*"\u05DB\u05DF" or an empty/);
    expect(problems[1]).toMatch(/^Column B \(category\), rows: 8-31\. The category is missing\./);
    expect(problems[2]).toMatch(/^Column B \(parent category\), rows: 4\. /);
    // Each file has its name and its layout; only the one with many bad rows gets the hint about the order.
    const files = texts("migration-file-problems");
    expect(files[0]).toMatch(/^Expense rules.*A keyword, B category, C ma'aser.*new tab/s);
    expect(files[1]).toMatch(/^Category mapping.*A sub category, B parent category/s);
    expect(files[1]).not.toMatch(/new tab/);
  });

  it.each(LANGUAGES)("TC-MIG-008 every reason has words of its own in %s", async (language) => {
    for (const [file, codes] of Object.entries(ROW_CODES)) {
      await show(<RowProblems rows={codes.map((code) => ({ file, line: 2, code }))} />, language);
      const shown = texts("migration-problem");
      expect(shown).toHaveLength(codes.length);
      for (const text of shown) expect(text).not.toMatch(RAW);
      const i18n = createI18n(language);
      for (const code of codes) expect(i18n.exists(`migration.problem.code.${code}`)).toBe(true);
    }
    await show(
      <PlanIssues plan={planOf({ issues: ISSUES.map((code) => ({ code, name: "Food" })) })} />,
      language,
    );
    expect(texts("migration-rules-issues")[0]).not.toMatch(RAW);

    const { t } = createI18n(language);
    const plain = t("migration.error.failed");
    for (const [status, code] of FAILURES) {
      const text = t(failureKeys(new MigrationApiError(code, status)));
      expect(text, code).not.toBe(plain);
      expect(text, code).not.toMatch(RAW);
    }
    // A code that the screen does not know gets a sentence too.
    expect(t(failureKeys(new MigrationApiError("new_code", 500)))).toBe(plain);
    await show(<RowProblems rows={[{ line: 3, code: "new_code" }]} />, language);
    expect(texts("migration-problem")[0]).not.toMatch(RAW);
  });

  it("TC-MIG-008 a file that changed after it was chosen is asked for again, and one over the size limit is called too large", () => {
    expect(failureKeys(new DOMException("gone", "NotReadableError"))[0]).toBe(
      "migration.error.file_changed",
    );
    expect(failureKeys(new MigrationApiError("invalid_request", 413))[0]).toBe(
      "migration.error.too_large",
    );
  });

  it("TC-MIG-008 a blocking problem is told once, with each rule by its row and keyword", async () => {
    const rule = (list: string, position: number, keyword: string, category: string) => ({
      list,
      position,
      line: position + 1,
      keyword,
      category,
    });
    await show(
      <PlanIssues
        plan={planOf({
          issues: [
            { code: "sub_kind_conflict", name: "Lake house" },
            {
              code: "parent_kind_conflict",
              name: "Property",
              subs: [
                { name: "Repairs", kind: "expense" },
                { name: "Rent", kind: "income" },
              ],
            },
            { code: "unknown_category", name: "Toys", list: "expense", position: 9 },
            { code: "sub_kind_conflict", name: "Lake house", list: "expense", position: 3 },
            { code: "sub_kind_conflict", name: "Lake house", list: "expense", position: 5 },
            { code: "sub_kind_conflict", name: "Lake house", list: "income", position: 1 },
          ],
          rules: [
            rule("expense", 3, "plumber", "Lake house"),
            rule("expense", 5, "electric", "Lake house"),
            rule("expense", 9, "puzzle", "Toys"),
            rule("income", 1, "tenant", "Lake house"),
          ],
        })}
      />,
    );
    expect(texts("migration-issue")).toEqual([
      'Lake houseExpense rules: row 4 "plumber", row 6 "electric"Income rules: row 2 "tenant"',
      "PropertyExpenses: RepairsIncome: Rent",
      'ToysExpense rules: row 10 "puzzle"',
    ]);
    expect(
      document.body.textContent?.match(/one of the two\. If the income is refunds/g),
    ).toHaveLength(1);
  });

  it("TC-MIG-008 the clean-up says how many rules and why, and shows each rule and the one it repeats", async () => {
    const rules = [
      { list: "expense", position: 1, line: 2, keyword: "bit", category: "Gifts" },
      { list: "expense", position: 5, line: 6, keyword: "course", category: "Courses" },
      { list: "expense", position: 11, line: 13, keyword: "Course", category: "Courses" },
    ];
    await show(
      <CleanupReport
        plan={planOf({
          cleanup: [
            { list: "expense", position: 1, code: "replaced_by_system_rule" },
            { list: "expense", position: 11, code: "exact_duplicate", duplicateOf: 5 },
          ],
          rules,
        })}
      />,
    );
    const [report = ""] = texts("migration-cleanup");
    expect(report).toMatch(/^Rules that need no migration: 2/);
    expect(report).not.toMatch(/removed/);
    const reasons = texts("migration-cleanup-reason");
    expect(reasons[0]).toMatch(/^Payment apps: 1\. .*built-in rule/);
    expect(reasons[1]).toMatch(/^Duplicates: 1\. .*Nothing is lost\.$/);
    expect(texts("migration-cleanup-row")).toEqual([
      "bitGiftsExpense rules, row 2Has a built-in rule in cflow",
      'CourseCoursesExpense rules, row 13Same as row 6: "course"',
    ]);
  });

  it("TC-MIG-008 a template that was not filled in is named, and there is nothing to migrate from it", async () => {
    const nothing = planOf({});
    const api = {
      status: async () => ({ last: null }),
      options: async () => ({ providers: [], accounts: [], categories: [] }),
      rules: async () => ({
        ...nothing,
        counts: { ...nothing.counts, rulesRead: { expense: 0, income: 0 }, mappingRead: 0 },
      }),
      historyPreview: async () => ({
        rowsRead: 0,
        rows: 0,
        sources: [],
        unknownCategories: [],
        errors: [],
      }),
    } as unknown as MigrationApi;
    const choose = (n: number) =>
      act(async () => {
        const input = document.querySelectorAll<HTMLInputElement>('input[type="file"]')[n];
        if (input === undefined) throw new Error("No file input");
        Object.defineProperty(input, "files", { value: [new File(["a"], "invented.csv")] });
        input.dispatchEvent(new Event("change", { bubbles: true }));
      });
    await show(<MigrationPage csrfToken="c" api={api} />);
    await click("migration-start");
    for (const n of [0, 1, 2]) await choose(n);
    await click("migration-rules-preview");
    expect(texts("migration-empty-files")[0]).toMatch(
      /^Expense rules: .*header row only.*Income rules: .*Category mapping: .*"Preview".*without it\.$/s,
    );
    expect(texts("migration-rules-counts")).toEqual([]);
    expect(
      document.querySelector<HTMLButtonElement>('[data-testid="migration-rules-apply"]')?.disabled,
    ).toBe(true);

    await click("migration-to-transactions");
    await choose(0);
    await click("migration-history-preview");
    expect(texts("migration-empty-files")).toHaveLength(1);
    expect(texts("migration-history-load")).toEqual([]);
  });

  it("TC-MIG-008 row numbers are shortened to ranges", () => {
    expect(lineRanges([9, 2, 3, 4, 3]).map((r) => r.text)).toEqual(["2-4", "9"]);
    expect(lineRanges([])).toEqual([]);
  });
});
