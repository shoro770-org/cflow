# cflow PRD

Status: accepted
Date: 2026-12-15
Owner: product owner (household finance)

## 1. Summary and goal

cflow is a household finance dashboard for one family. It consolidates income and expenses from several bank accounts and credit cards, categorizes them (parent/sub category), and tracks charity obligations automatically. It replaces a manual flow (a spreadsheet holding data and settings, fed by a locally run script).

Goal of V1: the household can upload provider exports, get a deduplicated, categorized ledger, see where money goes, see how much charity is still owed, and correct classifications themselves, with 2026 history migrated.

**Product vision.** The longer-term goal is a household finance assistant in which AI analysis, smart conclusions and suggestions are a central feature and a main driver of the project, not a side feature. V1 lays the foundation: clean, consistent, categorized, historical and auditable data (NFR-AI-01). No AI ever has access to credentials (NFR-SEC-02), and sending financial data to an AI provider is a privacy matter to be decided before that feature is built (R-008).

V1 success criteria:
1. Dashboard of income/expenses by category with filter, sort and group (FR-DASH).
2. Data intake by file upload, per-provider templates, deduplicated (FR-IMP).
3. Charity calculation and remaining-to-donate (FR-CHR).
4. Management page: categories, flags, settings, editable rules, retroactive correction (FR-MGT, FR-RUL).
5. 2026 history migrated (FR-MIG).

## 2. Users and usage

- Two users: owner and spouse. Same view, same rights in V1; no per-user permissions yet. Different permissions per user type (for example edit vs view-only) are expected later, so V1 is built permission-ready (NFR-EXT-01, D-013).
- Web application used in a browser (a website) on desktop-sized screens first; nothing to install and no installable app (NFR-PLAT-01). Typical use: periodic (e.g. monthly) upload of exports, then review of unclassified items, then reading the dashboard and the charity status.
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
- Effective (cash-flow) date override per transaction with a date-basis selector, and a minimal cash-flow view (FR-DATE, FR-DASH-10).
- Approval of transactions: approved past transactions are protected from rule, category and settings changes unless the user explicitly chooses otherwise (FR-APR).
- Filter and sort on every displayed field (FR-XC-01); basic charts (FR-DASH-09).

### 3.2 Later (not V1; design must leave room)
- Scheduled automatic pull from banks/cards. HARD CONSTRAINT: credentials stored securely and never accessible to Claude or any AI, including while the job runs unattended.
- Cash-flow forecast.
- Alerts: unusual or duplicate expenses, abnormal income, comparison with past periods.
- Tracking of standing orders / recurring charges and their billing source.
- Data export.
- Per-period change of the extra charity percentage.
- Likely later: investments, a mobile app (not now; the product is a web application with no installable app), automatic deposits/transfers.
- AI as a central driver and main motivation of the project: analysis, smart conclusions and suggestions based on the household's data. Includes AI suggesting a category for transactions that match no rule (today they are simply "unclassified", with no guessing). HARD CONSTRAINT: no AI ever has access to credentials. What financial data may be sent to an AI provider (what is sent, anonymization, hosting) must be decided before this is built (R-008). V1 design constraint: NFR-AI-01.
- Per-user-type permissions (for example edit vs view-only); in effect every action may become permission-dependent. V1 design constraint: NFR-EXT-01.
- Comparison between periods: select different periods to compare income, expenses and categories, with suitable charts.
- User-configurable charts (the user chooses which data feeds a chart) and "smart" charts (the V1/Later split of charts is decided, D-030).
- Product personality (mascot): a humorous character that accompanies the product, covering voice/speech style, personality, character and visual look. To be planned later in a dedicated sub-session; nothing is designed or built now.

### 3.3 Non-goals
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
- **FR-DASH-03 Filter.** User can filter by provider/account, category, type (income/expense), ma'aser flag, classification status (classified/unclassified/manual), and text in description. Every displayed field is filterable (FR-XC-01); date filters use the selected date basis (FR-DATE-04).
  - AC: filters combine with AND; clearing filters restores the full period view.
- **FR-DASH-04 Sort and group.** User can sort by date, amount, category, description, and group by category, provider, or month. Every displayed field is sortable (FR-XC-01); date sorting and month grouping use the selected date basis (FR-DATE-04).
  - AC: group subtotals sum to the overall total of the filtered set.
- **FR-DASH-05 Month-by-category view.** A table/matrix of categories by month is available.
  - AC: matches the per-category per-month totals of the legacy sheet for migrated 2026 data (links FR-MIG-02).
- **FR-DASH-06 Unclassified indicator.** The dashboard shows the count and total of unclassified transactions in the period with a link to the work queue (FR-RUL-06).
  - AC: count equals the number of transactions with category "unclassified" in the period.
- **FR-DASH-07 Charity widget.** Shows charity status from FR-CHR-04.
- **FR-DASH-08 Date basis in the dashboard.** Wherever the dashboard offers a date filter, date sort or month grouping, the user can choose the date basis (original date or effective date) as defined in FR-DATE-04.
  - AC: the active date basis is visible next to the period selector in every dashboard view.
