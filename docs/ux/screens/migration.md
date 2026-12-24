# Flow: History migration (2026)

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **`spec.ia.migrate_history` (“Migrate history”)** (under `spec.ia.manage` (“Manage”)). One-time guided wizard; stays available (re-runnable safely). Wireframe: [migration.html](../wireframes/migration.html).

**Purpose.** Bring the 2026 classified history and the rules/mapping from the legacy sheets into cflow, and prove the figures match.

**PRD coverage.** FR-MIG-01..05, FR-MIG-07 (owner-run compatibility check), D-048 (06 withdrawn), FR-APR-07, FR-DATE-05, D-011, D-012, D-034, FR-DASH-05, R-004.

The mechanism by which the sheet data reaches the wizard is an Architect decision; this spec assumes the wizard receives it as files or a prepared dataset and shows previews exactly as for imports.

## 1. Wizard (stepper, 5 steps)
**① `spec.migration.explanation` (“Explanation”) → ② `spec.migration.rules_and_categories` (“Rules and categories”) → ③ `nav.transactions` (“Transactions”) → ④ `spec.migration.compatibility_check` (“Compatibility check”) → ⑤ `spec.migration.amount_comparison` (“Amount comparison”)**

### ① Introduction
Three short statements:
- "`spec.migration.migrating_from_the_sheet_classification_rules` (“Migrating from the sheet: classification rules, category mapping and the 2026 transactions with their classification, flag and notes”)."
- "`spec.migration.everything_is_carried_over_as_is` (“Everything is carried over as is. Nothing is reclassified”)."
- "`spec.migration.classified_transactions_are_migrated_as_approved` (“Classified transactions are migrated as approved. Transactions not classified in the sheet stay unclassified and pending”)."
Plus: "`spec.migration.you_can_run_it_again_without` (“You can run it again without duplicating data”)." Primary [`spec.migration.start` (“Start”)].
Each file in the list of files to prepare has a link `migration.template.download` (“Download template”), and so does each file field of steps ② and ③. A template holds the header row only, so there is nothing to delete and no example can be migrated by mistake (owner, 2026-12-24). Under each file field a table shows what to write in each column (`migration.layout.rule.*`: what is required, the allowed values, the formats) and two to four rows that are plainly examples; it is closed for the optional file of step ②. Under each file field one short text (`migration.fileHint.*`) says what the file holds; for the optional transactions sheet of step ② it also says what the file does there (tells income categories from expense ones, moves no transaction), names the step that moves the transactions by its title, says that the chosen file is carried over to it, and what happens without it.

### ② Rules and categories
- Preview counts: expense rules (about 300), income rules (few), parent categories (about 19), sub categories.
- **Why the order matters**: `migration.rules.order` says that the rules keep the order of the file because the first matching rule wins, with an example.
- **Clean-up report** (FR-MIG-03), `migration.cleanup.title` (“Rules that need no migration”): first one sentence per reason with its count (`migration.cleanup.why.*`: duplicates, payment apps that a built-in rule covers, rows without a keyword) that says what happens instead, and “nothing is lost” only where that is true; then a table with the rule's keyword, its category, its file and row, and the reason. A duplicate shows the row and keyword of the rule it repeats. No alarming wording such as “removed” (owner, 2026-12-24).
- The migrated rules remain editable afterwards (FR-MIG-03 note); link `spec.migration.to_the_classification_rules` (“To the classification rules”).
- Primary [`spec.migration.continue` (“Continue”)] (nothing is written yet) or [`spec.migration.migrate_rules_and_categories` (“Migrate rules and categories”)] if the wizard writes per step. UXD-15: one save at the end of the previews.

### ③ Transactions
- Preview: count and date range of the source (FR-MIG-01 AC), count classified (arrive approved), count unclassified (arrive unapproved, FR-APR-07), count with notes. Legacy **refunds and internal transfers migrate as rows** like any other transaction (D-048), using the same ID algorithm as imports (D-049: the provider reference is optional and not part of the ID); the preview lists their counts separately ("`spec.migration.refunds` (“Refunds”) 41 · `spec.migration.internal_transfers` (“Internal transfers”) 18"). How the sheet represents them is the owner's Q-041 and is recorded in the migration specification before the run; if it is not yet known the step shows `spec.migration.representation_of_refunds_and_transfers_pending` (“Representation of refunds and transfers: pending approval”) and run is disabled. No reclassification statement repeated.
- A sample table (first 50) with source category and flag as in the sheet.
- Run button repeats the size: "`spec.migration.migrate` (“Migrate”) 5,230 `nav.transactions` (“Transactions”)". Progress bar with stepwise text during the run (`slot.loading.migration`).
- On a re-run: "`spec.migration.the_migration_was_already_done_0` (“The migration was already done. 0 transactions added”), 5,230 `spec.migration.exist` (“exist”)." (FR-MIG-05 AC, shown as a success state, not an error).

