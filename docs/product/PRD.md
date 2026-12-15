# cflow PRD

Status: draft
Date: 2026-12-15
Owner: product owner (household finance)

## 1. Summary and goal

cflow is a household finance dashboard for one family. It consolidates income and expenses from several bank accounts and credit cards, categorizes them (parent/sub category), and tracks charity obligations automatically. It replaces a manual flow (a spreadsheet holding data and settings, fed by a locally run script).

Goal of V1: the household can upload provider exports, get a deduplicated, categorized ledger, see where money goes, see how much charity is still owed, and correct classifications themselves, with 2026 history migrated.

V1 success criteria:
1. Dashboard of income/expenses by category with filter, sort and group (FR-DASH).
2. Data intake by file upload, per-provider templates, deduplicated (FR-IMP).
3. Charity calculation and remaining-to-donate (FR-CHR).
4. Management page: categories, flags, settings, editable rules, retroactive correction (FR-MGT, FR-RUL).
5. 2026 history migrated (FR-MIG).

## 2. Users and usage

- Two users: owner and spouse. Same view, same rights; no per-user permissions.
- Desktop-first. Typical use: periodic (e.g. monthly) upload of exports, then review of unclassified items, then reading the dashboard and the charity status.
- Hebrew, right-to-left UI in V1; language and direction are a setting so English/LTR can be added later.

## 3. Scope

### 3.1 V1 in
- Providers: banks (Discount, Poalei Agudat Israel) and cards (Cal, Isracard, Max, Amex).
- File-upload intake with per-provider templates; dedupe.
- Unified ledger with parent/sub categories, ma'aser flag, notes.
- Keyword rules (income and expense lists), ordered, editable; retroactive correction.
- Unclassified work queue; manual classification that sticks.
- Dashboard; charity tracking; management page; settings incl. language/direction.
- Migration of one year (2026) of classified history.

### 3.2 Later (not V1; design must leave room)
- Scheduled automatic pull from banks/cards. HARD CONSTRAINT: credentials stored securely and never accessible to Claude or any AI, including while the job runs unattended.
- Cash-flow forecast.
- Alerts: unusual or duplicate expenses, abnormal income, comparison with past periods.
- Tracking of standing orders / recurring charges and their billing source.
- Data export.
- Per-period change of the extra charity percentage.
- Likely later: investments, mobile app, automatic deposits/transfers.

### 3.3 Non-goals
- Per-user permissions.
- Budgeting.
- Any AI access to credentials.

## 4. Functional requirements

Acceptance criteria are written as testable statements. All data in examples is invented.

### 4.1 Dashboard (FR-DASH)

- **FR-DASH-01 Totals by category.** The dashboard shows income and expenses for a selected period, broken down by parent category with drill-down to sub category and to individual transactions.
  - AC: category totals are net: a refund row reduces the expense total of the category it is classified into, and is not counted as income (D-018).
  - AC: for a test dataset, per-category totals equal the sum of the listed transactions (refunds counted negatively); internal transfers are excluded from income/expense totals (see FR-CAT-04).
- **FR-DASH-02 Period selection.** User selects period (month, custom range, whole year) and the view updates.
  - AC: a transaction dated on a range boundary is included exactly once.
- **FR-DASH-03 Filter.** User can filter by provider/account, category, type (income/expense), ma'aser flag, classification status (classified/unclassified/manual), and text in description.
  - AC: filters combine with AND; clearing filters restores the full period view.
- **FR-DASH-04 Sort and group.** User can sort by date, amount, category, description, and group by category, provider, or month.
  - AC: group subtotals sum to the overall total of the filtered set.
- **FR-DASH-05 Month-by-category view.** A table/matrix of categories by month is available.
  - AC: matches the per-category per-month totals of the legacy sheet for migrated 2026 data (links FR-MIG-02).
- **FR-DASH-06 Unclassified indicator.** The dashboard shows the count and total of unclassified transactions in the period with a link to the work queue (FR-RUL-06).
  - AC: count equals the number of transactions with category "unclassified" in the period.
- **FR-DASH-07 Charity widget.** Shows charity status from FR-CHR-04.

### 4.2 Import and dedupe (FR-IMP)

- **FR-IMP-01 File upload.** User uploads a file in .xlsx or .csv format.
  - AC: both formats are accepted for every provider; unsupported types are rejected with a clear message and no data is changed.
- **FR-IMP-02 Provider selection.** User picks the provider on upload. Auto-detect of provider may suggest a provider but never overrides the user's choice silently.
  - AC: upload cannot proceed without a confirmed provider; if auto-detect is wrong the user can change it before import.