- **FR-DASH-09 Basic charts (V1; split accepted, D-030).** The dashboard includes these basic charts, drawn from the same filtered data as the tables: (a) expenses by parent category for the selected period; (b) income vs expenses per month, with net; (c) charity: required vs donated per month and the running balance (FR-CHR-10). Charts that let the user choose their own data, "smart" charts, period-comparison charts and forecast charts are Later (section 3.2).
  - AC: every chart value equals the corresponding table total for the same filters and date basis.
  - AC: charts respond to the dashboard filters (FR-DASH-03) and the date basis (FR-DASH-08); internal transfers are excluded and refunds are netted as in FR-DASH-01.
  - AC: each chart shows exact values on hover/focus and has a text/table equivalent, so it is readable without color perception.
- **FR-DASH-10 Cash-flow view (V1, minimal; accepted, D-031).** A view shows income, expenses and net per month on the effective-date basis by default (FR-DATE-04). It is not a forecast; the cash-flow forecast is Later.
  - AC: with invented data, a salary received on 31 March and given the effective date 1 April appears in April's income in this view, and in March's when the user switches the basis to the original date.
  - AC: internal transfers are excluded (FR-CAT-04) and refunds are netted (D-018).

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
  - AC: a skipped duplicate keeps its effective date and approval state unchanged.
- **FR-IMP-12 Deterministic transaction ID.** Identical-looking transactions are real (for example two charges of the same amount, same date, same merchant), so every transaction gets a unique ID produced by a fixed, documented, deterministic algorithm from the transaction's own attributes: provider, account/card, date, amount, normalized description, and the provider's reference number when a reliable one exists. The ID is never random and never depends on import order or file name. Rows with identical attributes are interchangeable and are distinguished by an occurrence number among identical rows (D-020).
  - AC (stability): importing the same transaction again (same file, an overlapping file, or a later export) always produces the same ID and is recognized as a duplicate.
  - AC (distinctness): two genuinely different transactions never share an ID, including two with identical amount, merchant and date.
  - AC: the ID of a transaction is identical whatever the file name, the order of rows in the file, the order of imports, or the batch it arrives in.
  - AC: a file containing two identical rows adds two transactions; re-importing that file adds none.
  - AC: a later overlapping file containing only one of the two identical rows adds none.
  - AC: a file containing three identical rows imported after a file with two of them adds exactly one transaction.
  - AC: the algorithm is documented, and automated tests with fixed inputs assert fixed expected IDs, so that any change to the algorithm is detected.
  - Open design item (not a PRD decision): the exact algorithm and which provider fields count as reliable are defined in the architecture/data-model phase and depend on the Isracard, Amex and Max sample exports (Q-007, Q-012). Risk R-007 applies.
- **FR-IMP-13 Undo an import.** The user can undo an import per import batch. Undo removes the WHOLE batch, because if the wrong file was imported everything in it is wrong. Before it executes, the system shows a warning that lists how many rows are affected and, individually, WHICH rows of the batch the user had manually modified (category, flag or notes) or approved, and requires explicit confirmation. The undo screen has a text field for the reason for the cancellation (optional). The undone batch stays in the import history, marked "undone", with its reason (D-021, D-037).
  - AC: the warning lists each manually modified row of the batch individually (not only a count), plus the total number of rows to be removed.
  - AC: nothing is removed without explicit confirmation; cancelling leaves the ledger unchanged.
  - AC: after the undo, none of the batch's transactions remain, and the batch is marked "undone" in the import history.
  - AC: re-importing the correct file afterwards works normally: its rows are treated as new, and nothing is skipped as a duplicate because of the undone batch.
  - AC: undo affects only the chosen batch; transactions of other batches are untouched.
  - AC: the warning also lists individually which rows of the batch are approved (FR-APR-01); approved rows are removed only after the same explicit confirmation.
  - AC: the undo screen offers a text field for the reason for the cancellation; the reason is optional and is stored with the undone batch (D-042).
  - AC: after the undo, the batch's history entry remains, marked "undone", and keeps its file name, start/end dates, export time, first and last transaction snapshot and counts (FR-IMP-10), plus the reason, the time of the undo and the user who did it.
  - AC: the undone entry's reason is visible in the import history and the history stays filterable and sortable by status and reason (FR-XC-01).
- **FR-IMP-14 Classifying bank credits.** A bank credit whose description contains "זיכוי" (credit/refund wording) is a refund, i.e. negative expense (net expense), never income; for example a fee refund. A plain "זכות" (a deposit/credit line) with no "זיכוי" wording is income. Rules decide the category as usual; the "זיכוי" wording is the default signal for a refund, and rules (or manual classification) may also classify a bank credit into an expense-side category, which makes it a refund. Credits on cards are always refunds (D-018, D-023).
  - AC: a bank credit with "זיכוי" in the description and no other rule match is stored as a refund (type expense, refund indicator set) and reduces the expense total, not income.
  - AC: a bank credit described only as "זכות" with no "זיכוי" wording and no expense-side rule match is stored as income.
  - AC: a bank credit with no "זיכוי" wording that a rule or the user classifies into an expense-side category is stored as a refund.
  - AC: a card credit is stored as a refund.
  - AC: a credit that no rule resolves lands in "unclassified" for manual handling and follows the user's choice (income or refund) when classified.
