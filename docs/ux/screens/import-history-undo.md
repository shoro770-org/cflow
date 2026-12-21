# Screen: Import history and undo

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **`view.history` (“Import history”)** (tab inside `nav.import` (“Import”)). Wireframes: [import-history.html](../wireframes/import-history.html) and [import-undo.html](../wireframes/import-undo.html).

**Purpose.** See every import with enough detail to recognize a file for certain, review what it added, and undo a wrong import safely.

**PRD coverage.** FR-IMP-10, FR-IMP-13, FR-APR-08, FR-XC-01, NFR-AUD-01, D-019, D-021, D-037, D-042.

## 1. History list

Data table (all columns filterable and sortable, FR-XC-01; filterable by status and reason, FR-IMP-13 AC). One row per import, newest first.

| Column | Content | Filter type |
|---|---|---|
| `col.history.status` (“Status”) | `import.history.status.committed` (“Completed”) (check) / `import.history.status.undone` (“Undone”) (undo icon + text) | list |
| `import.history.field.committedAt` (“Import time”) | date and time | date range |
| `col.ledger.provider` (“Provider”) | provider (+ account/card nickname when the file carries one) | list |
| `col.history.file_name` (“File”) | file name, `dir="auto"` (shown here only; never in logs or errors) | text |
| `import.history.field.range` (“Range in file”) | earliest to latest transaction date found | date range (two fields) |
| `col.history.export_at` (“Export date”) | export date and time from the provider's system, empty if not in file | date range |
| `col.history.rows_added` (“Added”) | count | number |
| `spec.importundo.skipped` (“Skipped”) (`import.tabs.duplicate` (“Duplicates”)) | count | number |
| `col.history.rows_unparseable` (“Unreadable”) | count | number |
| `col.history.undo_reason` (“Undo reason”) | text (only for undone) | text |
| `spec.importundo.cancelled_by_at` (“Cancelled by / at”) | user and time (only for undone) | list / date |
| (actions) | `spec.importundo.details_transactions_cancel_import` (“Details, transactions, cancel import”) | none (exception) |

Quick views: `table.filter.all` (“All”) · `import.history.quick.active` (“Active”) · `import.history.quick.undone` (“Undone”).

An undone entry stays in the list with the `import.history.status.undone` (“Undone”) label, its reason, who and when, and its original metadata (FR-IMP-13 AC). Row text is muted but fully readable; counts show the figures at import time, and the `nav.transactions` (“Transactions”) action is disabled with the explanation `import.history.rowsRemoved` (“The transactions were removed by the undo”).

## 2. Import details (drawer or full page)

Header: provider, file name, status, import time, user.
Sections:
1. **`spec.importundo.range` (“Range”)**: start and end dates from the file, export date/time.
2. **`spec.importundo.counts` (“Counts”)**: added, duplicates skipped, unparseable, with a link to the transactions that carry this import's reference (FR-IMP-10 AC "selecting a batch lists its transactions") and a list of the unparseable rows (row number and reason).
3. **`spec.importundo.the_first_and_last_transaction_in` (“The first and last transaction in the file”)** shown in full as parsed: date, amount, description, provider/account or card, reference when present. A caption: "`spec.importundo.these_are_the_first_and_last` (“These are the first and last rows in the file, as they appeared, to identify the file”)."
4. **`spec.importundo.current_state` (“Current state”)** (active imports only): "`spec.importundo.of_212_transactions` (“Of 212 transactions”): 190 `categories.col.approved` (“Approved”), 5 `spec.importundo.changed_manually` (“Changed manually”), 17 `spec.approval.pending_2` (“Pending”)." (informs the undo decision; derived, **Proposal**).
5. **`settings.charity.cancel` (“Cancel”)** (if undone): reason, time, user.
Actions: [`import.report.viewRows` (“View the transactions”)] [`approval.batch.approve` (“Approve the import”)] [`import.history.undo` (“Undo import”)] (red outline, not filled; the primary of this screen is the list itself).

## 3. Undo import dialog (level 3, UXD-04)