- **FR-IMP-03 Per-provider template.** Each provider has a template mapping its columns to the unified format: date, description/business, amount, card/account identifier, credit column (for banks that split debit and credit), date format, number of header/preamble rows to skip, and a bank-vs-card flag.
  - AC: a trimmed sample file per provider imports into the unified format with correct date, amount sign/type and description; Discount dates parse as MM/DD/YYYY and all other providers as DD/MM/YYYY.
- **FR-IMP-04 Templates are editable data.** Templates can be viewed and changed in the management page without redeploying.
  - AC: changing a column mapping affects the next import only; past data is unchanged.
- **FR-IMP-05 Preview before commit.** Before committing, the user sees counts (new, duplicate, unparseable) and a sample of rows. The uploaded file is held only transiently for this step and is discarded on confirm, cancel or timeout (FR-IMP-11).
  - AC: nothing is written to the ledger until the user confirms; cancel leaves the ledger unchanged.
- **FR-IMP-06 Dedupe.** Each transaction has a unique, deterministic ID (FR-IMP-12). A row is a duplicate if its ID matches an existing transaction. (Supersedes the earlier "ID = provider + date + reference, fingerprint fallback" wording, D-020.)
  - AC: importing the same file twice adds zero rows the second time; importing two overlapping files adds only the non-overlapping rows.
  - AC: two genuinely distinct rows with identical date, amount and description within one file are both kept (see FR-IMP-12).
  - AC: a row detected as a duplicate is skipped and the existing record is left completely untouched: its category, flag, notes and classification source are unchanged, and classification is not re-run on it.
  - AC: a duplicate whose existing record was manually classified, or was left "unclassified" by the early payment-app rule ("bit"/"paybox"), keeps exactly that state after the re-import (it is never reset to "unclassified" or re-derived by rules).
  - AC: the import report lists the number of duplicates skipped (and, per row, the matching existing transaction ID) separately from rows added and rows unparseable.
- **FR-IMP-12 Deterministic transaction ID.** Identical-looking transactions are real (for example two charges of the same amount, same date, same merchant), so every transaction gets a unique ID produced by a fixed, documented, deterministic algorithm from the transaction's own attributes: provider, account/card, date, amount, normalized description, and the provider's reference number when a reliable one exists. The ID is never random and never depends on import order or file name. Rows with identical attributes are interchangeable and are distinguished by an occurrence number among identical rows (D-020).
  - AC (stability): importing the same transaction again (same file, an overlapping file, or a later export) always produces the same ID and is recognized as a duplicate.
  - AC (distinctness): two genuinely different transactions never share an ID, including two with identical amount, merchant and date.
  - AC: the ID of a transaction is identical whatever the file name, the order of rows in the file, the order of imports, or the batch it arrives in.
  - AC: a file containing two identical rows adds two transactions; re-importing that file adds none.
  - AC: a later overlapping file containing only one of the two identical rows adds none.
  - AC: a file containing three identical rows imported after a file with two of them adds exactly one transaction.
  - AC: the algorithm is documented, and automated tests with fixed inputs assert fixed expected IDs, so that any change to the algorithm is detected.
  - Open design item (not a PRD decision): the exact algorithm and which provider fields count as reliable are defined in the architecture/data-model phase and depend on the Isracard, Amex and Max sample exports (Q-007, Q-012). Risk R-007 applies.
- **FR-IMP-13 Undo an import.** The user can undo an import per import batch. Undo removes the WHOLE batch, because if the wrong file was imported everything in it is wrong. Before it executes, the system shows a warning that lists how many rows are affected and, individually, WHICH rows of the batch the user had manually modified (category, flag or notes), and requires explicit confirmation (D-021).
  - AC: the warning lists each manually modified row of the batch individually (not only a count), plus the total number of rows to be removed.
  - AC: nothing is removed without explicit confirmation; cancelling leaves the ledger unchanged.
  - AC: after the undo, none of the batch's transactions remain, and the batch is marked "undone" in the import history.
  - AC: re-importing the correct file afterwards works normally: its rows are treated as new, and nothing is skipped as a duplicate because of the undone batch.
  - AC: undo affects only the chosen batch; transactions of other batches are untouched.
- **FR-IMP-14 Classifying bank credits.** A bank credit whose description contains "זיכוי" (credit/refund wording) is a refund, i.e. negative expense (net expense), never income; for example a fee refund. A plain "זכות" (a deposit/credit line) with no "זיכוי" wording is income. Rules decide the category as usual; the "זיכוי" wording is the default signal for a refund, and rules (or manual classification) may also classify a bank credit into an expense-side category, which makes it a refund. Credits on cards are always refunds (D-018, D-023).
  - AC: a bank credit with "זיכוי" in the description and no other rule match is stored as a refund (type expense, refund indicator set) and reduces the expense total, not income.
  - AC: a bank credit described only as "זכות" with no "זיכוי" wording and no expense-side rule match is stored as income.
  - AC: a bank credit with no "זיכוי" wording that a rule or the user classifies into an expense-side category is stored as a refund.
  - AC: a card credit is stored as a refund.
  - AC: a credit that no rule resolves lands in "unclassified" for manual handling and follows the user's choice (income or refund) when classified.
