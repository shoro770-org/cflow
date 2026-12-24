# cflow information architecture and user journeys

Status: draft
Date: 2026-12-15
Owner: UX designer

Navigation, naming and the end-to-end journeys of V1. Principles and rules: [ux-overview.md](ux-overview.md). Screen specs: [screens/](screens/).

## 1. Navigation map

One persistent navigation column (on the right in Hebrew/RTL, on the left in English/LTR). Six areas, ordered by the monthly routine, with "Manage" last. Settings-like screens live under Manage so the main column stays short.

```
cflow  [household name]
│
├─ 1  {nav.overview} Overview            Overview            (default landing page)
├─ 2  {nav.transactions} Transactions           Transactions        all transactions; quick views; details drawer
├─ 3  {nav.queue} To classify  (12)     To classify         the work queue, with a live count badge
├─ 4  {nav.charity} Charity             Charity             required, donated, remaining, running balance, drill-down
├─ 5  {spec.ia.cash_flow} Cash flow            Cash flow           monthly income/expenses/net on the effective-date basis
├─ 6  {nav.import} Import            Import              new import, import history (with undo)
│
└─ 7  {spec.ia.manage} Manage            Manage  (expands)
      ├─ {nav.categories} Categories          Categories
      ├─ {nav.rules} Classification rules         Classification rules
      ├─ {nav.templates} Provider templates       Provider templates
      ├─ {nav.settings} Settings            Settings (language and direction, extra percentage, opening balances, flags)
      └─ {spec.ia.migrate_history} Migrate history     History migration (one-time wizard, 2026)

Bottom of the column: user menu (display name, sign out), help/shortcuts "?", and the reserved assistant slot (empty in V1).
```

Naming rules:
- Hebrew labels are the source; English labels shown in this document are glosses and will be the English catalogue.
- "To classify" is its own area because it is the most repeated job; it is also reachable from the Overview and from the Transactions quick views.
- Approval has no area of its own. It is an action everywhere (row, selection, month, import) and a quick view `spec.ia.awaiting_approval` (“Awaiting approval”).
- Reports not in V1 (period comparison, forecast, user-built charts) get no placeholder in the navigation; a disabled item would add noise.

| Area (he) | English | Primary job | PRD |
|---|---|---|---|
| `nav.overview` (“Overview”) | Overview | J4, J5, start of J1-J3 | FR-DASH-01..09 |
| `nav.transactions` (“Transactions”) | Transactions | J5, J6, J3 | FR-DASH-03/04, FR-XC, FR-RUL-08/09/11, FR-APR, FR-DATE |
| `nav.queue` (“To classify”) | To classify | J2 | FR-RUL-06, FR-DASH-06 |
| `nav.charity` (“Charity”), only for a user who tracks charity (FR-SET-07) | Charity | J4 | FR-CHR-01..10, FR-DASH-07 |
| `spec.ia.cash_flow` (“Cash flow”) | Cash flow | J9 | FR-DASH-10, FR-DATE |
| `nav.import` (“Import”) | Import | J1, J7 | FR-IMP |
| `spec.ia.manage` (“Manage”) > `nav.categories` (“Categories”) | Categories (cancel with replacement, delete only if never used, D-056; screens still to be specified by UX) | J8 | FR-CAT, FR-MGT-01 |
| `spec.ia.manage` (“Manage”) > `nav.rules` (“Classification rules”) | Rules | J8 | FR-RUL, FR-MGT-02 |
| `spec.ia.manage` (“Manage”) > `nav.templates` (“Provider templates”) | Provider templates | rare | FR-IMP-03/04, FR-MGT-03 |
| `spec.ia.manage` (“Manage”) > `nav.settings` (“Settings”) | Settings | J10 | FR-SET, FR-MGT-04, FR-CHR-03, FR-APR-09 |
| `spec.ia.manage` (“Manage”) > `spec.ia.migrate_history` (“Migrate history”) | History migration | one-time | FR-MIG |

