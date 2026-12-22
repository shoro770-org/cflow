# Screen: Transactions

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **`nav.transactions` (“Transactions”)**. Wireframe: [transactions.html](../wireframes/transactions.html).

**Purpose.** The full ledger: find, understand, correct and approve transactions. Everything on the Overview drills down here.

**PRD coverage.** FR-DASH-03/04/08, FR-XC-01/02, FR-RUL-05/07/08/09/10/11, FR-APR-01..06, FR-DATE-01..04/07, FR-CAT-04, FR-IMP-08, FR-CHR-01, NFR-AUD-01, D-035, D-039, D-042.

## 1. Layout

```
Page header:  {nav.transactions} Transactions     ‹ {spec.dashboard.december} December 2026 ›[{period.month} Month▾]   {col.ledger.date} Date:({spec.ia.original} Original|{spec.ia.effective} Effective)   [{spec.categories.search} Search / ]  [{table.columns} Columns] [{spec.transactions.density} Density]
Quick views:  ( {table.filter.all} All 1,840 ) ( {spec.transactions.to_classify_12} To classify 12 ) ( {spec.transactions.awaiting_approval_230} Awaiting approval 230 ) ( {spec.transactions.manual_41} Manual 41 ) ( {spec.migration.internal_transfers} Internal transfers 18 )   + [{spec.transactions.grouping_none} Grouping: none▾]
Chip row:     {spec.global.provider_cal} Provider: Cal ×   {spec.transactions.category_food} Category: Food ×            {spec.global.showing_212_of} Showing 212 of 1,840      [{table.clearAll} Clear all]
Bulk bar (appears when rows are selected, replaces chip row position, sticky):
              {spec.transactions.5_transactions_selected} 5 transactions selected   [{queue.assign} Classify] [{approval.single.approve} Approve] [{spec.transactions.cancel_approval} Cancel approval] [{col.ledger.effective_date} Effective date] [{spec.transactions.apply_rules} Apply rules] [{spec.transactions.more} More ▾]   [{spec.global.select_all} Select all 212]  ×
Table:        ☐ | {col.ledger.approved} Approved | {col.ledger.date} Date | {col.ledger.description} Description | {spec.transactions.provider_account} Provider/account | {col.ledger.category} Category | {col.ledger.flag} Ma'aser flag | {col.ledger.amount} Amount | {col.ledger.classification_source} Classification source | {col.ledger.notes} Notes | {nav.import} Import | ⋮
Footer:       {spec.global.total_for_the_filter} Total for the filter: 212 {nav.transactions} Transactions · {dash.income} Income ₪... · {dash.expensesNet} Net expenses ₪... · {dash.net} Net ₪...
Details drawer (end side, 440 px) opens on row click.
```

**Quick views** are preset filters, not separate pages; each is a button with a live count and a pressed state. They compose with every other filter; counts reflect the current period and the other active filters.

## 2. Columns

Default visible columns; all are filterable and sortable (FR-XC-01) with the filter type in brackets (see [global-patterns §1](global-patterns.md)).