- **FR-IMP-07 Classification on import.** Only genuinely new rows are classified by the rules (FR-RUL-02) at import; unmatched rows get "unclassified". Rows skipped as duplicates (FR-IMP-06) are never classified.
  - AC: every newly added row ends with a category and a flag value.
  - AC: the classification step runs only on the set of newly added rows; skipped duplicates are not passed to it.
- **FR-IMP-08 Unified row.** Every stored transaction has: ID, date, amount (positive), type (income/expense), refund indicator, description, provider and account/card, category (parent + sub), ma'aser flag, notes, import-batch reference.
  - AC: no stored row has a negative amount or a missing field in this list (notes may be empty; the import-batch reference is empty only for migrated rows, which carry a migration-batch reference instead).
  - AC: a credit row that refunds an expense (for example a card credit, or a bank credit classified as an expense-side category) is stored with type "expense" and the refund indicator set; its effect is negative (net expense) and it is never type "income" (D-018).
  - AC: every stored row can be traced to the import batch that created it.
- **FR-IMP-09 Error handling.** Rows that cannot be parsed are reported with row number and reason and are not silently dropped.
  - AC: the import summary lists all skipped rows; the valid rows are still importable after the user confirms.
- **FR-IMP-10 Import history.** The system records each import as metadata only: batch reference, time, provider, and counts of rows added, skipped as duplicates and unparseable. File contents are never stored in the history.
  - AC: history lists every committed import with those fields and nothing derived from the file contents beyond the counts.
  - AC: selecting a batch lists the transactions that carry its batch reference.
  - AC: a batch that has been undone is marked "undone" in the history (FR-IMP-13).
- **FR-IMP-11 No retention of uploaded files.** The system parses each uploaded file and stores only the resulting transactions. The original file is discarded after processing, whether the import succeeded, failed or was cancelled, and is never kept on disk or in storage beyond the transient processing/preview step (D-019).
  - AC: after import, cancel or failure, no copy of the uploaded file exists in application storage, backups of application data or logs.
  - AC: logs and error messages never contain file contents beyond row numbers and reasons.
  - AC: a failed or abandoned upload leaves no residue after the transient step times out.

### 4.3 Categories (FR-CAT)

- **FR-CAT-01 Two-level categories.** Each transaction has a parent category and a sub category; income categories use the same structure.
  - AC: a sub category belongs to exactly one parent; every transaction references an existing sub category.
- **FR-CAT-02 Sub-to-parent mapping.** The mapping from sub category to parent category is data, editable by the user.
  - AC: re-parenting a sub category updates dashboard grouping for all its transactions.
- **FR-CAT-03 Reserved categories.** "unclassified", "internal transfer" and the charity category exist by default and cannot be deleted.
  - AC: attempts to delete them are refused with a message.