Opened from the list row, the details page and the import report. Wide modal (720 px).

```
{spec.importundo.cancel_import_cal} Cancel import: Cal, 01.12.2026   ({col.history.file_name} File: <name>)
{spec.importundo.all_212_transactions_of_this_import} All 212 transactions of this import will be deleted.              ← the single most important sentence

⚠ {spec.ia.manually_changed_transactions} Manually changed transactions (3)          [expand: table]
   15.11  {spec.importundo.corner_grocery} Corner Grocery  −120.00 ₪   {spec.importundo.category_changed_manually_the_note_was} Category changed manually, the note was updated
   ...
⚠ {spec.ia.approved_transactions} Approved transactions (5)              [expand: table]
   ...                                               (a row can appear in both lists; each list is its own table)

{spec.importundo.the_reason_for_cancelling} The reason for cancelling ({spec.prd.optional} optional)  [____________________________]

☐ {import.undo.tick} I understand these transactions will be deleted and cannot be restored
[ {import.undo.cancel} No, go back ]                                  [ {spec.ia.cancel_import_and_delete_212_transactions} Cancel import and delete 212 transactions ] (red)
```
- Lists: each manually modified row (category, flag or notes changed by the user) and each approved row is listed **individually** with date, description, amount and what was changed (FR-IMP-13 AC). Each list is a data table (sortable and filterable), open by default when it has up to 10 rows, collapsed with the count when larger. If both lists are empty: a calm line "`spec.importundo.no_transaction_in_this_import_was` (“No transaction in this import was changed manually or approved”)."
- The tick box must be ticked before the red button is enabled. Focus starts on `import.undo.cancel` (“No, go back”).
- The reason field is optional, `dir="auto"`, placeholder `import.undo.reasonPlaceholder` (“For example: a file of another month”) (FR-IMP-13, D-042). Its text is stored with the undone import.
- The explanation of consequence: "`spec.importundo.this_does_not_change_transactions_from` (“This does not change transactions from other imports. After cancelling, you can import the right file and its transactions count as new”)." (FR-IMP-13 AC re-import works.)
- Running state: the button shows "`spec.importundo.cancelling` (“Cancelling”)..." and the dialog cannot be closed; success closes it.
- Result: toast "`spec.ia.the_import_was_cancelled_212_transactions` (“The import was cancelled. 212 transactions were removed”)." (no undo action here since an undo is irreversible), the history row switches to `import.history.status.undone` (“Undone”) with the reason, and Overview figures refresh.
- Failure: the dialog stays with a banner "`spec.importundo.the_cancellation_did_not_finish_no` (“The cancellation did not finish. No transactions were deleted”)." (only if true; atomic).
- A cancelled import (button `import.undo.cancel` (“No, go back”) or Esc) changes nothing (FR-IMP-13 AC).

Edge cases:
- **Already undone**: the action is hidden; the details show the undo record.
- **Batch rows modified by someone else while the dialog is open**: stale handling per [global-patterns §3 point 6](global-patterns.md); lists refresh before the red button works.
- **Batch with zero added rows** (a duplicates-only file): undo says "`spec.importundo.no_transactions_were_added_in_this` (“No transactions were added in this import. Cancelling only marks it as cancelled”)." and the red button reads `import.undo.confirmEmpty` (“Undo import”).
- **Wide effect**: if the batch is the first batch ever (everything in the ledger), a second line "`spec.importundo.this_is_the_only_import_after` (“This is the only import. After cancelling, there are no transactions for the period”)."

## 4. States

| State | Behavior |
|---|---|
| Empty | "`spec.importundo.no_import_yet` (“No import yet”)." [`spec.cash-flow.import_a_file` (“Import a file”)] |
| No results for filter | standard |
| Loading / error | standard |
| Partial | list loads, details of one row fail: retry inside the drawer |
| Success | undo result as above |

## 5. Keyboard
Standard table keys; `Enter` opens details; in the dialog `Tab` order: lists → reason → tick box → cancel → confirm; `Esc` closes unless running.

## Changelog
- 2026-12-15: Initial draft (UX designer).