### Cross-links (a person should never have to navigate by memory)
- Overview "unclassified" tile, the nav badge and the month strip all lead to To classify.
- Any category name, anywhere, is a link to Transactions filtered by that category and the current period and basis.
- Any import batch name is a link to Transactions filtered by that batch.
- Any charity figure is a link to its drill-down list (FR-CHR-09).
- A rule number in a transaction's "why" label is a link to that rule in the Rules screen.

### Global elements
- **Page header**: title, optional subtitle, period selector and date-basis selector where the data depends on them, page primary action.
- **Global search box** at the top of the content area (shortcut `/`): searches transaction descriptions and notes, jumps to Transactions with a "contains" filter. It is a shortcut to the filter in P6, not another search model.
- **Toast area**, **dialog layer** and **details drawer** are shared across screens ([global-patterns.md](screens/global-patterns.md)).
- **Sign-in screen** and session expiry (NFR-PRIV-01): one simple screen; its mechanism is the Architect's decision, see global patterns.

## 2. State carried between screens
- Period and date basis: remembered per view during the session (FR-DATE-04). Switching area keeps each view's own choice; "Reset to this month" is always available. The Cash flow view starts on the effective basis; all others on the original basis.
- Filters: each list keeps its filters while the user navigates within the session; a banner `table.filter.active` (“filtered”) with a clear button is always visible when any filter is on.
- Sorting, grouping, density: remembered per list in the browser.

## 3. Key journeys

Each journey lists the steps, the screens, and the PRD hooks. "System" lines are what the product says or shows.

### J-A The monthly routine (import, classify, approve, check charity)

Trigger: it is early in the month; the person opens cflow.

1. **Overview** opens. The month strip shows (invented data): "`spec.ia.cal_updated_to` (“Cal: updated to”) 30.11", "`spec.ia.discount_updated_to` (“Discount: updated to”) 28.11", `spec.ia.isracard_no_import_this_month` (“Isracard: no import this month”), "12 `nav.queue` (“To classify”)", "230 `spec.ia.awaiting_approval` (“Awaiting approval”)", "`charity.toDonate` (“Remaining to donate”) ₪1,300". The primary button of the strip is the first unfinished step: `spec.ia.import_files` (“Import files”).
2. **Import** (`nav.import` (“Import”) > `import.areaTabs.new` (“New import”)): drag one or more files (one at a time in V1) onto the drop area → the system suggests a provider (`spec.ia.this_looks_like_cal` (“This looks like Cal”)) → the person confirms or changes it → **Preview**: "`spec.ia.212_new_found` (“212 new found”), 38 `import.tabs.duplicate` (“Duplicates”) (`spec.ia.will_be_skipped` (“Will be skipped”)), 2 `col.history.rows_unparseable` (“Unreadable”)", a sample, the date range, and what the rules will do ("190 `spec.ia.will_be_classified_by_rules` (“will be classified by rules”), 22 `spec.ia.will_stay_to_classify` (“will stay to classify”)") → **Confirm** (`spec.ia.import_212_transactions` (“Import 212 transactions”)) → **Report** with the same counts, a list of unparseable rows (row number and reason), and the buttons `spec.ia.classify_the_22` (“Classify the 22”) (primary), `import.report.viewRows` (“View the transactions”), `import.history.undo` (“Undo import”). Repeat per provider.
3. **To classify**: a keyboard-first list; per row a category picker (type to search, Enter to assign). Rows leave the list as they are assigned; the counter and the nav badge drop. No reason is asked (D-039). With "approve as I classify" on (default), each assignment also approves the row (**Proposal**, UXD-02). When the list is empty: success state with the next step `spec.ia.approve_the_month` (“Approve the month”).
4. **Approve the month**: from the month strip or Transactions quick view `spec.ia.awaiting_approval` (“Awaiting approval”) with the month period. A single `spec.ia.approve_all_of_december` (“Approve all of December”) opens the impact preview: "`spec.ia.228_will_be_approved_2_will` (“228 will be approved, 2 will be skipped”) (`spec.ia.unclassified_in_the_list` (“unclassified, in the list”))". Confirm. Approved rows get the `spec.ia.approved` (“Approved”) label; the strip shows the month as complete.
5. **Charity** (only for a user who tracks it, FR-SET-07): on the Overview widget (or the Charity page): required ₪1,600, donated ₪300, **remaining ₪1,300**, plus the running balance carried in. If something looks wrong, drill down from any figure.
6. The strip shows all four checks complete → the "month done" state (reserved personality slot `slot.success.month`).