- **FR-IMP-07 Classification on import.** Only genuinely new rows are classified by the rules (FR-RUL-02) at import; unmatched rows get "unclassified" automatically. At this stage there is no guessing (no similarity or heuristic suggestion); AI-suggested categories are Later (section 3.2). Rows skipped as duplicates (FR-IMP-06) are never classified.
  - AC: every newly added row ends with a category and a flag value.
  - AC: the classification step runs only on the set of newly added rows; skipped duplicates are not passed to it.
  - AC: a new row that matches no rule is stored with category "unclassified"; no category is guessed or suggested by any other mechanism.
- **FR-IMP-08 Unified row.** Every stored transaction has: ID, date, amount (positive), type (income/expense), refund indicator, description, provider and account/card, category (parent + sub), ma'aser flag, notes, import-batch reference, effective date (optional, FR-DATE-01), approval state (FR-APR-01).
  - AC: no stored row has a negative amount or a missing field in this list (notes may be empty; the import-batch reference is empty only for migrated rows, which carry a migration-batch reference instead).
  - AC: a credit row that refunds an expense (for example a card credit, or a bank credit classified as an expense-side category) is stored with type "expense" and the refund indicator set; its effect is negative (net expense) and it is never type "income" (D-018).
  - AC: every stored row can be traced to the import batch that created it.
  - AC: a newly imported row has no effective date (empty) and is unapproved.
- **FR-IMP-09 Error handling.** Rows that cannot be parsed are reported with row number and reason and are not silently dropped.
  - AC: the import summary lists all skipped rows; the valid rows are still importable after the user confirms.
- **FR-IMP-10 Import history.** The system records each import as metadata only: batch reference, time, provider, file name, counts of rows added, skipped as duplicates and unparseable, the start and end dates found in the file (earliest and latest transaction date), the date and time at which the provider's system exported the file (if known), and the first and the last transaction of the file in full, as they appear in the file (parsed transaction data, before any classification), for certain identification of the file's range. The file itself and any other file content are never stored (FR-IMP-11, D-019). An undone batch stays in the history, marked "undone", with the reason for the cancellation (FR-IMP-13).
  - AC: history lists every committed import with those fields.
  - AC: selecting a batch lists the transactions that carry its batch reference.
  - AC: a batch that has been undone is marked "undone" in the history, keeps all its metadata and shows the reason (FR-IMP-13).
  - AC: each history entry shows the file name, the earliest and latest transaction date found in the file, and the export date and time when the file contains it (otherwise empty).
  - AC: each history entry shows the first and the last transaction of the file in full as parsed from the file (date, amount, description, provider/account or card, reference when present).
  - AC: only the fields listed above are kept from the file; no other row, no raw file content and no file copy is stored.
  - AC: the file name is stored only in the import history record and never appears in logs or error messages (file names may contain personal details).
- **FR-IMP-11 No retention of uploaded files.** The system parses each uploaded file and stores only the resulting transactions and the import-history metadata of FR-IMP-10. The original file is discarded after processing, whether the import succeeded, failed or was cancelled, and is never kept on disk or in storage beyond the transient processing/preview step (D-019).
  - AC: after import, cancel or failure, no copy of the uploaded file exists in application storage, backups of application data or logs.
  - AC: the only data derived from a file that is kept is the transactions imported and the metadata fields of FR-IMP-10.
  - AC: logs and error messages never contain file contents or the file name, only row numbers and reasons.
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
  - AC: a transaction that matches no rule is classified "unclassified" automatically; there is no guessing at this stage (AI suggestion is Later, section 3.2).
- **FR-RUL-03 Rule editing.** User can add, remove, reorder, and change category/flag of rules; empty keywords are rejected.
  - AC: saved order is exactly what the user set and is used on the next classification run.
- **FR-RUL-04 Payment-app rule.** A seeded early rule classifies descriptions containing "bit" or "paybox" as "unclassified", ahead of all other rules.
  - AC: a description matching both this rule and a later keyword rule is "unclassified".
- **FR-RUL-05 Manual classification sticks.** A user-set category/flag on a transaction is marked as manual and is never overwritten by later imports, rule runs, or rule edits.
  - AC: after a manual change, re-importing an overlapping file and re-applying all rules leave that transaction unchanged.
  - AC: re-importing a file that contains a manually classified transaction (category, flag or notes set by the user) leaves all three fields exactly as the user set them; the row is reported as a skipped duplicate.
  - AC: re-importing a file that contains a transaction matched by the early "bit"/"paybox" rule and since classified manually does not reset it to "unclassified".
  - AC: user-entered notes are never overwritten by an import or a rule run.
  - AC: explicit user overrides of any automatic classification are covered by FR-RUL-11.
- **FR-RUL-06 Unclassified work queue.** A dedicated view lists unclassified transactions (most recent first) with fast per-row category/flag assignment and bulk assignment for selected rows.
  - AC: assigning a category removes the row from the queue immediately; the queue count matches FR-DASH-06.
  - AC: assigning a category from the queue (single or bulk) never asks for a reason (D-039).
- **FR-RUL-07 Create rule from a manual fix.** When classifying a transaction manually, the user may optionally create a rule from a chosen keyword and choose its position in the order.
  - AC: a created rule appears in the rules list at the chosen position.
- **FR-RUL-08 Retroactive correction per transaction.** User can change category and flag of any existing transaction, including ones auto-classified earlier.
  - AC: change is saved, marked manual, and reflected in the dashboard and charity figures.