### ④ In-app compatibility check (owner-run, FR-MIG-07, D-048, D-057)
Before the migration is accepted, the owner runs a **dry run in the app** (nothing is written): upload a small real export for a period the legacy sheet also covers (held transiently, never stored, FR-IMP-11; real data never enters the repository or builder sessions). The result is a three-line report: "`spec.migration.match_by_identifier` (“Match by identifier”) N", "`spec.migration.match_only_in_the_loose_comparison` (“Match only in the loose comparison M”) (`spec.migration.the_differing_fields_are_shown_here` (“the differing fields are shown here on screen”))", "`spec.migration.no_match` (“No match”) K". Rows matched only loosely list the differing fields side by side. Only pass/fail and counts are recorded. The step ends with `spec.migration.passed` (“Passed”) or `spec.migration.a_match_is_needed` (“A match is needed”); when legacy and export differ, the person is pointed to the one-time **adoption step** inside the normal import preview ([import](import.md)). Migrated rows not yet matched carry the text marker "`tx.edit.source_value.migrated` (“Migrated”) · `spec.import.not_yet_matched` (“not yet matched”)" in lists. Acceptance of the migration waits for this check for the providers where an export exists.

### ⑤ Reconciliation (FR-MIG-02)
```
{spec.migration.comparison_between_the_sheet_and} Comparison between the sheet and cflow · {spec.migration.always_by_original_date} Always by original date  (info: "{spec.migration.the_comparison_is_not_affected_by} The comparison is not affected by effective dates or by the date-basis choice")
✓ {spec.ia.everything_matches} Everything matches: 0 {spec.migration.differences} Differences                         (success slot.success.reconcile)
or
⚠ {spec.migration.3_differences_found} 3 differences found                               [list]
Matrix: {col.ledger.category} Category × {period.month} Month; each cell shows migrated; hover shows source; a differing cell is outlined and carries a "≠" text mark.
Table of differences: {col.ledger.category} Category | {period.month} Month | {spec.migration.sheet} Sheet | cflow | {settings.charity.diffCol} Difference
```
- Toggle "`spec.migration.view_differences_only` (“View: differences only”) | `table.filter.all` (“All”)". The matrix and the differences table are data tables (FR-XC-01).
- The reconciliation lists legacy refunds and internal transfers as their own lines (D-048, FR-MIG-02) and shows exact amounts. Q-041 (how the sheet represents them and whether its totals include transfers and unclassified rows) is shown as a note when open.
- Download or print of the report is **Later** (export is out of V1 scope); the report stays viewable in the screen.
- If differences exist: wording points to likely reasons without guessing: "`spec.migration.some_transactions_in_the_sheet_may` (“Some transactions in the sheet may not have been migrated, or the amounts in the sheet differ”)." (R-004) and a link `spec.migration.see_transactions_in_the_category_and` (“See transactions in the category and month”), never an automatic fix.

## 2. States

| State | Behavior |
|---|---|
| Not started | Intro + [`spec.migration.start` (“Start”)]; Overview shows a link on first visit with no data |
| Preview with problems | Rows that cannot be read are listed by file, then by problem. Each problem is one line: the column (the letter the spreadsheet shows, and its name), the rows as ranges, what is accepted there and how to fix it. Below them: the column order the file needs and, from 10 rows on, the likely cause (`migration.problem.manyRows`). A reason code never reaches the screen |
| A file with a header row only | The file by its label, that it has no rows yet, and to fill it in and choose it again or, for the rules and the mapping, to go on without it (`migration.empty.*`). Nothing can be migrated from it |
| A whole file refused | The file by its label, what is wrong with it and what to do (`migration.error.*`) |
| Rules or mapping blocked | Each problem once, with its fix, the categories it concerns and the rules that name them, by row and keyword (`migration.issue.*`). A parent category of both kinds shows its sub categories by kind |
| Running | Progress with stepwise text, cancel disabled once writing starts |
| Completed with zero differences | Success state |
| Completed with differences | Warning state with list |
| Already done | Intro replaced by the summary of the previous run (time, counts, reconciliation result) and [`spec.migration.run_again` (“Run again”)] |
| Error | Banner: what failed, and whether data was written (`spec.migration.no_data_was_written` (“No data was written”) only if true) |

## 3. Keyboard and accessibility
Stepper is status only; each step is a heading; tables standard; the differences matrix announces `settings.charity.diffCol` (“Difference”) in text, not by color.

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-24: Step ② and section 2: problems and the clean-up report in plain words, with the rule itself, its row and the fix (owner request).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
- 2026-12-24: Templates (header row only) to download next to each file the wizard asks for, the rule of each column with example rows, and a short explanation of each file (owner requests).