Exit criteria: no to-classify, nothing unapproved for the month, every account updated to month end, remaining-to-donate known.

PRD: FR-IMP-01..11, FR-RUL-06, FR-APR-02, FR-DASH-06/07, FR-CHR-04/10.

### J-B Fixing a wrong classification

Trigger: in a category total or the list, a row looks wrong.

1. In **Transactions** (or by clicking a category on the Overview), click the row → the **details drawer** opens (end side) on tab `spec.ia.classification` (“Classification”).
2. The drawer shows: current category and flag, the label "`spec.ia.classified_by_rule_42` (“Classified by rule #42”) (`spec.ia.coffee` (“Coffee”))" or `tx.edit.source_value.manual` (“Manual”) or `tx.edit.source_value.migrated` (“Migrated”), approval state (`spec.ia.approved` (“Approved”), with a notice if it is approved: `spec.ia.approved_transaction_the_change_will_be` (“Approved transaction: the change will be recorded and it stays approved”), FR-APR-06).
3. The person picks another category (typeahead). Because the previous category was automatic and not "unclassified", an optional field appears: "`import.col.reason` (“Reason”) (`spec.prd.optional` (“optional”))". Saving without it is fine (D-042). If the previous category was `spec.ia.unclassified` (“Unclassified”), no such field appears (D-039).
4. Optional tick `spec.ia.create_a_rule_from_this_fix` (“Create a rule from this fix”): keyword prefilled from the description, choose position in the list with a live "this rule would also match N other transactions" hint (FR-RUL-07, UXD-06).
5. Save → the row updates, a toast `spec.ia.classification_updated_undo` (“Classification updated. Undo”) for 10 s. The row now carries the label `tx.edit.source_value.manual` (“Manual”). History tab shows previous category, who, when, and the reason.
6. To make the row follow the rules again: drawer → `spec.ia.return_to_automatic_classification` (“Return to automatic classification”) (clears the manual mark, audited, FR-RUL-11).

PRD: FR-RUL-07/08/11, FR-APR-06, FR-RUL-05, NFR-AUD-01.

### J-C Importing the wrong file and undoing it

Trigger: realizes a card file for the wrong month/provider was imported.

1. **Import > `view.history` (“Import history”)**: the latest import is first. Row actions: `queue.details` (“Details”), `nav.transactions` (“Transactions”), `import.history.undo` (“Undo import”).
2. `import.history.undo` (“Undo import”) opens the **undo dialog** (impact level 3):
   - headline: "`spec.ia.cancel_the_import_of_the_file` (“Cancel the import of the file”) ‘Cal_2026-11.xlsx’? `spec.ia.all_212_of_its_transactions_will` (“All 212 of its transactions will be deleted”).";
   - two lists, individually: "`spec.ia.manually_changed_transactions` (“Manually changed transactions”) (3)" and "`spec.ia.approved_transactions` (“Approved transactions”) (5)", each row with date, description, amount and what was changed;
   - an optional "`spec.ia.cancellation_reason` (“Cancellation reason”) (`spec.prd.optional` (“optional”))" text field;
   - tick box `spec.ia.i_understand_these_transactions_will_be` (“I understand these transactions will be deleted”) and the red button `spec.ia.cancel_import_and_delete_212_transactions` (“Cancel import and delete 212 transactions”); secondary `import.undo.cancel` (“No, go back”).