- **FR-RUL-09 Re-apply rules to selection.** User can select transactions (by filter or by checkbox) and re-apply the current rules to them; transactions marked manual and, by default, approved transactions are skipped and reported (FR-APR-03).
  - AC: result summary shows how many were changed, unchanged and skipped as manual; no manual transaction changes.
- **FR-RUL-10 Rule preview.** Before re-applying, the user can preview how many and which transactions would change.
  - AC: preview count equals the number actually changed on confirm.
- **FR-RUL-11 Manual override of any automatic category.** The user can override any automatic category (and flag) assignment on any transaction, because a specific case may require it, whether it came from a rule at import, from a re-apply, or from migration. The override is made per transaction and is stored as manual.
  - AC: a user can change the category and flag of any single transaction regardless of how it was classified; the transaction is marked manual.
  - AC: a manual override is never overwritten by a later import, rule edit, re-apply or any other automatic process (FR-RUL-05).
  - AC: the user can clear the manual mark of a transaction; its classification then follows the current rules again (and the clearing is audited).
  - AC: an override of an approved transaction follows FR-APR-06.
  - AC: when the user overrides an automatic category, a reason field is offered; it is optional (רשות) and the override can be saved without it.
  - AC: no reason is asked for when the previous category is "unclassified": assigning a category to an unclassified transaction needs no explanation and shows no reason field.
  - AC: a reason, when given, is stored with the audit entry (NFR-AUD-01) and shown with the transaction's classification history.

### 4.5 Charity tracking (FR-CHR)

- **FR-CHR-01 Flag.** Every transaction has a ma'aser flag. On an income transaction it marks chargeable income; on an expense it marks an expense that reduces the base.
  - AC: flag is stored per transaction and set by rule or manually; unflagged transactions never enter the base.
- **FR-CHR-02 Base and ma'aser.** Base = sum of flagged income minus sum of flagged expenses for the period. Ma'aser due = 10% of the base (fixed).
  - AC: with invented data of flagged income 10,000 and flagged expenses 2,000, base = 8,000 and ma'aser due = 800; internal transfers never count.
  - AC: a refund of a flagged expense reduces the flagged expenses deducted from the base (net flagged expenses); with invented flagged expenses 2,000 and a flagged refund of 500, net flagged expenses = 1,500 and base = 8,500.
- **FR-CHR-03 Extra percentage.** Extra (chomesh) due = configurable percentage of the base, set in settings. It is additional to the fixed 10% ma'aser; the current value is 10, so the total required is 20% of the base.
  - AC: with the invented base of 8,000 and extra = 10, extra due = 800 and total required = 1,600 (20% of the base).
  - AC: changing the percentage in settings changes extra due and total required; the value applies to all periods (no per-period history in V1).
  - AC: because changing the percentage recalculates every period, the system shows a preview of the effect on past periods and requires explicit confirmation (FR-APR-09, D-033).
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
  - AC: charity period assignment uses the transaction's original date, never the effective date (FR-DATE-06, D-041).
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
- **FR-MGT-06 Change safety.** Destructive actions (delete category/rule, re-apply to many rows) require confirmation and state the effect size. Changes never alter approved transactions unless the user explicitly chooses to (FR-APR-03, FR-APR-04).
  - AC: confirming dialog shows the number of affected rows/rules.

### 4.7 History migration (FR-MIG)

- **FR-MIG-01 Import 2026 history.** One year (2026) of already-classified transactions from the existing sheets is migrated with their category, flag and notes, preserving existing classifications (not re-derived by rules).
  - AC: transaction count and date range match the source.
  - AC: migration transfers the data as it is: each transaction keeps the classification it has in the sheet, and transactions that are unclassified in the sheet stay in "unclassified".
  - AC: history is not reclassified; the bank-credit rule of FR-IMP-14 applies to new imports going forward only.
  - AC: migrated classified transactions arrive approved; transactions that are unclassified in the sheet arrive unapproved (FR-APR-07, D-034).
- **FR-MIG-02 Totals reconciliation.** After migration, per-category per-month totals equal those in the existing sheet.
  - AC: a reconciliation report shows source vs migrated totals per category and month with zero differences, or lists the differences.
  - AC: the reconciliation always compares on the original-date basis, regardless of the user's date-basis selection (FR-DATE-05).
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

### 4.9 Effective (cash-flow) date (FR-DATE)

