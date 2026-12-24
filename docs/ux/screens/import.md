# Screen: Import (new import)

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **`nav.import` (“Import”)** (tab `import.areaTabs.new` (“New import”); the other tab is import history, [import-history-undo.md](import-history-undo.md)). Wireframe: [import.html](../wireframes/import.html).

**Purpose.** Bring a provider export into the ledger safely: choose the provider, see what will happen, confirm, read the report. Nothing is saved until the person confirms.

**PRD coverage.** FR-IMP-01..11, FR-IMP-12/13 (via history), FR-IMP-14 (credit handling shown in preview), FR-RUL-04, FR-XC-01, NFR-SEC-03, D-010, D-015, D-019.

## 1. Flow (stepper)

The page shows a 3-step stepper (steps run right to left in RTL; the active step has text, a number and a bold style, not only color):
**① `import.steps.file` (“File and provider”) → ② `import.steps.preview` (“Preview”) → ③ `import.steps.report` (“Report”)**

Browsing away or closing the tab during ② discards the held file (FR-IMP-05, FR-IMP-11); a notice says so: "`spec.import.the_file_is_stored_temporarily_only` (“The file is stored temporarily only for the preview and deleted after approval, cancellation or after some time”)."

### Step ① File and provider
```
┌ {spec.import.drag_a_file_here_or} Drag a file here or [{spec.import.choose_a_file} choose a file]         xlsx {spec.import.or} or csv ┐
└──────────────────────────────────────────────────────┘
Provider:  ( ) Discount  ( ) Poalei Agudat Israel  ( ) Cal  ( ) Isracard  ( ) Max
      (a radio group of provider cards; bank vs card shown as a small label)
[{spec.import.automatic_detection_this_looks_like_cal} Automatic detection: this looks like ‘Cal’.  [{spec.import.yes_cal} Yes, Cal]  [{spec.import.no_choose_another} No, choose another]]
                                                    [ {import.continue} Continue ] (disabled until file + provider are set)
```
- The provider radio group is **never preselected silently** (FR-IMP-02). After a file is dropped, auto-detect may show a suggestion banner; clicking `spec.import.yes_cal` (“Yes, Cal”) selects it; the person can also pick another provider directly. The `import.continue` (“Continue”) button stays disabled with the reason beneath it: `spec.import.choose_a_file_and_a_provider` (“Choose a file and a provider”).
- **What the files look like (import-formats.md)**: Isracard and Max .xlsx files have a preamble above the header row, one header row, the data rows and a footer (a totals row or legal text). The template skips the preamble and stops at the footer; the preview says so in one line "N opening rows and a summary row were skipped. They are not counted as transactions." and never counts them as unparseable. Dates are text in provider patterns (Isracard `dd.mm.yy`, Max `dd-mm-yyyy`); a date that does not fit the template pattern is listed as unparseable with the reason "Invalid date". The card holder's name in the Isracard preamble is never read, stored or shown.
- **Cards in the file**: an Isracard file is **one card** (identified by the last digits in the preamble); a Max file may hold **several cards** ("All cards"). The preview groups rows by the household's card nickname ("Card A · 120 rows", "Card B · 92 rows") and the person confirms the mapping. Digits are never displayed (not even partly): a card that is not yet known appears as "New card in file" with a field "Card name" (nickname), then is remembered.
- **Account / card** (aligned with the Architect's import pipeline, ADR 0017): after the provider, a second select `import.account.label` (“Account / card”) appears only when the file itself does not identify the account; it lists the household's accounts of that provider by nickname (e.g. "`import.provider.cal` (“Cal”) · `spec.import.card_a` (“Card A”)") plus "`import.account.add` (“Add another account or card”)", which opens a short form in place (nickname, optional opening balance; FR-MGT-07). With no account of that provider the form shows at once. After it is saved the new account is chosen and the file stays chosen. When the file identifies the account, the screen shows it as read-only text and the person can correct it.
- Provider list comes from the templates (FR-IMP-03): Discount, Poalei Agudat Israel (banks); Cal, Isracard, Max (cards). There is no other provider in V1 and none foreseen (D-071). A provider whose template is not ready is shown disabled with "Template not ready yet" and a link to the template screen. The Isracard and Max templates are based on the structure of real sample files ([import-formats.md](../../reference/import-formats.md)); the other providers follow when their samples are used.
- File validation on drop (FR-IMP-01, NFR-SEC-03): type (xlsx/csv), size limit, readable. Failure message: "`spec.global.only_xlsx_or_csv_files_can` (“Only xlsx or csv files can be imported. No data was changed”)." File names are shown to the person on this screen but never in error detail text (FR-IMP-11); error messages reference `spec.import.the_file` (“The file”).
- One file per import (one batch per file, FR-IMP-10). If several files are dropped, the screen takes none and says `spec.import.import_one_file_at_a_time` (“Import one file at a time. You can start with the first”). UXD-14 proposes a multi-file queue to speed up the monthly routine.

### Step ② Preview (nothing saved yet)
A page-wide banner: "`spec.import.this_is_a_preview_nothing_is` (“This is a preview. Nothing is saved yet”)."

```
{import.summary.label} Summary      [ 212 {import.tabs.new} New ]   [ 38 {import.tabs.duplicate} Duplicates ({spec.ia.will_be_skipped} Will be skipped) ]   [ 2 {col.history.rows_unparseable} Unreadable ]
{spec.import.file_date_range} File       date range: 01.11.2026 {table.filter.max} To 30.11.2026 · {col.history.export_at} Export date: 01.12.2026 08:14 ({spec.import.if_known} if known)
{spec.import.expected_classification_190_by_rules} Expected classification 190 by rules · 22 {spec.import.will_stay_unclassified} will stay unclassified ({spec.import.of_them_7_bit_paybox} of them 7 bit/paybox)
{spec.import.credit} Credit      9 {spec.import.credits_count_temporarily_as_refunds_until} Credits count temporarily as refunds until classified (FR-IMP-14, D-043)
{col.ledger.notes} Notes      "{spec.import.the_date_range_overlaps_the_import} The date range overlaps the import from 14.11" · "{spec.import.between_the_previous_import_of_this} Between the previous import of this provider ({spec.import.to_31_10} to 31.10) {spec.import.and_the_file_there_is_no} and the file there is no gap"
{spec.dashboard.table} Table       [{import.tabs.new} New | {import.tabs.duplicate} Duplicates | {col.history.rows_unparseable} Unreadable]  tabs, each a data table
```
- The three summary counts are tabs of the table below. Counts are numbers with text labels.
- **`import.tabs.new` (“New”)**: sample of the new rows (first 50 with `spec.import.show_all` (“Show all”) paging), columns: row number, date, description, amount (signed), expected category (by rules; `spec.ia.unclassified` (“Unclassified”) when none), flag. Sortable/filterable (FR-XC-01). This is a preview of what the rules will do; no guessing.
- **`import.tabs.duplicate` (“Duplicates”)**: rows that already exist; per row the matching existing transaction (date, description, amount, its category) and a link to it (FR-IMP-06 AC). Statement: "`spec.import.these_already_exist_and_will_not` (“These already exist and will not change: their classification, flag, notes, effective date and approval stay”)." (FR-IMP-06 ACs).
- **`col.history.rows_unparseable` (“Unreadable”)**: row number and reason, e.g. `spec.import.row_57_invalid_date` (“Row 57: invalid date”), `spec.import.row_61_missing_amount` (“Row 61: missing amount”) (FR-IMP-09). No file name in these messages. The valid rows are still importable after confirmation.
- `spec.import.expected_classification` (“Expected classification”) and `spec.import.range_overlap` (“Range/overlap”) are computed from the parsed rows and existing data; they are informational (**Proposal**: derived, no new data stored). The date-range and overlap notes help catch "wrong month" mistakes before commit (J-C).
- **Credits (D-043)**: a credit is income or a refund according to the KIND of the category it lands in; a matching rule decides (income list, then expense list). A credit that matches no rule is `spec.ia.unclassified` (“Unclassified”) and is counted **provisionally** (as a refund if the description has the wording `spec.prd.credit_refund_wording` (“Credit (refund wording)”) or it is a card credit, otherwise as income) until classified. The preview says so in one line, and the `import.tabs.new` (“New”) table shows such rows with a `spec.import.temporary` (“Temporary”) text chip next to the amount type.
- **Amount precision (D-053)**: a row whose amount has more than two decimals is **not** rounded; it appears in "Not read" with the reason "Amount precision: more than two digits after the decimal point" (reason code `amount_precision`).
- **Foreign currency**: a row whose charge currency is not the shekel is **not** imported silently; it is listed in "Not read" with "Charge currency is not the shekel" (the charge amount is the ledger amount; foreign-currency handling is unverified, import-formats.md).
- **Isracard billing date**: an Isracard row has no per-row billing date. An installment row from Isracard therefore gets no automatic effective date and appears in a short list in the report: "N installments without a billing date. No effective date was set for them." (D-059; import-formats.md "Still to be verified"). Max rows carry a billing date, so Max installment rows get the automatic effective date as described below.
- **Card dates (D-047)**: for a card file the date shown and stored is the **purchase date**, never the billing date; the preview column header says `spec.import.purchase_date` (“Purchase date”) for card providers.
- **Installments (D-059, FR-DATE-08, FR-IMP-08)**: each installment line is its own transaction with its own row in the preview, shown with "`spec.import.installment_3_of` (“Installment 3 of”) 12", the purchase date as its date, and an **automatic effective date equal to the billing date** (source `nav.import` (“Import”), reason `col.ledger.installment_no` (“Installment”)), displayed with the marker "`spec.ia.effective` (“Effective”) · `spec.cash-flow.automatic` (“automatic”)". The preview says once: "`spec.import.installments_are_recorded_as_separate_transactions` (“Installments are recorded as separate transactions. Their effective date is set automatically to the billing date and affects only cash-flow views. Charity counts by the purchase date”)." A count chip "`spec.import.installments` (“Installments”) 14" appears among the summary details. Setting the effective date for all card rows is off in V1 (D-055); no control for it.
- **Adoption step (D-057, FR-MIG-07), one-time, shown only when relevant**: when an incoming row is not a duplicate by ID but resembles an unmatched legacy (migrated) row (same provider and account, same direction, exact same amount and date, looser description match), the preview adds a tab `spec.import.matches_to_history` (“Matches to history”) next to the others. Summary chips: "`spec.import.duplicates_by_identifier` (“Duplicates by identifier”) N · `spec.import.suggested_matches` (“Suggested matches”) M · `import.tabs.new` (“New”) K". Each proposed pair is a **group** shown side by side (legacy row left/start, incoming row right/end) with the differing fields highlighted by text (`spec.import.different_description` (“Different description”)) and per group controls `approval.single.approve` (“Approve”) / `spec.import.reject` (“Reject”); plus `spec.import.approve_all` (“Approve all”) and `spec.import.reject_all` (“Reject all”). Confirmed: the incoming row is **not inserted**; the legacy row takes the incoming row's ID (an audited re-key) and the row stops being marked "`tx.edit.source_value.migrated` (“Migrated”) · `spec.import.not_yet_matched` (“not yet matched”)". Rejected: the incoming row is inserted as new. Nothing is merged silently; the primary button states all three sizes (`spec.import.import_212_new_and_match_9` (“Import 212 new and match 9 history rows”)). Installment rows from legacy data always go through this step. The step disappears when no legacy rows remain unmatched.
- **Identical-row groups**: when the file contains rows that look exactly alike (same date, amount and description), the preview lists them as `import.warn.groups` (“Identical-row groups”) with the count per group and the sentence "`spec.import.identical_rows_count_as_separate_transactions` (“Identical rows count as separate transactions. If the file was cut mid-day, some may be missing”)." (FR-IMP-12, R-007). Informational, never blocking.
- Warnings (non-blocking, text with icon): the file holds rows of several cards and all go to the chosen one (a count, never the digits); new rows that another account of the same company already holds, which would count twice; file range far from the provider's latest import; zero new rows ("`spec.import.the_file_adds_no_new_transactions` (“The file adds no new transactions. It was probably imported already”)."); all rows unparseable (blocking: the confirm button is replaced by `import.cannot` (“Cannot import”)).
- Actions: [`settings.charity.cancel` (“Cancel”)] (secondary, discards the file, ledger unchanged) and primary **[`spec.ia.import_212_transactions` (“Import 212 transactions”)]**. Back to ① keeps the provider and re-parses when changed (`spec.import.provider_changed_the_file_was_read` (“Provider changed, the file was read again”)).
- Changing the provider here reruns parsing; the counts update with a short loading state.

### Step ③ Report
```
✓ {import.report.done} The import is complete                                  (static, slot.success.import)
{col.history.rows_added} Added 212 · {spec.import.38_duplicates_skipped} 38 duplicates skipped · {col.history.rows_unparseable} Unreadable 2           (the same counts as the preview; they must match)
{spec.import.of_them_22_unclassified} of them 22 unclassified                                [ {spec.ia.classify_the_22} Classify the 22 ]  (primary)
[ {spec.import.see_the_added_transactions} See the added transactions ]  [ {approval.batch.approve} Approve the import ]  [ {import.history.undo} Undo import ]  [ {import.report.another} Import another file ]
```
- The report lists: added count, duplicates skipped (with a `spec.import.show` (“Show”) link to the list incl. the matching existing ID per row), unparseable rows (row number and reason), range, batch label ("`spec.import.cal_import` (“Cal import”), 01.12.2026").
- `approval.batch.approve` (“Approve the import”) (approve all classified rows of this batch, FR-APR-02) opens the approval preview; unclassified rows are listed as skipped.
- `import.history.undo` (“Undo import”) is available directly from the report (with the standard undo dialog, [import-history-undo.md](import-history-undo.md)).
- The report remains available in the history; it is not a one-time screen.

## 2. States

| State | Behavior |
|---|---|
| First visit (no imports yet) | Step ① with a short explanation: "`spec.import.export_the_file_from_the_bank` (“Export the file from the bank or credit-card site, choose a provider here, and see a preview before anything is saved”)." |
| Parsing | Stepwise status: `spec.import.reading_the_file` (“Reading the file”) → `spec.import.checking_duplicates` (“Checking duplicates”) → `spec.import.classifying` (“Classifying”). `slot.loading.import`. Cancel is safe (nothing saved). Timeout message after 60 s. |
| Preview with zero new rows | Warning above, confirm button disabled (`import.confirmDisabledNone` (“Nothing to import”)). |
| Preview with unparseable rows | Allowed; tab "Not read" is highlighted with a count badge. |
| Upload error (wrong type, corrupt, too large, password protected) | Inline message at the drop area with the cause and the fix; nothing changed. |
| Commit failure | Banner `spec.import.the_import_did_not_finish_no` (“The import did not finish. No transaction was saved”) only when true (transaction is all-or-nothing from the person's point of view); retry keeps the held file if it still exists, else asks to drop it again. **Needs an architecture guarantee**: import commit is atomic. |
| Session timeout in preview | "`spec.import.the_file_was_deleted_for_privacy` (“The file was deleted for privacy. Choose it again”)." (FR-IMP-05) |
| Partial success | Report shows added, skipped and unparseable together; never a bare `spec.import.succeeded` (“Succeeded”). |
| Success | Report as above. |

## 3. Validation and messages
- No provider chosen: the button is disabled and the field group shows `spec.import.choose_a_provider` (“Choose a provider”) on attempt.
- Unsupported type: message above.
- Provider mismatch detected (file looks like another provider): non-blocking, "`spec.import.the_file_looks_like_cal_not` (“The file looks like ‘Cal’, not ‘Isracard’. Continue with your choice”)?" with [`spec.import.change_to_cal` (“Change to Cal”)] [`spec.import.continue_as_is` (“Continue as is”)] (the user's choice always wins, FR-IMP-02).
- Duplicate-only file: informational.

## 4. Keyboard and accessibility
- The dropzone is also a button (`Enter`/`Space` opens the file picker).
- The provider radio group uses arrow keys (RTL-aware); the stepper is not a control, only a status list (`aria-current="step"`).
- Counts and warnings are announced when parsing completes ("`spec.ia.212_new_found` (“212 new found”), 38 `import.tabs.duplicate` (“Duplicates”), 2 `col.history.rows_unparseable` (“Unreadable”)").

## 5. Fields summary

| Field | Type | Required | Notes |
|---|---|---|---|
| File | upload | yes | xlsx/csv; size limit |
| Provider | radio group | yes | explicit choice; detection only suggests |
| Confirm | button | - | repeats the number of rows |

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
- 2026-12-16: Providers are Discount, Poalei Agudat Israel, Cal, Isracard, Max (Amex is not a provider, D-071); import UI aligned with reference/import-formats.md.