3. After confirming: toast "`spec.ia.the_import_was_cancelled_212_transactions` (“The import was cancelled. 212 transactions were removed”)."; the history row is marked `import.history.status.undone` (“Undone”) with the reason, time and user, and keeps its file name, dates and first/last transaction. The Overview figures are updated.
4. The person imports the right file: its rows are new, nothing is skipped as a duplicate because of the undone batch (FR-IMP-13 AC).

PRD: FR-IMP-13, FR-IMP-10, FR-APR-08, D-021, D-037, D-042.

### J-D Setting an effective date

Trigger: a salary dated 31 March should count in April for cash flow.

1. In **Transactions** open the row's drawer → tab `spec.ia.dates` (“Dates”) (or the row context menu `spec.ia.set_an_effective_date` (“Set an effective date”)). For several rows: select, then bulk bar `col.ledger.effective_date` (“Effective date”).
2. Fields: `period.basisOriginal` (“original date”) (read only, with lock icon and tooltip `spec.ia.cannot_be_changed` (“Cannot be changed”)), `col.ledger.effective_date` (“Effective date”) (date picker, `table.filter.clear` (“Clear”) to clear), "`import.col.reason` (“Reason”) (`spec.prd.optional` (“optional”))". Helper text: "`spec.ia.affects_only_views_by_effective_date` (“Affects only views by effective date, such as cash flow. Charity always uses the original date”)."
3. Save → the row shows two dates (original and effective with the `spec.ia.effective` (“Effective”) marker) and the reason next to them; toast with undo. History tab records previous value and reason.
4. In **Cash flow**, April now includes the salary; switching the basis to `spec.ia.original` (“Original”) moves it back to March; a line `spec.ia.one_transaction_moved_between_months` (“One transaction moved between months”) explains any difference between the bases.

PRD: FR-DATE-01..07, FR-DASH-10.

### J-E Changing the extra percentage with a preview

Trigger: the household decides to change the extra percentage (currently 10).

1. **Manage > Settings > Charity**: field "`spec.ia.surcharge_percent` (“Surcharge percent”) (`spec.ia.chomesh` (“chomesh”))" shows 10%. Editing it shows a live line "`charity.required` (“Total required”): 20% `spec.ia.of_the_base` (“of the base”) (10% `spec.ia.ma_aser` (“Ma'aser”) + 10% `spec.ia.surcharge` (“Surcharge”))" and the primary button changes to `settings.charity.view` (“View the impact”).
2. **Impact preview** (full-width dialog): per period (each month and each year with data) the columns `settings.charity.beforeCol` (“Required before”), `settings.charity.afterCol` (“Required after”), `settings.charity.diffCol` (“Difference”); a total line; and the running balance now and after. Text: "`spec.ia.the_change_is_recalculated_for_all` (“The change is recalculated for all periods, including periods already approved”)."
3. Tick box `settings.charity.ack` (“I understand the calculation changes for approved periods too”) (first-person past is gender-neutral in Hebrew) and button `spec.ia.change_to_12_and_recalculate` (“Change to 12% and recalculate”); `settings.charity.cancel` (“Cancel”) leaves the value unchanged (FR-APR-09).
4. Toast `spec.ia.the_percent_was_updated_recalculated_for` (“The percent was updated. Recalculated for all periods”). The Charity page shows the new figures.

PRD: FR-CHR-03, FR-APR-09, D-033.

### J-F Migrating history (one-time)

Trigger: first use; 2026 history sits in the legacy sheets.

1. **Manage > `spec.ia.migrate_history` (“Migrate history”)**: an intro explains in three lines what will be moved (rules and category mapping, 2026 transactions with category, flag and notes) and that nothing is re-classified.
2. Step 1 **Rules and categories**: provide the source; preview shows the counts (about 300 expense rules, few income rules, about 19 parent categories) and the **clean-up report** (removed duplicates and the empty-keyword rule, each listed). Confirm.
3. Step 2 **History**: preview count and date range; classified rows will arrive approved, unclassified arrive unapproved (said in plain words). Legacy refunds and internal transfers migrate as ordinary rows with the same ID algorithm as imports (D-048, D-049) and are counted separately. Confirm and run.
   - Step 3 **In-app compatibility check** (owner-run dry run, FR-MIG-07, D-057): a small real export is uploaded; the app reports matches by ID, loose matches and unmatched rows; nothing is written; only pass/fail and counts are recorded. Where rows differ, the one-time **adoption step** in the import preview reconciles them.