| Column | Content | Filter type | Notes |
|---|---|---|---|
| (select) | checkbox | none (exception) | Space toggles |
| `col.ledger.approved` (“Approved”) | `✓ {spec.ia.approved} Approved` / `○ {spec.approval.pending} Pending` (icon + text) | yes/no | FR-APR-01, filterable and sortable |
| `col.ledger.date` (“Date”) | one date. With an override: two lines: `15.12.2026` (muted, label `spec.ia.original` (“Original”)) and `18.12.2026` with the marker **`spec.ia.effective` (“Effective”)** (calendar-arrow icon + text, bold). The sort/filter basis follows the selector; an effective date set automatically at import for an installment row (D-059, FR-DATE-08) carries the marker "`spec.ia.effective` (“Effective”) · `spec.cash-flow.automatic` (“automatic”) (`col.ledger.installment_no` (“Installment”))" and its source (`nav.import` (“Import”) or `tx.history.filterUser` (“User”)) is shown in the tooltip and the drawer; the column header says "`col.ledger.date` (“Date”) (`spec.ia.original` (“Original”))" or "`col.ledger.date` (“Date”) (`spec.ia.effective` (“Effective”))" per the active basis. | date range | FR-DATE-02: two dates + marker, reason shown in the tooltip and drawer; a row without override shows no marker |
| `col.ledger.description` (“Description”) | provider description, `dir="auto"`, ellipsis, full text in tooltip | text | |
| `spec.transactions.provider_account_2` (“Provider / account”) | provider name + a user-given nickname of the account/card (e.g. "`import.provider.cal` (“Cal”) · `spec.import.card_a` (“Card A”)"). Card or account numbers are never displayed in full or in part | list | |
| `col.ledger.category` (“Category”) | the stored category "`spec.rules.parent` (“Parent”) › `spec.rules.sub` (“Sub”)", e.g. "`spec.ia.food` (“Food”) › `spec.ia.groceries` (“Groceries”)"; `spec.ia.unclassified` (“Unclassified”) with a `nav.queue` (“To classify”) text chip; a cancelled category shows the marker `spec.transactions.cancelled` (“Cancelled”) | list (tree, with empty) | click opens the inline picker (active categories only) |
| `col.ledger.category_rollup` (“Category in reports”) | the rolled-up category used by charts and reports (the replacement of a cancelled category, ADR 0018); shown by default only when some visible row differs, otherwise available in the column chooser | list (tree, with empty) | both category columns are filterable and sortable |
| `col.ledger.installment_no` (“Installment”) | for installment rows: "`spec.import.installment_3_of` (“Installment 3 of”) 12" (text), from the file, never editable (FR-IMP-08) | number range / text | the original date is the purchase date (D-047, D-059) |
| `col.ledger.flag` (“Ma'aser flag”) | `rules.flag.on` (“Flagged”) / `rules.flag.off` (“Not flagged”) (flag icon + text) | yes/no | FR-CHR-01 |
| `col.ledger.amount` (“Amount”) | signed, end-aligned: expense "−120.00 ₪" (neutral ink), income "+8,000.00 ₪" (positive hue), refund "+40.00 ₪" with the chip `charity.refund` (“refund”) | number range | amount stored exactly and positive, never rounded (D-044); sign is a display effect (D-018); for an unclassified credit the type is provisional and shows the chip `spec.import.temporary` (“Temporary”) (D-043) |
| `col.ledger.type` (“Type”) | `spec.transactions.income_expense_refund` (“Income / expense / refund”) (text) | list | hidden by default (derived from the sign); available in the column chooser |
| `col.ledger.classification_source` (“Classification source”) | `{tx.edit.source_value.rule} By rule #42`, `tx.edit.source_value.manual` (“Manual”), `tx.edit.source_value.migrated` (“Migrated”), `tx.edit.source_value.default` (“Automatic: unclassified”) | list | FR-RUL-05; click on #42 opens the rule |
| `col.ledger.notes` (“Notes”) | note text, ellipsis | text | |
| `nav.import` (“Import”) | file name or `spec.transactions.migrated_from_the_sheet` (“Migrated from the sheet”), `dir="auto"` | list | link filters by batch |
| (actions) | kebab: `spec.transactions.details_classification_approval_effective_date_create` (“Details, classification, approval, effective date, create rule, history”) | none (exception) | |

Hidden-by-default columns available in the chooser: `spec.transactions.type_cumulative_balance` (“Type, cumulative balance”) (computed, FR-XC-01), `col.ledger.id` (“Transaction ID”) (copyable, technical).

Internal transfers appear in the ledger (FR-CAT-04) with a muted text label "`spec.categories.internal_transfer` (“Internal transfer”) · `spec.categories.not_included_in_totals` (“Not included in totals”)". They are included in the list but excluded from the footer totals; the footer says so (`spec.transactions.excludes_18_internal_transfers` (“Excludes 18 internal transfers”)).

## 3. Grouping and sorting
- Group by: `spec.transactions.none` (“None”) | `col.ledger.category` (“Category”) | `col.ledger.provider` (“Provider”) | `period.month` (“Month”) (FR-DASH-04). Month uses the date basis. Group headers are collapsible, show count and subtotal; subtotals add up to the footer total.
- Default sort: date descending (by active basis), then amount.
- Multiple sort keys via Shift+click; the sort order chips appear next to the filter chips.

## 4. Selection and bulk actions
- Select via checkbox, Shift+click range, `Ctrl/Cmd+A` (all visible), then link `spec.transactions.select_all_n_transactions_in_the` (“Select all N transactions in the filter”) (selection by filter, FR-RUL-09).
- Bulk bar actions (single set, same meaning as for one row):
  - **`queue.assign` (“Classify”)**: opens the category/flag picker, applies as manual (FR-RUL-11). No reason is asked if every selected row is `spec.ia.unclassified` (“Unclassified”); if some are automatically classified the optional reason field is shown once for all (D-039). Preview level 2 when more than one row.
  - **`spec.transactions.approve_cancel_approval` (“Approve / cancel approval”)**: [approval spec](approval.md).
  - **`col.ledger.effective_date` (“Effective date”)**: set or clear for the selection, optional reason, impact preview (FR-DATE-01).
  - **`spec.transactions.apply_rules` (“Apply rules”)**: re-apply current rules to the selection, impact preview (FR-RUL-09/10): changed, unchanged, skipped manual, skipped approved with "include approved" option.
  - **`spec.transactions.more` (“More”)**: `spec.transactions.create_a_rule_go_to_the` (“create a rule, go to the transaction's import, remove the manual mark”) (`spec.ia.return_to_automatic_classification` (“Return to automatic classification”)).
- Bulk bar shows the count and stays visible while scrolling.

## 5. Details drawer (UXD-05)
Opens on the end side (left in RTL), 440 px, keeps the list visible and the row highlighted. `←/→` and `↑/↓` on the list move to the neighbouring row while the drawer is open (the drawer follows). `Esc` closes.

Header: description (full, `dir="auto"`), amount, provider · account, approval chip, and Prev/Next buttons.

Tabs:
1. **`spec.ia.classification` (“Classification”)** (Classification)
   - Category picker (typeahead over "`spec.rules.parent` (“Parent”) › `spec.rules.sub` (“Sub”)"; shows recent and the most used first), ma'aser flag toggle.
   - `spec.transactions.classification_source` (“Classification source”) panel: "`spec.transactions.by_rule_42` (“By rule #42”) (`spec.transactions.keyword_coffee` (“keyword ‘Coffee’”))" with link and "`spec.transactions.why_not_another_rule` (“Why not another rule”)?" (shows other matching rules greyed with their positions, uses the rule tester) / "`spec.transactions.classified_manually_by` (“Classified manually by”) <user>, 03.12" / `spec.transactions.migrated_from_the_sheet_2` (“Migrated from the sheet”).
   - A banner if approved: "`spec.approval.approved_transaction_the_change_is_recorded` (“Approved transaction. The change is recorded and it stays approved”)." (FR-APR-06).
   - Optional field "`import.col.reason` (“Reason”) (`spec.prd.optional` (“optional”))" appears only when the previous category was an automatic category other than `spec.ia.unclassified` (“Unclassified”) and the user changes the category (FR-RUL-11, D-039). Hidden when the current category is `spec.ia.unclassified` (“Unclassified”).
   - `spec.ia.create_a_rule_from_this_fix` (“Create a rule from this fix”) expander: keyword (prefilled, editable), position (before/after a chosen rule, default: right after the system rules of the matching list; UXD-12, D-132), live count of other matching transactions (FR-RUL-07).
   - `spec.ia.return_to_automatic_classification` (“Return to automatic classification”) (only when manual): clears the manual mark; the row follows the rules again; audited.
   - Internal-transfer and charity categories show a short explanation line.
2. **`spec.ia.dates` (“Dates”)** (Dates)
   - `period.basisOriginal` (“original date”) read only with a lock icon: "`spec.transactions.from_the_file_cannot_be_changed` (“From the file. Cannot be changed”)."
   - `col.ledger.effective_date` (“Effective date”): date field + `table.filter.clear` (“Clear”); its **source** ("`nav.import` (“Import”) · `col.ledger.installment_no` (“Installment”)" when set automatically at import, FR-DATE-08, or `tx.history.filterUser` (“User”)); "`import.col.reason` (“Reason”) (`spec.prd.optional` (“optional”))"; a short line "`spec.transactions.affects_only_views_by_effective_date` (“Affects only views by effective date”) (`spec.transactions.such_as_cash_flow` (“such as cash flow”)). `spec.transactions.charity_uses_the_original_date` (“Charity uses the original date”)." Existing override and its reason are shown with the marker.
3. **`col.ledger.notes` (“Notes”)** (Notes): free text, saved on blur; `spec.transactions.notes_are_not_overwritten_by_an` (“Notes are not overwritten by an import”).
4. **`tx.edit.history` (“History”)** (History): the audit timeline ([global-patterns §7](global-patterns.md)) for this transaction: classification, flag, notes, effective dates, approvals.
5. **`spec.transactions.technical_details` (“Technical details”)**: transaction ID, import (link), occurrence info, effective vs original (copyable). Collapsed by default.

Footer of drawer: [`approval.single.approve` (“Approve”)] (or [`spec.transactions.cancel_approval` (“Cancel approval”)]) as primary when the row is classified; for an unclassified row the button is disabled with the visible reason `spec.transactions.a_transaction_that_is_not_classified` (“A transaction that is not classified cannot be approved”) (FR-APR-01).

Autosave vs explicit save: category, flag, approval and dates apply on a clear commit action (picker selection / `tx.edit.save` (“Save”)); notes autosave on blur. Each commit shows an undo toast.

## 6. States

| State | Behavior |
|---|---|
| Empty ledger | "`spec.global.no_transactions_yet_start_by_importing` (“No transactions yet. Start by importing a file”)." [`spec.cash-flow.import_a_file` (“Import a file”)] |
| No results | "`spec.dashboard.no_transactions_match_the_filter` (“No transactions match the filter”)." + chips + [`table.clearAll` (“Clear all”)] |
| Loading | Skeleton rows; header and quick views present |
| Error | Banner with retry; the filter and sort state is kept |
| Partial | If counts of quick views fail, rows still load; counts show "–" |
| Saving a row | The row shows `spec.global.saving` (“Saving”) then settles; failure restores the previous value and shows an inline error with [`table.retry` (“Try again”)] |
| Concurrent change (another tab or device) | A banner `spec.transactions.the_data_in_the_list_changed` (“The data in the list changed. Refresh”) (no silent reorder under the cursor) |

## 7. Validation and messages
- Approving an unclassified row: refused with the message in [global-patterns §8](global-patterns.md); in a bulk action unclassified rows are listed as skipped, not as an error (FR-APR-02).
- Effective date earlier than the original date is allowed (the PRD does not restrict it); a gentle note `spec.transactions.the_effective_date_is_earlier_than` (“The effective date is earlier than the original”) is shown, not blocking. Far dates (more than 12 months from the original) show a non-blocking warning "`spec.transactions.the_date_is_far_from_the` (“The date is far from the original. Make sure it is correct”)." **Proposal** to avoid typos.
- Notes: no length limit shown below 2,000 characters; counter beyond.

## 8. Keyboard
`↑/↓` row focus · `Space` select · `Shift+↑/↓` extend selection · `Enter` open drawer · `A` approve/unapprove · `C` open category picker for the focused row · `D` effective date · `N` focus notes in the drawer · `/` search · `Esc` close · `Alt+↓` filter on focused header. Letter keys are inactive while typing.

## 9. Filter and sort coverage check (FR-XC-01)
Every column above carries its filter and sort. The hidden computed column `col.ledger.running_balance` (“Running balance”) is sortable and filterable too. The only controls without sort/filter are checkbox, drag-free action menu. Totals follow filters (FR-XC-02).

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
- 2026-12-21: Rule from a fix: default position right after the system rules (D-132).