- **FR-CAT-04 Internal transfers.** Transactions categorized "internal transfer" (bank debits paying card bills, transfers between the household's own accounts) are excluded from income/expense totals, charity base, and dashboard category totals, but remain visible in the ledger and filterable. Rationale: a transfer between the household's own accounts (for example from one bank account to another) is neither income nor expense, only money moving within the household's money; and the bank-side debit that pays a credit-card bill is not an expense, because the card's itemized statement already lists the real expenses, so counting both would double count. Excluding them keeps the cash flow correct.
  - AC: for a test set with a card-bill debit and its itemized card transactions, totals count only the itemized transactions.
- **FR-CAT-05 Safe delete.** A category that is used by transactions or rules cannot be deleted until its usages are reassigned.
  - AC: the user is told how many transactions/rules use it and can reassign them in one step.

### 4.4 Classification rules (FR-RUL)

- **FR-RUL-01 Rule structure.** A rule has: keyword, target category (sub), ma'aser flag value. Income and expense rules are separate ordered lists.
  - AC: an income transaction is only matched against income rules and an expense only against expense rules.
- **FR-RUL-02 Matching.** Matching is case-insensitive substring on the description; the first matching rule in list order wins; if none match, category is "unclassified".
  - AC: with rules [A: "shop", B: "shop x"] a description "SHOP X ltd" gets A's category; reordering B above A changes the result.
- **FR-RUL-03 Rule editing.** User can add, remove, reorder, and change category/flag of rules; empty keywords are rejected.
  - AC: saved order is exactly what the user set and is used on the next classification run.
- **FR-RUL-04 Payment-app rule.** A seeded early rule classifies descriptions containing "bit" or "paybox" as "unclassified", ahead of all other rules.
  - AC: a description matching both this rule and a later keyword rule is "unclassified".
- **FR-RUL-05 Manual classification sticks.** A user-set category/flag on a transaction is marked as manual and is never overwritten by later imports, rule runs, or rule edits.
  - AC: after a manual change, re-importing an overlapping file and re-applying all rules leave that transaction unchanged.
  - AC: re-importing a file that contains a manually classified transaction (category, flag or notes set by the user) leaves all three fields exactly as the user set them; the row is reported as a skipped duplicate.
  - AC: re-importing a file that contains a transaction matched by the early "bit"/"paybox" rule and since classified manually does not reset it to "unclassified".
  - AC: user-entered notes are never overwritten by an import or a rule run.
- **FR-RUL-06 Unclassified work queue.** A dedicated view lists unclassified transactions (most recent first) with fast per-row category/flag assignment and bulk assignment for selected rows.
  - AC: assigning a category removes the row from the queue immediately; the queue count matches FR-DASH-06.
- **FR-RUL-07 Create rule from a manual fix.** When classifying a transaction manually, the user may optionally create a rule from a chosen keyword and choose its position in the order.
  - AC: a created rule appears in the rules list at the chosen position.
- **FR-RUL-08 Retroactive correction per transaction.** User can change category and flag of any existing transaction, including ones auto-classified earlier.
  - AC: change is saved, marked manual, and reflected in the dashboard and charity figures.
- **FR-RUL-09 Re-apply rules to selection.** User can select transactions (by filter or by checkbox) and re-apply the current rules to them; transactions marked manual are skipped and reported.
  - AC: result summary shows how many were changed, unchanged and skipped as manual; no manual transaction changes.
- **FR-RUL-10 Rule preview.** Before re-applying, the user can preview how many and which transactions would change.
  - AC: preview count equals the number actually changed on confirm.

### 4.5 Charity tracking (FR-CHR)

- **FR-CHR-01 Flag.** Every transaction has a ma'aser flag. On an income transaction it marks chargeable income; on an expense it marks an expense that reduces the base.
  - AC: flag is stored per transaction and set by rule or manually; unflagged transactions never enter the base.
- **FR-CHR-02 Base and ma'aser.** Base = sum of flagged income minus sum of flagged expenses for the period. Ma'aser due = 10% of the base (fixed).
  - AC: with invented data of flagged income 10,000 and flagged expenses 2,000, base = 8,000 and ma'aser due = 800; internal transfers never count.
  - AC: a refund of a flagged expense reduces the flagged expenses deducted from the base (net flagged expenses); with invented flagged expenses 2,000 and a flagged refund of 500, net flagged expenses = 1,500 and base = 8,500.
- **FR-CHR-03 Extra percentage.** Extra (chomesh) due = configurable percentage of the base, set in settings. It is additional to the fixed 10% ma'aser; the current value is 10, so the total required is 20% of the base.
  - AC: with the invented base of 8,000 and extra = 10, extra due = 800 and total required = 1,600 (20% of the base).
  - AC: changing the percentage in settings changes extra due and total required; the value applies to all periods (no per-period history in V1).
- **FR-CHR-04 Required, donated, remaining.** For the selected period the dashboard shows the required amount (it may be broken down into ma'aser portion, extra portion and total), a single total donated, and a single remaining-to-donate. Remaining = total required - total donated. There is no split of donations between ma'aser and extra (D-016; this supersedes the earlier "ma'aser and extra shown separately" wording).
  - AC: with invented figures total required 1,600 and donated 300, remaining = 1,300.
  - AC: when donated exceeds required, remaining is shown as a negative/"overpaid" amount.
  - AC: the ma'aser and extra portions, when displayed, sum to the total required; donated is never displayed per portion.
- **FR-CHR-05 Donated is computed.** Donated = net sum of expense transactions in the charity category (a refund in the charity category reduces donated). The charity category carries no flag. There is no manual donation entry.
  - AC: reclassifying a transaction into/out of the charity category changes donated accordingly.
  - AC: with invented donations of 300 and a refund of 100 in the charity category, donated = 200.
- **FR-CHR-06 (withdrawn) Allocation of donations.** Withdrawn, superseded by D-016: donations are not allocated between ma'aser and extra. The ID is retained and not reused.
  - AC: no screen, calculation or setting allocates donations between ma'aser and extra.
- **FR-CHR-07 Flags are rule-level.** Flags are set per rule and are deliberately not uniform within a category; the system must not auto-propagate a flag across a category.
  - AC: two rules in the same category can have different flags and both are honored.
- **FR-CHR-08 Charity period.** Charity is computed for a selectable period: a month or a calendar (Gregorian) year; the default is the current calendar year. A monthly view is available.
  - AC: required and donated both use the same period.
  - AC: the year runs 1 January to 31 December.
- **FR-CHR-09 Drill-down.** User can open the list of transactions behind base income, base expenses and donated.
  - AC: the list totals equal the displayed figures.
- **FR-CHR-10 Cumulative carry-over balance.** An over- or under-donation always carries over to the next period. The balance is cumulative, within a year and from year to year across several years: views are per period/year, but the running balance carries forward. The running balance at the end of a period = opening balance + total required - total donated, accumulated over all earlier periods (positive = still owed, negative = overpaid).
  - AC: with invented figures, year A required 1,600 and donated 1,000, and year B required 1,000 and donated 1,000, the balance at the start of year B is 600 owed and at the end of year B is 600 owed.
  - AC: an overpayment in one month reduces the remaining-to-donate of following months and years.
  - AC: the dashboard shows both the period figures and the running balance carried in from before the period.
  - AC: the carried balance is derived from the ledger (no manual balance edits), except for an optional manual opening charity balance before the first tracked period; it defaults to zero and can be changed at any time (D-022; confirmed by the owner).
  - AC: setting an opening charity balance changes the running balance of every later period by exactly that amount.

### 4.6 Management page (FR-MGT)

- **FR-MGT-01 Categories.** Add, rename, remove (with FR-CAT-05), and re-parent categories.
  - AC: changes take effect in the dashboard without a restart or redeploy.
- **FR-MGT-02 Rules.** The rules lists of FR-RUL-03 are edited here, with search by keyword and category.
  - AC: finding a rule by keyword returns all rules containing it.
- **FR-MGT-03 Provider templates.** View and edit templates (FR-IMP-04).
- **FR-MGT-04 Settings.** Edit extra percentage, language, direction, and other settings (FR-SET).
  - AC: each setting persists across sessions.
- **FR-MGT-05 Retroactive correction tools.** Access to FR-RUL-08 to FR-RUL-10.
- **FR-MGT-06 Change safety.** Destructive actions (delete category/rule, re-apply to many rows) require confirmation and state the effect size.
  - AC: confirming dialog shows the number of affected rows/rules.

### 4.7 History migration (FR-MIG)

- **FR-MIG-01 Import 2026 history.** One year (2026) of already-classified transactions from the existing sheets is migrated with their category, flag and notes, preserving existing classifications (not re-derived by rules).
  - AC: transaction count and date range match the source.
  - AC: migration transfers the data as it is: each transaction keeps the classification it has in the sheet, and transactions that are unclassified in the sheet stay in "unclassified".
  - AC: history is not reclassified; the bank-credit rule of FR-IMP-14 applies to new imports going forward only.
- **FR-MIG-02 Totals reconciliation.** After migration, per-category per-month totals equal those in the existing sheet.
  - AC: a reconciliation report shows source vs migrated totals per category and month with zero differences, or lists the differences.
- **FR-MIG-03 Rules and mapping migration.** Existing expense rules (about 300), income rules (few), and the sub-to-parent category mapping (about 19 parents) migrate as editable data in their current order. Duplicates and the empty-keyword rule are removed and the removals are reported.
  - AC: classifying a set of source descriptions with the migrated rules gives the same category as the source for all non-removed rules; the clean-up report lists each removed rule.
  - AC: rules and the sub-to-parent mapping migrate as they are, apart from the agreed clean-up of exact duplicates and the empty-keyword rule.
  - Note: migrated rules remain editable on the management page afterwards (FR-MGT-02), so any rule can be changed later.
- **FR-MIG-06 (withdrawn) Refund rules migrate as refunds.** Withdrawn and superseded: migration does not reclassify, review or adjust rules or history. Migration transfers the data as it is (FR-MIG-01, FR-MIG-03). The ID is retained and not reused.
  - AC: migration produces no per-rule refund/income verdicts, no special report listing of such rules, and no refund-vs-income adjustment in the reconciliation (FR-MIG-02).
- **FR-MIG-04 Migration dedupe.** Migrated rows get IDs/fingerprints so later imports of overlapping 2026 files do not duplicate them.
  - AC: importing a 2026 provider file after migration adds only rows not already present.
- **FR-MIG-05 Re-runnable safely.** Running migration twice does not duplicate data.
  - AC: second run adds zero rows.

### 4.8 Settings, language, RTL (FR-SET)

- **FR-SET-01 Language setting.** UI language is a setting; V1 ships Hebrew; all user-visible text comes from a translatable source (no hardcoded strings).
  - AC: adding a second language requires no change to feature logic.
- **FR-SET-02 Direction.** Text direction (RTL/LTR) follows the language setting and can be set explicitly.
  - AC: with direction switched, layout mirrors and tables/columns/icons remain correct.
- **FR-SET-03 Number, date and currency formatting.** Formats follow the locale; currency is the local currency in V1.
  - AC: dates display per locale; amounts show consistent decimals.
- **FR-SET-04 Mixed-direction text.** Descriptions mixing Hebrew and Latin/digits display readably in RTL.
  - AC: sample mixed descriptions render with correct order.
- **FR-SET-06 Optional opening balances.** For each provider account (each bank account and each card) the user can optionally set a manual opening balance, for example the amount in a bank account at the start. The default is zero and the setting is optional; opening balances are not required in V1 and matter later for the cash-flow forecast (D-022).
  - AC: the opening balances cover both per-account balances and the opening charity balance; all default to zero and can be changed at any time.
  - AC: with no setting, every account's opening balance is zero and nothing in V1 depends on it.
  - AC: an opening balance can be set and edited per bank account and per card and persists.
  - AC: opening balances never alter income/expense totals, category totals or the charity base.
- **FR-SET-05 Settings are data.** All settings are stored and editable in the app (FR-MGT-04), not hardcoded.

## 5. Business rules

| ID | Rule | Rationale | Decision |
|----|------|-----------|----------|
| BR-01 | Ma'aser flag on income = chargeable; on expense = deductible income-related cost (all flagged expenses deducted, education included). | Charity base is net income-related. | D-001 |
| BR-02 | Base = flagged income - flagged expenses; ma'aser = 10% of base; extra = configurable fixed % (currently 10), additional to ma'aser, so the total required is currently 20% of the base. | Matches how the household computes obligations today. | D-002 |
| BR-03 | Donated is computed from transactions in the charity category; that category has no flag; no manual donation entry. | Single source of truth, no double entry. | D-003 |
| BR-04 | Some income and expense areas (e.g. rental) and some costs (parking, tolls, public transport) are deliberately unflagged; flags are per rule, not uniform in a category. | Preserves owner's established practice. | D-004 |
| BR-05 | First matching rule wins; case-insensitive substring; separate income/expense lists; default "unclassified". | Simple, predictable, order is meaningful. | D-005 |
| BR-06 | Payment-app transfers ("bit", "paybox") are deliberately "unclassified" by an early rule and classified manually. | They cannot be classified automatically. | D-006 |
| BR-07 | Manual classification is never overwritten. | Prevents loss of user work. | D-007 |
| BR-08 | Internal transfers are excluded from totals. | Avoids double counting card bills against itemized card rows. | D-008 |
| BR-09 | Transaction ID = provider + date + reference; fingerprint = date + amount + description; imports dedupe. | Overlapping exports are routine. | D-009 |
| BR-10 | Intake is by file upload with per-provider templates; the user picks the provider. | Detection by header words was unreliable. | D-010 |
| BR-11 | Discount dates are MM/DD/YYYY; all others DD/MM/YYYY. | Observed export formats. | D-010 |
| BR-12 | V1 migrates 2026 only; acceptance is matching per-category per-month totals. | Bounded scope with objective check. | D-011 |
| BR-13 | Rules and categories are editable data; existing rules migrate as editable. | Owner maintains classification. | D-012 |
| BR-14 | Per-period change of the extra percentage is deferred. | Not needed now. | D-002 |
| BR-16 | Donations are not allocated between ma'aser and extra. Remaining to donate = total required (ma'aser + extra) - total donated. | The owner compares total set aside against total required at month end. | D-016 |
| BR-17 | The charity period is the calendar year (monthly view also available); the balance of over/under-donation carries over cumulatively across periods and years. | Obligations accumulate until donated. | D-017 |
| BR-18 | Internal transfers (between own accounts; bank debit paying a card bill) are neither income nor expense and are excluded from totals. | Avoids double counting, keeps cash flow correct. | D-008 |
| BR-19 | Refunds and credits on the expense side are not income: they are negative expense that reduces the expense total of their category (net expense). A refund of a flagged expense reduces the deducted flagged expenses; a refund in the charity category reduces donated. A credit row is classified by the same rules as expenses. | Keeps category totals, charity base and donated true to net spending. | D-018 |
| BR-20 | Uploaded source files are not retained; only parsed transactions plus import-batch metadata are stored. | Privacy; minimal sensitive data at rest. | D-019 |
| BR-21 | Every transaction ID comes from a fixed deterministic algorithm over the transaction's own attributes; identical rows are told apart by an occurrence number; IDs never depend on import order or file name. | Identical real transactions exist; duplicates must be recognized reliably on re-import. | D-020 |
| BR-22 | Undo of an import removes the whole batch after a warning that lists the manually modified rows individually and an explicit confirmation; the batch is marked "undone". | A wrong file makes everything in it wrong; manual work must never be lost silently. | D-021 |
| BR-23 | Opening balances default to zero; an optional manual opening balance per bank account and card, and an optional opening charity balance. | Not relevant for V1; needed later for the cash-flow forecast. | D-022 |
| BR-24 | A bank credit with "זיכוי" wording is a refund (negative expense); a plain "זכות" is income; rules or manual classification into an expense-side category also make a credit a refund; card credits are refunds. Applies to new imports going forward; migrated history is not reclassified. | Keeps net expense correct, e.g. for fee refunds. | D-023 |
| BR-15 | A duplicate row on import is skipped and the existing record stays untouched (no re-classification, no reset, manual category/flag/notes preserved); only new rows are classified. | Protects manual work and the deliberate "bit"/"paybox" handling on overlapping re-imports. | D-015 |

## 6. Non-functional requirements

- **NFR-PRIV-01 Privacy.** Financial data is visible only to the household's two users; no data is shared with third parties other than the infrastructure strictly required to run the product (to be named in the architecture decision).
  - AC: access requires authentication; unauthenticated requests return no data.
- **NFR-SEC-01 No shared static secret.** Access control must not rely on a hardcoded shared token embedded in code or client (lesson from the old flow).
  - AC: security review confirms no secret in source or client bundle; credentials are rotatable.
- **NFR-SEC-02 Secrets unreachable by AI.** No credential for banks, cards, or the system is ever readable by Claude or any AI tool, in development or at runtime. In V1 no bank credentials are stored at all (upload only). For later automatic pulls the same constraint applies to unattended jobs.
  - AC: no credential appears in repository, logs, prompts, docs, or AI-readable config; an architecture review verifies this before any pull feature is built.
- **NFR-SEC-03 Uploaded files.** Uploaded exports are handled as untrusted input (validated type/size) and are deleted after parsing, even on failure; source files are never retained (FR-IMP-11, D-019).
  - AC: malformed or oversized files are rejected without side effects.
  - AC: no uploaded file persists after processing, including on parse failure.
- **NFR-PERF-01 Performance.** Dashboard for a year of data (order of several thousand transactions) renders in under 3 seconds on a typical desktop; an import of one provider file of up to about 2,000 rows completes in under 30 seconds.
  - AC: measured on a representative dataset.
- **NFR-BAK-01 Backup and recovery.** Data is backed up automatically at least daily, restore is documented and tested, and the user can retrieve a full copy of their data.
  - AC: a restore test recovers the ledger, rules, categories and settings.
- **NFR-AUD-01 Change traceability.** Classification changes record who/when/previous value (user is owner or spouse) to allow undoing mistakes.
  - AC: the previous category of a transaction can be seen after a change.
- **NFR-USE-01 Desktop first.** Primary layouts target desktop browsers; mobile is later.
- **NFR-I18N-01** per FR-SET-01/02.

## 7. Data and sources overview

Entities (structure only):
- Transaction: ID, fingerprint, date, amount, type, description, provider, account/card, parent category, sub category, flag, classification source (rule/manual/migrated), notes, refund indicator, import-batch reference.
- Category: sub category, parent category, kind (income/expense), reserved marker.
- Rule: list (income/expense), position, keyword, target sub category, flag.
- Provider template: provider, bank-or-card, column mapping, credit column, date format, rows to skip.
- Opening balance (optional): provider account (bank account or card), amount, default zero; plus an optional opening charity balance.
- Setting: key, value (extra percentage, language, direction, ...).
- Import batch (metadata only): batch reference, provider, time, counts of added / skipped duplicates / unparseable. No file name or file contents are stored.

Sources:
- Banks: Discount, Poalei Agudat Israel (debit/credit may be split into two columns).
- Cards: Cal, Isracard, Max, Amex.
- Legacy sheets (data, rules, mapping, settings) for the 2026 migration.
- Sample exports: available for banks and Cal as needed; Isracard, Amex and Max samples are not yet available (Q-007). Real exports must never be committed to docs or repositories.

## 8. Milestone outline

Each milestone is an end-to-end slice; no technology implied.
1. **M1 Ledger and dashboard core.** Seeded categories and a small test dataset; dashboard with totals, filter, sort, group (FR-DASH, FR-CAT).
2. **M2 Import one provider.** Upload, template, preview, dedupe for one provider with available sample (FR-IMP). Imported rows appear on the dashboard.
3. **M3 Classification.** Rules (editable, ordered), unclassified queue, manual classification that sticks, retroactive correction (FR-RUL).
4. **M4 Charity.** Flags, base, ma'aser, extra, donated vs owed (FR-CHR).
5. **M5 Management page and settings.** Categories, templates, settings, language/direction (FR-MGT, FR-SET).
6. **M6 Remaining providers.** Templates for all other providers as samples arrive (blocked per provider by Q-007).
7. **M7 Migration of 2026.** Rules, mapping, history, reconciliation report (FR-MIG).
8. **M8 Hardening.** Backup/restore test, security review, performance check against NFRs; household acceptance.

M7 may run earlier if the owner wants to validate with real history sooner.

## 9. Open questions and risks

See Q-001 to Q-014 and R-001 to R-007 in the accompanying open-questions list (to be merged here after review). Summary:
- Q-001, Q-002, Q-003, Q-008: resolved (D-002, D-016, D-017).
- Q-005: resolved (D-021).
- Q-010: resolved (D-022).
- Q-011: resolved (D-023).
- Q-013: resolved (D-022 confirmed).
- Q-014: withdrawn (no per-rule review during migration; FR-MIG-06 withdrawn).
- Q-004: resolved (D-020, FR-IMP-12).
- Q-012 exact ID algorithm and reliable provider fields (design item; depends on Q-007).
- Q-006: resolved (D-019).
- Q-007 missing sample files (Isracard, Amex, Max) block those templates only.
- Q-009: resolved (D-018).
- R-001 export formats change without notice.
- R-002 ambiguous reference field makes ID unreliable.
- R-003 rule order sensitivity (silent misclassification).
- R-004 migration mismatch from legacy sheet quirks.
- R-005 data loss / privacy of financial data hosted outside the home.
- R-006 later automated pull conflicts with the secrets constraint.
- R-007 an export cut mid-day may contain only part of a group of identical rows.

## Changelog

- 2026-12-15: Initial draft (planner session).
- 2026-12-15: Owner answers: extra = 10% additional to ma'aser (total 20%); FR-CHR-02/03 figures fixed. SUPERSEDED: FR-CHR-04 "ma'aser and extra shown separately" wording (now one total donated, one remaining) and FR-CHR-06 allocation (withdrawn, ID retained). Added FR-CHR-10 (cumulative carry-over), FR-CHR-08 calendar year, BR-16/17/18, FR-CAT-04 internal-transfer rationale, D-016/D-017.
- 2026-12-15: Owner answers Q-013 (confirmed: opening balances cover per-account and charity, default zero, changeable any time; FR-SET-06, FR-CHR-10) and Q-014: SUPERSEDED/WITHDRAWN FR-MIG-06 (ID retained) and the per-rule review; migration transfers data as it is (FR-MIG-01, FR-MIG-03 ACs; FR-MIG-02 unchanged, no refund adjustment); BR-24 and D-023 migration wording corrected.
- 2026-12-15: Owner answers Q-005, Q-010, Q-011: undo per whole batch with row-level warning (FR-IMP-13, FR-IMP-10 reworded, BR-22, D-021); optional opening balances per account and optional opening charity balance (FR-SET-06, FR-CHR-10 AC reworded, BR-23, D-022); bank credit classification and refund rules in migration (FR-IMP-14, FR-MIG-06, BR-24, D-023). SUPERSEDED: Q-005 proposed default (undo only unmodified rows), Q-010 proposed default wording, Q-011 proposed default. Q-013 and Q-014 added.
- 2026-12-15: Owner decision Q-004: deterministic unique transaction IDs with occurrence numbers (FR-IMP-12 added, FR-IMP-06 reworded: the "provider + date + reference, fingerprint fallback" wording is SUPERSEDED), BR-21, D-020, R-007, Q-012 (open design item). Q-004 closed.
- 2026-12-15: Owner answers Q-009 and Q-006: refunds are net expense (FR-IMP-08 extended, FR-DASH-01 / FR-CHR-02 / FR-CHR-05 ACs, BR-19, D-018); uploaded files not retained (FR-IMP-05 note, FR-IMP-10 reworded to metadata only, FR-IMP-11 added, NFR-SEC-03 reworded, BR-20, D-019). Q-004 and Q-005 stay open with proposed defaults; Q-011 added.
- 2026-12-15: Owner clarification on duplicates: FR-IMP-06 and FR-IMP-07 extended; FR-RUL-05 extended; BR-15 and D-015 added.