4. Step 4 **Reconciliation**: a month-by-category table of source vs migrated totals with zero differences highlighted by an explicit `spec.ia.everything_matches` (“Everything matches”) success state, or a list of differences; the note `spec.ia.the_comparison_always_uses_the_original` (“The comparison always uses the original date”) is shown.
5. Re-running is safe: the wizard says `spec.ia.the_migration_was_already_done_running` (“The migration was already done. Running again adds no transactions”) and shows zero rows added.
6. Done → link to `spec.ia.classify_what_is_left` (“Classify what is left”) (unclassified from the sheet) and to Overview.

PRD: FR-MIG-01..05, FR-MIG-07, FR-APR-07, FR-DATE-05, D-048.

### J-G Teaching the system (rules)

1. **Manage > `nav.rules` (“Classification rules”)** (or from a transaction: `queue.rule.open` (“Create a rule”)). The list shows rule order, keyword, category, flag, "affects N transactions".
2. Add a rule: keyword (live count `spec.ia.matches_14_transactions_9_of_them` (“Matches 14 transactions. 9 of them are unclassified”)), category, flag, position (UXD-12: asked with a preview; default right after the system rules of its list, D-132).
3. A shadow warning if an earlier rule already catches the keyword (`spec.ia.rule_12_shop_catches_it_first` (“Rule #12 ‘shop’ catches it first”)).
4. Save → "`spec.ia.apply_to_existing_transactions` (“Apply to existing transactions”)?" → impact preview limited to unapproved, non-manual transactions by default; the tick `spec.ia.include_approved_too` (“Include approved too”) appears only when it matters and changes the preview.

PRD: FR-RUL-01..03, FR-RUL-07, FR-RUL-09/10, FR-APR-03/04.

### J-H Answering "where did the money go?"

1. Overview with the period "`spec.ia.november` (“November”) 2026". Chart `spec.ia.expenses_by_category` (“Expenses by category”): ranked bars; click a bar → the table below expands to its sub categories → click a sub category → Transactions filtered (breadcrumb "`nav.overview` (“Overview”) > `spec.ia.food` (“Food”) > `spec.ia.groceries` (“Groceries”)" with a back link).
2. Group switch "`col.ledger.category` (“Category”) | `col.ledger.provider` (“Provider”) | `period.month` (“Month”)"; month-by-category matrix tab for the year.
3. The filter bar (provider, type, ma'aser flag, status) refines everything including charts (FR-DASH-09).

## 4. Journey-to-screen coverage

| Journey | Screens (see screens/) |
|---|---|
| J-A | dashboard, import, work-queue, approval, charity |
| J-B | transactions (drawer), rules, global-patterns |
| J-C | import-history-undo, approval, global-patterns |
| J-D | transactions (drawer, bulk), cash-flow |
| J-E | settings, charity |
| J-F | migration |
| J-G | rules, categories |
| J-H | dashboard, transactions |

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (migration compatibility step, category lifecycle).
- 2026-12-21: Add a rule: default position right after the system rules (D-132).

## Alignment note (2026-12-16)
Aligned with the owner decisions of PRD PR #2: D-043 (credit type follows the category kind), D-044 (no rounding), D-045 (re-parent applies to all, no split parents), D-046 and D-056 (category cancel with replacement, delete only if never used, rename always allowed), D-047 (card date is the purchase date), D-048/D-049 (migration rows, owner-run ID check, reference not in the ID). Installments are decided (D-059, ADR 0019).