- **FR-DATE-01 Original and effective date.** Every transaction has an original date (from the provider's file, never editable) and an optional effective date (empty means the same as the original). The user can set, change and clear the effective date per transaction (and for a selection of transactions) without losing the original date. The override affects only views that use the effective-date basis.
  - AC: setting an effective date leaves the original date unchanged; clearing it restores the original as the date used by the effective basis.
  - AC: the original date field cannot be edited by the user.
  - AC: with invented data, a salary dated 31 March with effective date 1 April keeps 31 March as its original date.
  - AC: setting or clearing an effective date changes no amount, category, flag or ID.
  - AC: when the user sets or changes an effective date, a field to enter the reason for the change is offered; the reason is optional (D-042) and is stored with the audit entry.
- **FR-DATE-02 Both dates visible and distinguished.** Wherever a transaction is shown, the user sees the original date and, when an override exists, the effective date, clearly distinguished: every effective date is clearly marked as such and shows the original date information, and the reason for the change is shown next to the dates.
  - AC: a row with an override shows both dates with a visible text marker (not color alone) that identifies the effective date as an override.
  - AC: a row without an override shows no override marker.
  - AC: wherever an effective date appears, it is labelled as an effective date and the original date of the same transaction is shown with it.
  - AC: the reason entered for the effective date is shown next to the two dates (for example in the row or its details), and is empty when none was given.
- **FR-DATE-03 Identity uses the original date only.** The transaction ID, the dedupe and the occurrence number (FR-IMP-12) always use the original date, never the effective date.
  - AC: setting, changing or clearing an effective date never changes the transaction's ID.
  - AC: re-importing a file that contains an overridden transaction skips it as a duplicate and leaves the override in place.
- **FR-DATE-04 Date-basis selector.** Filters, sorting and grouping offer a date-basis selector with two values: original date and effective date (the effective basis uses the original date for transactions without an override). The default basis is the original date in every view except the cash-flow view (FR-DASH-10), whose default is the effective date. The selection is remembered per view during the session.
  - AC: with basis = effective, the period filter, sort by date and group by month use the effective date; with basis = original they use the original date.
  - AC: the selector is available wherever a date filter, date sort or month grouping exists, and the active basis is always visible.
  - AC: over a period that contains both dates of every overridden transaction, totals are identical under both bases; they differ only for transactions whose two dates fall in different periods.
- **FR-DATE-05 Month-by-category matrix and legacy reconciliation under each basis.** The month-by-category matrix (FR-DASH-05) follows the selected date basis (default original). The reconciliation against the legacy sheet (FR-MIG-02) always uses the original-date basis regardless of the selector.
  - AC: with basis = effective, a transaction with an override appears in the matrix column of its effective month.
  - AC: the reconciliation report gives the same result whatever the user's current date-basis selection and ignores overrides.
- **FR-DATE-06 Charity uses the original date.** The charity period assignment (FR-CHR-08) uses the original date (decided, D-041).
  - AC: a transaction dated 31 December with an effective date in January counts in the December/year-end charity period.
- **FR-DATE-07 Traceability.** Setting, changing and clearing an effective date are recorded (who, when, previous value, reason) per NFR-AUD-01.
  - AC: the previous effective date is visible after a change.
  - AC: the reason given when the effective date was set or changed is stored with the audit entry and visible after later changes.

### 4.10 Approval of transactions (FR-APR)

- **FR-APR-01 Approved state.** Each transaction is either unapproved (the default for new rows) or approved. "Approved" means the user has reviewed the transaction and confirmed its classification (category and flag); an approved transaction is protected from automatic, rule-driven, structural and settings-driven changes (FR-APR-03). A transaction in "unclassified" cannot be approved.
  - AC: a newly imported row is unapproved.
  - AC: the approval state is shown on every transaction list and is filterable and sortable (FR-XC-01).
  - AC: an attempt to approve an "unclassified" transaction is refused with a message.
- **FR-APR-02 How a transaction becomes approved.** The user can approve a single transaction, a selection, a whole period (for example a month, by original date), or a whole import batch in one action.
  - AC: a bulk approval shows how many transactions will be approved and how many are skipped because they are unclassified (listed), and requires explicit confirmation.
  - AC: skipped unclassified rows do not block the approval of the rest of the scope.
- **FR-APR-03 Default protection.** Changes to rules (add, edit, reorder, remove, flag change), categories (re-parent, remove, merge), re-apply of rules, and settings that affect classification never alter approved transactions by default; they affect only new and unapproved transactions.
  - AC: after editing a rule and re-applying rules to a selection containing approved and unapproved rows, only unapproved, non-manual rows change; the summary reports the approved rows skipped.
  - AC: after a sub category is re-parented, approved transactions keep the parent category stored on them, and unapproved ones follow the new parent (D-032).
  - AC: no automatic process changes the category, parent category or flag of an approved transaction.
- **FR-APR-04 Explicit application to approved history.** The user can choose to apply a change to approved transactions by an explicit option ("include approved transactions"). Before it executes, a preview lists the approved transactions that would change (count and rows, before and after, as in FR-RUL-10), and explicit confirmation is required. The changed transactions stay approved, and the change is audited with before and after values.
  - AC: without the explicit option no approved transaction changes.
  - AC: the preview count equals the number of approved transactions actually changed on confirm.
  - AC: cancelling leaves every approved transaction unchanged.
- **FR-APR-05 Unapprove.** The user can unapprove a transaction, a selection, a period or a batch; unapproved transactions are again subject to changes.
  - AC: after unapproving, a subsequent re-apply of rules can change those transactions.
  - AC: approving and unapproving are audited.
- **FR-APR-06 Direct edits are explicit choices.** A direct user edit of a single approved transaction (category, flag, notes, effective date) is allowed, is an explicit choice by nature, keeps it approved, and is audited (D-035).
  - AC: the editing screen shows that the transaction is approved.
  - AC: the previous values are recorded and visible after the edit.
- **FR-APR-07 Migration.** Migrated transactions that are classified arrive approved; those unclassified in the sheet arrive unapproved (D-034).
  - AC: after migration, no rule edit or re-apply changes a migrated classified transaction unless the user chooses FR-APR-04.
- **FR-APR-08 Import and undo.** Rows added by an import are unapproved. A duplicate skipped on re-import keeps its approval state. Undo of an import removes the whole batch including approved rows, after the warning of FR-IMP-13 lists them individually.
  - AC: a re-import never changes the approval state of an existing transaction.
  - AC: undo removes approved rows only after explicit confirmation.
- **FR-APR-09 Settings that change past figures.** Changing the extra percentage recalculates the charity figures of every period (FR-CHR-03). Because this alters past results, the system shows a preview of the effect on past periods and requires explicit confirmation (D-033). Per-period percentages (defining the charity percentage per period) remain Later.
  - AC: the preview shows, per affected period, the required amount before and after.
  - AC: cancelling leaves the percentage unchanged.

### 4.11 Cross-cutting requirements (FR-XC)

- **FR-XC-01 Every displayed field is filterable and sortable.** In every table, list and view of the application (ledger, dashboard drill-downs, unclassified queue, rules, categories, templates, import history, charity drill-down, approval lists), every displayed field can be filtered and sorted.
  - AC: for every displayed column, the user can sort ascending and descending and set a filter suitable to its type: text contains, number range, date range (with the date basis, FR-DATE-04), selection from a list of values (including empty), true/false.
  - AC: filters on several fields combine with AND, and clearing them restores the full list.
  - AC: a field added to a view later is filterable and sortable too; the only exceptions are non-data controls (such as action buttons), listed in the design.
  - AC: computed fields (for example amount sign effect, running balance) are filterable and sortable.
- **FR-XC-02 Totals follow the filtered set.** Group subtotals and totals shown in a view always reflect the currently filtered rows.
  - AC: after any filter change the displayed totals equal the sum of the visible rows.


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
| BR-25 | A transaction keeps its original date; an optional effective (cash-flow) date overrides it only in views using the effective-date basis. ID and dedupe always use the original date. | Cash flow needs sensible dates (for example salary on the 31st counted next month) without breaking identity. | D-026 |
| BR-26 | Approved transactions are not changed by rule, category, flag or settings changes unless the user explicitly chooses to, with a preview. | Protects reviewed history. | D-027 |
| BR-27 | A transaction matching no rule is "unclassified" automatically; no guessing at this stage; the user can override any automatic category; AI suggestions are Later. | Predictable classification; AI planned as a later driver. | D-028, D-024 |
| BR-28 | Every displayed field is filterable and sortable. | The owner explores data freely. | D-025 |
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
  - AC: after processing, the only file-derived data kept is the import-history metadata of FR-IMP-10 (which includes the file name; file names may contain personal details and live only in that record).
- **NFR-PERF-01 Performance.** Dashboard for a year of data (order of several thousand transactions) renders in under 3 seconds in a current desktop browser; an import of one provider file of up to about 2,000 rows completes in under 30 seconds.
  - AC: measured on a representative dataset.
- **NFR-BAK-01 Backup and recovery.** Data is backed up automatically at least daily, restore is documented and tested, and the user can retrieve a full copy of their data.
  - AC: a restore test recovers the ledger, rules, categories and settings.
- **NFR-AUD-01 Change traceability.** Changes (classification, flags, notes, effective dates, approvals, undo) record who/when/previous value (user is owner or spouse) to allow undoing mistakes.
  - AC: the previous category of a transaction can be seen after a change.
  - AC: changes to classification, flags, notes, effective dates, approval state and import undo record who, when and previous value, and are retained as an audit trail (history is never silently overwritten).
  - AC: where the user gave a reason (undo of an import, effective date change, override of an automatic category), it is stored with the audit entry.
- **NFR-USE-01 Desktop-sized screens first.** Primary layouts target desktop-sized browser screens; a mobile app is not now (Later, section 3.2).
  - AC: all V1 screens are usable at desktop-sized browser windows.
- **NFR-PLAT-01 Web application, nothing to install.** The product is a web application (a website) used in a browser. There is nothing to install and no installable app. Consequently it is a hosted service reachable from the household's browsers, with access control (NFR-PRIV-01, NFR-SEC-01), server-held data with backups (NFR-BAK-01), and uploads over the web (NFR-SEC-03). The supported browsers are the current and previous major versions of the mainstream desktop browsers (D-040); the exact list is recorded in the architecture overview.
  - AC: every V1 function works in a browser with no installation step on the user's device.
  - AC: the supported browsers and minimum versions are listed in the architecture overview and the V1 acceptance run uses them.
- **NFR-EXT-01 Permission-ready design.** Today every user may do everything, but different permissions per user type (for example edit vs view-only) are expected later. V1 must not hard-code the assumption that every user may do every action.
  - AC: every user action (for example import, undo import, classify, approve, change rules, change settings, set effective date) is a distinctly identifiable action that a permission check can be attached to without changing the feature itself.
  - AC: audit entries record which user performed each action (NFR-AUD-01).
  - AC: in V1 both users hold all actions, and no V1 screen depends on a permission being absent.
- **NFR-AI-01 AI-ready data.** AI analysis is a later central feature (section 3.2). V1 data and structure must make it feasible: clean, consistent data, retained history and an audit trail.
  - AC: categories, flags, dates (original and effective), amounts and types are stored in consistent, typed fields (no free-text encodings).
  - AC: history is retained and manual/automatic classification provenance and approval state are recorded per transaction.
  - AC: no AI function exists in V1; nothing in V1 sends financial data to an AI provider.
- **NFR-I18N-01** per FR-SET-01/02.

## 7. Data and sources overview

Entities (structure only):
- Transaction: ID, fingerprint, date, amount, type, description, provider, account/card, parent category, sub category, flag, classification source (rule/manual/migrated), notes, refund indicator, import-batch reference.
- Category: sub category, parent category, kind (income/expense), reserved marker.
- Rule: list (income/expense), position, keyword, target sub category, flag.
- Provider template: provider, bank-or-card, column mapping, credit column, date format, rows to skip.
- Opening balance (optional): provider account (bank account or card), amount, default zero; plus an optional opening charity balance.
- Setting: key, value (extra percentage, language, direction, ...).
- Import batch (metadata only): batch reference, provider, time, counts of added / skipped duplicates / unparseable. Also the file name, the start and end dates found in the file, the provider's export date and time (if known), and the first and last transaction of the file in full as parsed. No file copy and no other file content is stored.

Sources:
- Banks: Discount, Poalei Agudat Israel (debit/credit may be split into two columns).
- Cards: Cal, Isracard, Max, Amex.
- Legacy sheets (data, rules, mapping, settings) for the 2026 migration.
- Sample exports: available for banks and Cal as needed; Isracard, Amex and Max samples are not yet available (Q-007). Real exports must never be committed to docs or repositories.

## 8. Milestone outline

Each milestone is an end-to-end slice; no technology implied.
1. **M1 Ledger and dashboard core.** Seeded categories and a small test dataset; dashboard with totals, filter, sort, group on every field (FR-DASH-01..07, FR-XC, FR-CAT).
2. **M2 Import one provider.** Upload, template, preview, dedupe, import history and undo for one provider with an available sample (FR-IMP). Imported rows appear on the dashboard.
3. **M3 Classification and approval.** Rules (editable, ordered), unclassified queue, manual override that sticks, retroactive correction, approval of transactions (FR-RUL, FR-APR).
4. **M4 Charity.** Flags, base, ma'aser, extra, donated vs owed, carry-over balance (FR-CHR).
5. **M5 Effective date, charts and cash-flow view.** Effective-date override and date basis, basic charts, minimal cash-flow view (FR-DATE, FR-DASH-08..10).
6. **M6 Management page and settings.** Categories, templates, settings, opening balances, language/direction (FR-MGT, FR-SET).
7. **M7 Remaining providers.** Templates for all other providers as samples arrive (blocked per provider by Q-007).
8. **M8 Migration of 2026.** Rules, mapping, history, reconciliation report (FR-MIG).
9. **M9 Hardening.** Backup/restore test, security review, performance check against NFRs; household acceptance.

M8 may run earlier if the owner wants to validate with real history sooner. The owner accepted that V1 scope grew (D-036); this slicing is the mitigation (R-009).

## 9. Open questions and risks

See Q-001 to Q-024 and R-001 to R-009 in the accompanying open-questions list (to be merged here after review). Summary:
- Q-001, Q-002, Q-003, Q-008: resolved (D-002, D-016, D-017).
- Q-005: resolved (D-021).
- Q-010: resolved (D-022).
- Q-011: resolved (D-023).
- Q-013: resolved (D-022 confirmed).
- Q-014: withdrawn (no per-rule review during migration; FR-MIG-06 withdrawn).
- Q-004: resolved (D-020, FR-IMP-12).
- Q-015: resolved (D-030).
- Q-016: resolved (D-031).
- Q-017: resolved (D-041).
- Q-022: resolved (D-037).
- Q-023: resolved (D-040).
- Q-024: resolved (D-042).
- Q-018: resolved (D-032).
- Q-019: resolved (D-033).
- Q-020: resolved (D-034).
- Q-021: resolved (D-035).
- Q-012 exact ID algorithm and reliable provider fields (design item; depends on Q-007; trimmed or anonymized sample exports will be requested from the owner in the architecture phase).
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
- R-008 sending financial data to an AI provider is a privacy matter to decide before building AI features.
- R-009 V1 scope grew with the owner review notes (approval, effective date, universal filter/sort, charts, cash-flow view); the owner accepted this (D-036); milestone slicing (section 8) is the mitigation.

## Changelog

- 2026-12-15: Owner gave final approval of the PRD (V1 scope as drafted, including the accepted risk R-009). The PRD, the decision log (every entry formerly `proposed` is now `accepted`, the owner having approved the PRD as a whole including its decisions), the glossary and the risks/questions list are now Status accepted. Q-007 and Q-012 and risks R-001 to R-008 stay open; R-009 stays accepted. No requirement content changed.
- 2026-12-15: Initial draft (planner session).
- 2026-12-15: Owner answers: extra = 10% additional to ma'aser (total 20%); FR-CHR-02/03 figures fixed. SUPERSEDED: FR-CHR-04 "ma'aser and extra shown separately" wording (now one total donated, one remaining) and FR-CHR-06 allocation (withdrawn, ID retained). Added FR-CHR-10 (cumulative carry-over), FR-CHR-08 calendar year, BR-16/17/18, FR-CAT-04 internal-transfer rationale, D-016/D-017.
- 2026-12-15: Owner fourth round: Q-017 closed, the charity period uses the original date (FR-DATE-06 and FR-CHR-08 now state a decided rule; D-041); Q-024 closed, the reason fields are optional (FR-IMP-13, FR-DATE-01, FR-RUL-11 wording; D-042); the owner reconfirmed the default date basis is the original date, with the cash-flow view on the effective date (FR-DATE-04 unchanged); D-026 and D-027 marked accepted because D-031..D-035 and D-041 cover their remaining open details.
- 2026-12-15: Owner third review round: reasons for undo (stored with the undone batch, which stays in the history), for effective-date changes and for overriding an automatic category (optional; none needed when the previous category is "unclassified") (FR-IMP-13, FR-IMP-10, FR-DATE-01/02/07, FR-RUL-06, FR-RUL-11, NFR-AUD-01; D-037..D-039; Q-022 resolved; Q-024 new); supported browsers decided (NFR-PLAT-01, D-040, Q-023 resolved); Q-017 still open (default: original date); Q-012 note on sample exports. APPROVAL STATUS: the owner stated that anything he has not addressed in review so far is considered accepted. This records approval without explicit objection for the drafted content; the document stays Status draft, and the formal `accepted` marking waits for the owner's final approval of the PRD.
- 2026-12-15: Owner second review round: product is a web app in the browser, desktop-sized screens first, nothing to install (section 2, 3.2, NFR-USE-01 reworded, NFR-PLAT-01 new, NFR-PERF-01, D-029, Q-023); import history also stores file name and first/last transaction in full, still no file retention (FR-IMP-10, FR-IMP-11, NFR-SEC-03, section 7, D-019 updated; SUPERSEDED: earlier "no file name stored" wording; Q-022); accepted owner answers Q-015, Q-016, Q-018, Q-019, Q-020, Q-021 (D-030..D-035; Q-017 still open); V1 scope growth accepted (D-036, R-009); milestones re-sliced to M1..M9 (section 8).
- 2026-12-15: Owner review notes (sections 1-4.5), 11 items: permissions moved from non-goals to Later with permission-ready design constraint (NFR-EXT-01, section 2, 3.2/3.3, D-013); AI as central driver, vision statement, AI-ready data (NFR-AI-01, section 1, 3.2, D-024, R-008); period comparison, user-configurable/smart charts and mascot added to Later; basic V1 charts proposed (FR-DASH-09, Q-015); every displayed field filterable and sortable (FR-XC-01/02, FR-DASH-03/04, D-025); effective cash-flow date with date-basis selector (FR-DATE-01..07, FR-DASH-08, FR-DASH-10, FR-IMP-06/08/10 ACs, FR-MIG-02 AC, BR-25, D-026, Q-016, Q-017); import history also stores file start/end dates and export time (FR-IMP-10, D-019); no guessing for unclassified and manual override of any automatic category (FR-IMP-07, FR-RUL-02, FR-RUL-11, BR-27, D-028); approval of transactions protects past data (FR-APR-01..09, FR-IMP-13 AC, FR-RUL-09, FR-MGT-06, FR-MIG-01 AC, FR-CHR-03 AC, BR-26, D-027, Q-018..Q-021, R-009). M1/M3 outline updated.
- 2026-12-15: Owner answers Q-013 (confirmed: opening balances cover per-account and charity, default zero, changeable any time; FR-SET-06, FR-CHR-10) and Q-014: SUPERSEDED/WITHDRAWN FR-MIG-06 (ID retained) and the per-rule review; migration transfers data as it is (FR-MIG-01, FR-MIG-03 ACs; FR-MIG-02 unchanged, no refund adjustment); BR-24 and D-023 migration wording corrected.
- 2026-12-15: Owner answers Q-005, Q-010, Q-011: undo per whole batch with row-level warning (FR-IMP-13, FR-IMP-10 reworded, BR-22, D-021); optional opening balances per account and optional opening charity balance (FR-SET-06, FR-CHR-10 AC reworded, BR-23, D-022); bank credit classification and refund rules in migration (FR-IMP-14, FR-MIG-06, BR-24, D-023). SUPERSEDED: Q-005 proposed default (undo only unmodified rows), Q-010 proposed default wording, Q-011 proposed default. Q-013 and Q-014 added.
- 2026-12-15: Owner decision Q-004: deterministic unique transaction IDs with occurrence numbers (FR-IMP-12 added, FR-IMP-06 reworded: the "provider + date + reference, fingerprint fallback" wording is SUPERSEDED), BR-21, D-020, R-007, Q-012 (open design item). Q-004 closed.
- 2026-12-15: Owner answers Q-009 and Q-006: refunds are net expense (FR-IMP-08 extended, FR-DASH-01 / FR-CHR-02 / FR-CHR-05 ACs, BR-19, D-018); uploaded files not retained (FR-IMP-05 note, FR-IMP-10 reworded to metadata only, FR-IMP-11 added, NFR-SEC-03 reworded, BR-20, D-019). Q-004 and Q-005 stay open with proposed defaults; Q-011 added.
- 2026-12-15: Owner clarification on duplicates: FR-IMP-06 and FR-IMP-07 extended; FR-RUL-05 extended; BR-15 and D-015 added.
