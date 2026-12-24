# cflow PRD

Status: accepted
Date: 2026-12-17
Owner: product owner (household finance)

## 1. Summary and goal

cflow is a personal finance dashboard. Each user has their own separate data set (D-136). It consolidates income and expenses from several bank accounts and credit cards, categorizes them (parent/sub category), and tracks charity obligations automatically. It replaces a manual flow (a spreadsheet holding data and settings, fed by a locally run script).

Goal of V1: the household can upload provider exports, get a deduplicated, categorized ledger, see where money goes, see how much charity is still owed, and correct classifications themselves, with 2026 history migrated.

**Product vision.** The longer-term goal is a household finance assistant in which AI analysis, smart conclusions and suggestions are a central feature and a main driver of the project, not a side feature. V1 lays the foundation: clean, consistent, categorized, historical and auditable data (NFR-AI-01). No AI ever has access to credentials (NFR-SEC-02), and sending financial data to an AI provider is a privacy matter to be decided before that feature is built (R-008).

V1 success criteria:
1. Dashboard of income/expenses by category with filter, sort and group (FR-DASH).
2. Data intake by file upload, per-provider templates, deduplicated (FR-IMP).
3. Charity calculation and remaining-to-donate (FR-CHR).
4. Management page: categories, flags, settings, editable rules, retroactive correction (FR-MGT, FR-RUL).
5. 2026 history migrated (FR-MIG).

## 2. Users and usage

- Many users, one data set each (D-136, which supersedes the shared view of D-013). A user sees and changes only their own accounts, transactions, categories, rules, settings, imports and history. The product owner is the only user for now; others join by invitation. In this document "the household" means the user and their own data set.
- One user is the operator: invites and removes users and runs releases and backups. The operator role gives no view of another user's financial data in the app; what the person who runs the service can reach outside the app is stated in NFR-PRIV-01.
- Sharing a data set with another person (view or edit) is Later (section 3.2); the design leaves room for it (NFR-EXT-01, ADR 0023).
- Web application used in a browser (a website) on desktop-sized screens first; sign-in, the dashboard and the charity widget are also viewable on phone-sized screens (NFR-USE-01, D-096); nothing to install and no installable app (NFR-PLAT-01). Typical use: periodic (e.g. monthly) upload of exports, then review of unclassified items, then reading the dashboard and the charity status.
- Hebrew, right-to-left UI in V1; language and direction are a setting so English/LTR can be added later.

## 3. Scope

### 3.1 V1 in
- Providers: banks (Discount, Poalei Agudat Israel) and cards (Cal, Isracard, Max). Amex is not a provider: not in V1 and not in the foreseeable future (D-071).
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
- Per-provider setting to set the effective date of EVERY card row from its billing date (so the cash-flow view shows card spending when the money leaves the bank). Off in V1 (D-055).
- AI as a central driver and main motivation of the project: analysis, smart conclusions and suggestions based on the household's data. Includes AI suggesting a category for transactions that match no rule (today they are simply "unclassified", with no guessing). HARD CONSTRAINT: no AI ever has access to credentials. What financial data may be sent to an AI provider (what is sent, anonymization, hosting) must be decided before this is built (R-008). V1 design constraint: NFR-AI-01.
- Sharing a data set with another user by e-mail, with a view or an edit role; in effect every action may become permission-dependent. V1 design constraint: NFR-EXT-01, ADR 0023.
- A product on the regular market: open sign-up, billing, and what the law and security ask of it. Studied in parallel to the friends-and-family stage, not built now (D-140). Access is by invitation until then.
- No standing access of the operator to users' data outside the app: access on request, limited in time and logged. Belongs to the market product (D-140).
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
  - AC: for migrated 2026 data the per-category per-month totals match the legacy sheet as compared by the reconciliation of FR-MIG-02 (which lists internal transfers and refunds explicitly); the matrix itself excludes internal transfers (FR-CAT-04) and nets refunds (FR-DASH-01).
- **FR-DASH-06 Unclassified indicator.** The dashboard shows the count and total of unclassified transactions in the period with a link to the work queue (FR-RUL-06).
  - AC: count equals the number of transactions with category "unclassified" in the period.
- **FR-DASH-07 Charity widget.** Shows charity status from FR-CHR-04, to a user who tracks charity (FR-SET-07). It is also shown when the dashboard period is a custom date range: it then shows the whole month or calendar year that contains the range, and says which period it shows (D-063).
  - AC: with a custom range inside one calendar month, the widget shows that whole month; with a custom range inside one calendar year but spanning several months, it shows that whole calendar year.
  - AC: the widget always displays a visible label naming the period it actually shows, whatever the dashboard period is.
  - AC: a custom range that spans more than one calendar year is open (Q-043); until it is decided, the widget is shown and labelled with the period it uses.
- **FR-DASH-08 Date basis in the dashboard.** Wherever the dashboard offers a date filter, date sort or month grouping, the user can choose the date basis (original date or effective date) as defined in FR-DATE-04.
  - AC: the active date basis is visible next to the period selector in every dashboard view.
- **FR-DASH-09 Basic charts (V1; split accepted, D-030).** The dashboard includes these basic charts, drawn from the same filtered data as the tables: (a) expenses by parent category for the selected period; (b) income vs expenses per month, with net; (c) charity: required vs donated per month and the running balance (FR-CHR-10), only for a user who tracks charity (FR-SET-07). Charts that let the user choose their own data, "smart" charts, period-comparison charts and forecast charts are Later (section 3.2).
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
- **FR-IMP-03 Per-provider template.** Each provider has a template mapping its columns to the unified format: date, description/business, amount, card/account identifier, credit column (for banks that split debit and credit), date pattern (provider files hold dates as text in a provider-specific pattern, including two-digit years where the provider uses them), the header row (its number or a text marker), a footer stop rule (the file has a preamble above the header and a footer such as a totals row or legal text, neither of which is data), where the account identifier is found (a column of every row, or a named cell of the preamble), and a bank-vs-card flag. For a card, the date mapped as the transaction's date is the PURCHASE date (the date of the deal), not the billing (charge) date (D-047). A card template also maps the billing date and, where the provider shows installments, the installment number and the installment total (all optional and provider-specific).
  - AC: a trimmed sample file per provider imports into the unified format with correct date, amount sign/type and description; each provider's date pattern is the one recorded in its template (BR-11), and no pattern is assumed for a provider whose template is not yet verified.
  - AC: for every card template the mapped date is the purchase date; a card transaction's original date is never its billing date (D-047).
  - AC: a card template maps `purchase_date` (the original date), `billing_date`, `installment_no` and `installment_total`; the last three are optional and are stored as typed fields on the transaction, never edited by the user.
  - AC: each installment row of a file is its own transaction; two installments of the same deal are different transactions (FR-IMP-12, D-059).
  - AC: rows above the header row and from the footer onward are never imported as transactions.
  - AC: a template never reads, stores or logs a card holder's name or any other personal detail found in a file's preamble; the card number is used only through its last four digits to map to the household's account, and is not displayed.
  - AC: a provider's own category column, where a file has one, is ignored by classification and is not stored on the transaction in V1.
  - AC: the structure of each provider's file (columns, preamble, footer, reference column or its absence) is recorded, with invented examples only, in `reference/import-formats.md`; the template follows it.
- **FR-IMP-04 Templates are editable data.** Templates can be viewed and changed in the management page without redeploying. In a card template the transaction date is always the purchase date (D-047).
  - AC: changing a column mapping affects the next import only; past data is unchanged.
  - AC: a card template cannot be saved with the billing (charge) date as the transaction date.
- **FR-IMP-05 Preview before commit.** Before committing, the user sees counts (new, duplicate, unparseable) and a sample of rows. The uploaded file is held only transiently for this step and is discarded on confirm, cancel or timeout (FR-IMP-11).
  - AC: nothing is written to the ledger until the user confirms; cancel leaves the ledger unchanged.
  - AC: the preview shows how many rows that would be added fall on dates that already hold transactions of another import batch or of the migrated history, and warns when there are any (a sign that descriptions differ between exports; risk R-013).
  - AC: the preview lists every group of identical rows (two or more) with the number in the file, the number already in the ledger and the number to be added (risk R-007).
  - AC: the preview counts rows whose original date is earlier than data already imported for the same account, by month ("N rows dated in earlier months, M of them in months with approved transactions"), as expected for installments, so nothing shifts silently.
- **FR-IMP-06 Dedupe.** Each transaction has a unique, deterministic ID (FR-IMP-12). A row is a duplicate if its ID matches an existing transaction. (Supersedes the earlier "ID = provider + date + reference, fingerprint fallback" wording, D-020.)
  - AC: importing the same file twice adds zero rows the second time; importing two overlapping files adds only the non-overlapping rows.
  - AC: two genuinely distinct rows with identical date, amount and description within one file are both kept (see FR-IMP-12).
  - AC: a row detected as a duplicate is skipped and the existing record is left completely untouched: its category, flag, notes and classification source are unchanged, and classification is not re-run on it.
  - AC: a duplicate whose existing record was manually classified, or was left "unclassified" by the early payment-app rule ("bit"/"paybox"), keeps exactly that state after the re-import (it is never reset to "unclassified" or re-derived by rules).
  - AC: the import report lists the number of duplicates skipped (and, per row, the matching existing transaction ID) separately from rows added and rows unparseable.
  - AC: a skipped duplicate keeps its effective date and approval state unchanged.
- **FR-IMP-12 Deterministic transaction ID.** Identical-looking transactions are real (for example two charges of the same amount, same date, same merchant), so every transaction gets a unique ID produced by a fixed, documented, deterministic algorithm from the transaction's own attributes: provider, account/card, date, direction (debit or credit), amount and normalized description. The provider's reference number is optional: it is not required, and it is not part of the ID unless it is proven reliable for a provider (D-049); the legacy sheet has none. The ID is never random and never depends on import order or file name. Rows with identical attributes are interchangeable and are distinguished by an occurrence number among identical rows (D-020).
  - AC (stability): importing the same transaction again (same file, an overlapping file, or a later export) always produces the same ID and is recognized as a duplicate.
  - AC (distinctness): two genuinely different transactions never share an ID, including two with identical amount, merchant and date.
  - AC: the ID of a transaction is identical whatever the file name, the order of rows in the file, the order of imports, or the batch it arrives in.
  - AC: a file containing two identical rows adds two transactions; re-importing that file adds none.
  - AC: a later overlapping file containing only one of the two identical rows adds none.
  - AC: a file containing three identical rows imported after a file with two of them adds exactly one transaction.
  - AC: the algorithm is documented, and automated tests with fixed inputs assert fixed expected IDs, so that any change to the algorithm is detected.
  - Design items (not PRD decisions): the exact algorithm is defined in the architecture (ADR 0013) and was checked against the Isracard and Max samples (D-065; Isracard has a voucher number that is stored for checking and is not part of the ID, Max has no per-row reference), and the remaining unknowns are verified on the first real import preview (Q-012); whether any provider's reference is reliable enough to become part of that provider's ID is decided per provider later, only if proven; installments are decided in D-059. Risk R-007 applies.
  - AC: whether or not a provider file contains a reference number, the same transaction gets the same ID; a reference, when present, is stored for checking and does not change the ID.
  - AC: a legacy-sheet row without any reference gets an ID from the same algorithm as an imported row (FR-MIG-04).
  - AC: two installments of the same deal (same purchase date, merchant and amount, different installment numbers n of N) are different transactions, and re-importing installment n of N is recognized as a duplicate (D-059).
  - AC: descriptions are normalized by one fixed procedure (the architecture's contract, ADR 0013, frozen with the ID version): Unicode NFKC; removal of bidirectional and invisible characters; removal of Hebrew points; mapping of typographic quotes and dashes to plain ones; collapsing every run of whitespace to one space and trimming; lower-casing. The same normalization is used for the ID, for search and for rule matching, so descriptions that differ only in case, spacing or invisible marks are the same transaction (D-073).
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
  - AC: the warning states how many of the batch's rows were also present in later files (skipped there as duplicates).
  - AC: the warning lists individually the rows of the batch that have an effective-date override.
  - AC: any batch can be undone at any time; a batch that is already undone cannot be undone again (D-075).
- **FR-IMP-14 Classifying credits: income or refund.** A credit line (a bank credit or a card credit) is income or a refund according to the KIND of the category it lands in, not according to text matching (D-043, which supersedes D-023). A credit is matched against the rules first, the income list and then the expense list (D-074), and a matching rule wins. The kind of the matched category decides the type: an income-side category makes it income; an expense-side category makes it a refund (negative expense, net expense, never income). A credit that matches no rule is "unclassified"; the wording `spec.prd.credit_refund_wording` (“Credit (refund wording)”) stays only as a provisional hint for how an unclassified credit is counted until it is classified.

  Decision table:

  | # | Situation | Result |
  |---|-----------|--------|
  | 1 | The credit matches a rule whose category is income-side | Income, in that category |
  | 2 | The credit matches a rule whose category is expense-side | Refund (negative expense) in that category |
  | 3 | The credit matches no rule and a bank credit's description contains `spec.prd.credit_refund_wording` (“Credit (refund wording)”) | "unclassified", counted provisionally as a refund |
  | 4 | The credit matches no rule and a bank credit's description has no `spec.prd.credit_refund_wording` (“Credit (refund wording)”) (for example a plain `spec.prd.credit` (“Credit”)) | "unclassified", counted provisionally as income |
  | 5 | A card credit matches no rule | "unclassified", counted provisionally as a refund (card credits are refunds, D-018) |
  | 6 | The user classifies or reclassifies a credit manually | The kind of the chosen category decides income or refund; there is no separate switch |
  | 7 | The credit matches a rule and its description also contains `spec.prd.credit_refund_wording` (“Credit (refund wording)”) | The rule wins; the wording is ignored |

  - AC (row 1): a credit matching a rule into an income-side category is stored as income (type income, no refund indicator).
  - AC (row 2): a credit matching a rule into an expense-side category is stored as a refund (type expense, refund indicator set) and reduces that category's expense total, not income.
  - AC (row 3): a bank credit with `spec.prd.credit_refund_wording` (“Credit (refund wording)”) and no rule match is stored as "unclassified", is counted provisionally as a refund, and carries a visible "unclassified" badge.
  - AC (row 4): a bank credit without `spec.prd.credit_refund_wording` (“Credit (refund wording)”) and no rule match is stored as "unclassified", is counted provisionally as income, and carries the "unclassified" badge.
  - AC (row 5): a card credit with no rule match is stored as "unclassified" and counted provisionally as a refund.
  - AC (row 6): when the user assigns a category to an unclassified or already classified credit, the type becomes income or refund by the kind of that category, and the screen shows the resulting type next to the category picker.
  - AC (row 7): a credit that matches an income rule and contains `spec.prd.credit_refund_wording` (“Credit (refund wording)”) is stored as income.
  - AC: once a credit is classified, its provisional treatment ends; the type always follows the kind of its category.
- **FR-IMP-15 File handling.** Provider files are handled by fixed rules (D-073).
  - AC: a file of at least 10 MB and at least 20,000 rows is accepted; a file above the limits is rejected with a clear message and no side effect.
  - AC: for CSV files the text encoding is detected as follows: a byte-order mark is respected; otherwise strict UTF-8 is tried, then Windows-1255; a file that fits neither is rejected.
  - AC: an uploaded file is held only transiently, for at most 15 minutes, for the preview (FR-IMP-05, FR-IMP-11).
  - AC: per-provider details (columns, delimiter, sign convention, foreign-currency rows, zero-amount rows) are recorded in `reference/import-formats.md`; a row the template cannot interpret is reported (FR-IMP-09).
- **FR-IMP-07 Classification on import.** Only genuinely new rows are classified by the rules (FR-RUL-02) at import; unmatched rows get "unclassified" automatically. At this stage there is no guessing (no similarity or heuristic suggestion); AI-suggested categories are Later (section 3.2). Rows skipped as duplicates (FR-IMP-06) are never classified.
  - AC: every newly added row ends with a category and a flag value.
  - AC: the classification step runs only on the set of newly added rows; skipped duplicates are not passed to it.
  - AC: a new row that matches no rule is stored with category "unclassified"; no category is guessed or suggested by any other mechanism.
- **FR-IMP-08 Unified row.** Every stored transaction has: ID, date, amount (zero or positive), type (income/expense), refund indicator, description, provider and account/card, category (parent + sub), ma'aser flag, notes, import-batch reference, effective date (optional, FR-DATE-01) with its source (import or user, FR-DATE-08), billing date, installment number and installment total (optional, from the file, never edited by the user), approval state (FR-APR-01).
  - AC: no stored row has a negative amount or a missing field in this list (notes may be empty); every row carries a batch reference: the import batch that created it, or, for rows created by the migration, the migration batch.
  - AC: a credit row that refunds an expense (for example a card credit, or a bank credit classified as an expense-side category) is stored with type "expense" and the refund indicator set; its effect is negative (net expense) and it is never type "income" (D-018).
  - AC: every stored row can be traced to the import batch that created it.
  - AC: a newly imported row is unapproved and has no effective date, except an installment row with a billing date, whose effective date is set automatically at import from the billing date, with source "import" (FR-DATE-08).
  - AC: the type of a credit row follows the kind of its category (FR-IMP-14); while the category is "unclassified" the type is provisional.
  - AC: the amount, description, direction, original date and ID of a stored transaction cannot be edited by the user.
  - AC: a zero amount is valid: a row with amount 0 is stored, shown and classified like any other row (type from the direction in the file: a zero amount has no sign, so with a single signed amount column it is read as a positive amount, and with separate debit and credit columns the filled column decides, both zero meaning debit), is counted in the row counts, and has no effect on any total; the import summary lists such rows as an informational note "zero amount" (not an error, FR-IMP-09; D-088).
  - AC: an amount has at most two decimals and is at most 99,999,999.99 in absolute value; a row above the maximum is reported as unparseable with the reason "amount too large".
  - AC: an opening balance of an account (FR-SET-06) may be negative (an overdraft or a card debt), has at most two decimals and is at most 99,999,999.99 in absolute value; the opening charity balance is non-negative with the same maximum (FR-SET-06).
  - AC: the extra percentage is non-negative with at most two decimals (D-054, D-080).
  - AC: any other value limit is a validation rule of the design and is tested there.
- **FR-IMP-09 Error handling.** Rows that cannot be parsed are reported with row number and reason and are not silently dropped.
  - AC: the import summary lists all skipped rows; the valid rows are still importable after the user confirms.
  - AC: an amount in a file with more than two decimals is never rounded: the row is reported as unparseable with the reason `amount_precision` (NFR-MONEY-01, D-044).
- **FR-IMP-10 Import history.** The system records each import as metadata only: batch reference, time, provider, file name, counts of rows added, skipped as duplicates and unparseable, the start and end dates found in the file (earliest and latest transaction date), the date and time at which the provider's system exported the file (if known), and the first and the last transaction of the file in full, as they appear in the file (parsed transaction data, before any classification), for certain identification of the file's range. The file itself and any other file content are never stored (FR-IMP-11, D-019). An undone batch stays in the history, marked "undone", with the reason for the cancellation (FR-IMP-13).
  - AC: history lists every committed import with those fields.
  - AC: selecting a batch lists the transactions that carry its batch reference.
  - AC: a batch that has been undone is marked "undone" in the history, keeps all its metadata and shows the reason (FR-IMP-13).
  - AC: each history entry shows the file name, the earliest and latest transaction date found in the file, and the export date and time when the file contains it (otherwise empty).
  - AC: each history entry shows the first and the last transaction of the file in full as parsed from the file (date, amount, description, provider/account or card, reference when present).
  - AC: only the fields listed above are kept from the file; no other row, no raw file content and no file copy is stored.
  - AC: the file name is stored only in the import history record and never appears in logs or error messages (file names may contain personal details).
  - AC: the first and the last transaction of a file mean the first and the last data rows of the file in file order (D-073).
  - AC: the export date and time are stored as written in the file, without time-zone conversion (D-073).
- **FR-IMP-11 No retention of uploaded files.** The system parses each uploaded file and stores only the resulting transactions and the import-history metadata of FR-IMP-10. The original file is discarded after processing, whether the import succeeded, failed or was cancelled, and is never kept on disk or in storage beyond the transient processing/preview step (D-019).
  - AC: after import, cancel or failure, no copy of the uploaded file exists in application storage, backups of application data or logs.
  - AC: the only data derived from a file that is kept is the transactions imported and the metadata fields of FR-IMP-10.
  - AC: logs and error messages never contain file contents or the file name, only row numbers and reasons.
  - AC: a failed or abandoned upload leaves no residue after the transient step times out.

### 4.3 Categories (FR-CAT)

- **FR-CAT-01 Two-level categories.** Each transaction has a parent category and a sub category; income categories use the same structure.
  - AC: a sub category belongs to exactly one parent; every transaction references an existing sub category.
- **FR-CAT-02 Sub-to-parent mapping.** The mapping from sub category to parent category is data, editable by the user. A transaction stores only its sub category; its parent is always the current parent of that sub category. Re-parenting a sub category is ALWAYS possible and applies to ALL transactions of that sub category, approved ones included (D-045). There are no split parents. Renaming is always allowed and relabels the category everywhere (no totals change); it is audited, and the name is unique among siblings of the same kind (case-insensitive); reserved categories may be renamed in label only (D-056).
  - AC: re-parenting a sub category updates the dashboard grouping of all its transactions, approved and unapproved.
  - AC: a sub category has exactly one parent at any time; no view shows it under two parents, and the grand total is unchanged by a re-parent.
  - AC: past reports change retroactively when a sub category is re-parented; before it is applied, a preview shows, per year, the totals of the old parent and of the new parent before and after and the number of transactions affected, and explicit confirmation is required.
  - AC: re-parenting needs no "include approved" option (FR-APR-04) and is audited (who, when, old parent, new parent, optional reason, number of transactions affected).
  - AC: renaming a category changes no total and is refused when a sibling of the same kind already has that name (case-insensitive).
- **FR-CAT-03 Reserved categories.** "unclassified", "internal transfer" and the charity category exist by default and cannot be deleted.
  - AC: attempts to delete them are refused with a message.
  - AC: the charity category is identified by a fixed internal marker, not by its name; its label can be renamed but it stays the charity category (D-076).
  - AC: the charity category carries no ma'aser flag and rejects one; a debit cannot be moved into an income-side category, and a credit follows FR-IMP-14 (D-076).
- **FR-CAT-04 Internal transfers.** Transactions categorized "internal transfer" (bank debits paying card bills, transfers between the household's own accounts) are excluded from income/expense totals, charity base, and dashboard category totals, but remain visible in the ledger and filterable. Rationale: a transfer between the household's own accounts (for example from one bank account to another) is neither income nor expense, only money moving within the household's money; and the bank-side debit that pays a credit-card bill is not an expense, because the card's itemized statement already lists the real expenses, so counting both would double count. Excluding them keeps the cash flow correct.
  - AC: for a test set with a card-bill debit and its itemized card transactions, totals count only the itemized transactions.
- **FR-CAT-05 Cancel a category with a replacement; delete only if never used.** A sub category can be cancelled "from now on" with a replacement that charts and reports use; old transactions keep their original category (D-046, D-056).
  - AC: cancelling a sub category requires a replacement: an active, non-reserved sub category of the same kind (income or expense), not the category itself; if the replacement is later cancelled, reports follow the chain to the first active category.
  - AC: the reserved categories ("unclassified", "internal transfer", charity) cannot be cancelled and cannot be a replacement.
  - AC: a cancelled category cannot be chosen for any new assignment (manual classification, work queue, bulk assignment, re-apply, create-rule, import classification) and cannot be the target of a new or edited rule; its existing transactions keep their category unchanged, approved ones included, and their IDs are untouched.
  - AC: dashboards, charts, the month-by-category matrix, group-by-category, cash-flow and the default category filter use the replacement (the first active category of the chain) and its parent; the ledger shows both the stored category and the replacement used by reports.
  - AC: type, refund indicator, flag and charity period of a transaction never change because of a cancellation or replacement.
  - AC: the confirmation of a cancellation lists the rules whose target is the cancelled category (count and rows); on confirm they are retargeted to the replacement in the same operation, each change audited, and a reactivation offers "restore these rules" without retargeting back automatically.
  - AC: past reports change retroactively; before a cancellation or a reactivation is applied, a preview shows the before and after figures per year and explicit confirmation is required.
  - AC: a cancelled category can be reactivated (its replacement is cleared); reactivation is refused when an active sibling of the same kind has the same name.
  - AC: a category can be deleted outright only if it has never been used (no transactions, no rules, not a replacement); anything used is cancelled instead, and a deletion is audited.
  - AC: there is no separate "merge" feature: cancelling A with replacement B is the non-destructive merge; physically moving A's transactions to B is an ordinary bulk classification (approved rows only through FR-APR-04).
  - AC: every cancellation, replacement change, reactivation, rename, re-parent and deletion is audited.

### 4.4 Classification rules (FR-RUL)

- **FR-RUL-01 Rule structure.** A rule has: keyword, target category (sub), ma'aser flag value, and a matching mode: substring (the default) or whole word (FR-RUL-02). Income and expense rules are separate ordered lists. A debit is matched against the expense list only. A credit is matched against the income list first and then the expense list (D-074); the kind of the matched category decides whether it is income or a refund (FR-IMP-14).
  - AC: a debit is matched only against expense rules.
  - AC: a credit is matched against income rules and then expense rules, the first match winning, and its type then follows the kind of the matched category (FR-IMP-14).
- **FR-RUL-02 Matching.** Matching is case-insensitive substring on the description, except for a rule whose matching mode is whole word, which matches only a whole word (D-062); the first matching rule in list order wins; if none match, category is "unclassified".
  - AC: with rules [A: "shop", B: "shop x"] a description "SHOP X ltd" gets A's category; reordering B above A changes the result.
  - AC: a transaction that matches no rule is classified "unclassified" automatically; there is no guessing at this stage (AI suggestion is Later, section 3.2).
  - AC: a rule in whole-word mode matches its keyword only when the keyword is not part of a longer word; a word is a run of letters and digits, so the characters around it must not be letters or digits (or it is at the start or end of the description).
  - AC: every rule is plain substring unless it is in whole-word mode; the seeded payment-app rules of FR-RUL-04 are in whole-word mode, and the user can switch the mode on or off for any rule (D-081).
- **FR-RUL-03 Rule editing.** User can add, remove, reorder, and change category/flag of rules; empty keywords are rejected.
  - AC: saved order is exactly what the user set and is used on the next classification run.
  - AC: adding, editing, reordering or removing a rule never changes existing transactions; a rule affects only new imports and an explicit re-apply (FR-RUL-09, D-074).
  - AC: each rule has a whole-word switch, off by default for a new rule; switching it changes how the rule matches from the next classification run (D-081).
- **FR-RUL-04 Payment-app rule.** A seeded early rule classifies descriptions containing the WHOLE WORD "bit" or the WHOLE WORD "paybox" (case-insensitive) as "unclassified", ahead of all other rules. The two keywords match as whole words only, not as part of a longer word (D-062, which supersedes D-006).
  - AC: with invented descriptions, "BIT transfer", "pay via bit", "bit-123" and "PayBox 2026" are classified "unclassified" by this rule.
  - AC: with invented descriptions, "Orbit Cafe", "habit store" and "card bill debit" are not caught by this rule and are classified by the other rules as usual.
  - AC: a description matching both this rule and a later keyword rule is "unclassified".
  - AC: the seeded rule carries a visible "system rule" label; moving or deleting it needs an explicit confirmation that restates its purpose; otherwise it is a normal editable rule (D-074).
- **FR-RUL-05 Manual classification sticks.** A user-set category/flag on a transaction is marked as manual and is never overwritten by later imports, rule runs, or rule edits.
  - AC: after a manual change, re-importing an overlapping file and re-applying all rules leave that transaction unchanged.
  - AC: re-importing a file that contains a manually classified transaction (category, flag or notes set by the user) leaves all three fields exactly as the user set them; the row is reported as a skipped duplicate.
  - AC: re-importing a file that contains a transaction matched by the early "bit"/"paybox" rule and since classified manually does not reset it to "unclassified".
  - AC: user-entered notes are never overwritten by an import or a rule run.
  - AC: explicit user overrides of any automatic classification are covered by FR-RUL-11.
  - AC: a manual change of only the flag also marks the transaction manual (D-074).
- **FR-RUL-06 Unclassified work queue.** A dedicated view lists unclassified transactions (most recent first) with fast per-row category/flag assignment and bulk assignment for selected rows.
  - AC: assigning a category removes the row from the queue immediately; the queue count matches FR-DASH-06.
  - AC: assigning a category from the queue (single or bulk) never asks for a reason (D-039).
- **FR-RUL-07 Create rule from a manual fix.** When classifying a transaction manually, the user may optionally create a rule from a chosen keyword and choose its position in the order.
  - AC: a created rule appears in the rules list at the chosen position.
- **FR-RUL-08 Retroactive correction per transaction.** User can change category and flag of any existing transaction, including ones auto-classified earlier.
  - AC: change is saved, marked manual, and reflected in the dashboard and charity figures.
- **FR-RUL-09 Re-apply rules to selection.** User can select transactions (by filter or by checkbox) and re-apply the current rules to them; transactions marked manual and, by default, approved transactions are skipped and reported (FR-APR-03).
  - AC: result summary shows how many were changed, unchanged and skipped as manual; no manual transaction changes.
  - AC: the re-apply summary counts a transaction that is both manual and approved once, as manual; the precedence is manual, then approved, then unchanged (D-074).
- **FR-RUL-10 Rule preview.** Before re-applying, the user can preview how many and which transactions would change.
  - AC: preview count equals the number actually changed on confirm.
- **FR-RUL-11 Manual override of any automatic category.** The user can override any automatic category (and flag) assignment on any transaction, because a specific case may require it, whether it came from a rule at import, from a re-apply, or from migration. The override is made per transaction and is stored as manual.
  - AC: a user can change the category and flag of any single transaction regardless of how it was classified; the transaction is marked manual.
  - AC: a manual override is never overwritten by a later import, rule edit, re-apply or any other automatic process (FR-RUL-05).
  - AC: the user can clear the manual mark of a transaction; its classification then follows the current rules again (and the clearing is audited).
  - AC: an override of an approved transaction follows FR-APR-06.
  - AC: when the user overrides an automatic category, a reason field is offered; it is optional (`spec.prd.optional` (“optional”)) and the override can be saved without it.
  - AC: the reason field is offered whenever the previous category is anything other than "unclassified" (assigned by a rule, set manually, or migrated); no reason is asked for when the previous category is "unclassified": assigning a category to an unclassified transaction needs no explanation and shows no reason field.
  - AC: a reason, when given, is stored with the audit entry (NFR-AUD-01) and shown with the transaction's classification history.
  - AC: clearing the manual mark re-classifies the transaction at once by the current rules, and the clearing is audited (D-074).
  - AC: clearing the manual mark of an approved transaction is a direct edit (FR-APR-06): it keeps the transaction approved and is audited; if the current rules would re-classify it as "unclassified" (no rule matches), the clearing is refused with the message to unapprove the transaction first, and the manual mark and category stay as they were.

### 4.5 Charity tracking (FR-CHR)

- **FR-CHR-01 Flag.** Every transaction has a ma'aser flag. On an income transaction it marks chargeable income; on an expense it marks an expense that reduces the base.
  - AC: flag is stored per transaction and set by rule or manually; unflagged transactions never enter the base.
- **FR-CHR-02 Base and ma'aser.** Base = sum of flagged income minus sum of flagged expenses for the period. Ma'aser due = 10% of the base (fixed). All charity figures are exact, with no rounding at any step (NFR-MONEY-01, D-044).
  - AC: with invented data of flagged income 10,000 and flagged expenses 2,000, base = 8,000 and ma'aser due = 800; internal transfers never count.
  - AC: a refund of a flagged expense reduces the flagged expenses deducted from the base (net flagged expenses); with invented flagged expenses 2,000 and a flagged refund of 500, net flagged expenses = 1,500 and base = 8,500.
  - AC: a negative base is allowed: when flagged expenses exceed flagged income, the required amount is negative, exactly and with no floor, and the carry-over absorbs it; with invented flagged income 1,000 and flagged expenses 1,600, the base is -600, ma'aser due = -60, extra due (extra = 10) = -60 and total required = -120 (D-058).
- **FR-CHR-03 Extra percentage.** Extra (chomesh) due = configurable percentage of the base, set in settings. It is additional to the fixed 10% ma'aser. For a new user it is 0 and is only an option (D-147); the owner's value is 10, so the total required there is 20% of the base.
  - AC: with the invented base of 8,000 and extra = 10, extra due = 800 and total required = 1,600 (20% of the base).
  - AC: changing the percentage in settings changes extra due and total required; the value applies to all periods (no per-period history in V1).
  - AC: because changing the percentage recalculates every period, the system shows a preview of the effect on past periods and requires explicit confirmation (FR-APR-09, D-033).
  - AC: with the invented base 100.03 and extra = 10, ma'aser due = 10.003, extra due = 10.003 and total required = 20.006 exactly (no rounding).
  - AC: two invented months with base 100.03 each have total required 20.006 each; the combined period has base 200.06 and total required 40.012, which equals both the sum of the months and 20% of the combined base exactly.
  - AC: the extra percentage accepts at most two decimals (for example 12.34); a value with more decimals is rejected with a message (D-054).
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
  - AC: the first tracked period is the month of the earliest transaction in the ledger (D-073), also when the user switches the tracking on later (D-147).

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
- **FR-MGT-07 Accounts and cards.** Each bank account and card is a managed item: the user sees a list with a nickname, the provider, an active flag and the optional opening balance (FR-SET-06) (D-079).
  - AC: an account is created from the first import that carries a new account or card identifier, after the user confirms the mapping from the file's identifier to a nickname.
  - AC: the nickname can be changed; accounts are not merged in V1.
  - AC: account and card numbers are never displayed, in full or in part; only the nickname is shown.
  - AC: a user can add an account or card before its first import, with a provider, a nickname and an optional opening balance; a nickname that looks like a card or account number is refused (D-136), while four digits in a nickname are allowed (D-146).

### 4.7 History migration (FR-MIG)

- **FR-MIG-01 Import 2026 history.** One year (2026) of already-classified transactions from the existing sheets is migrated with their category, flag and notes, preserving existing classifications (not re-derived by rules).
  - AC: transaction count and date range match the source.
  - AC: migration transfers the data as it is: each transaction keeps the classification it has in the sheet, and transactions that are unclassified in the sheet stay in "unclassified".
  - AC: history is not reclassified; the bank-credit rule of FR-IMP-14 applies to new imports going forward only.
  - AC: migrated classified transactions arrive approved; transactions that are unclassified in the sheet arrive unapproved (FR-APR-07, D-034).
  - AC: refunds and internal transfers that the legacy sheet stored as rows are migrated as they are: a legacy refund becomes a refund row (type expense, refund indicator set) in its category, and a legacy internal transfer becomes a row in "internal transfer"; none is dropped, merged or reclassified (D-048).
  - AC: the sheet's signs and columns map to (type, refund indicator) as observed in the owner's examples (D-084): a negative amount on an expense row becomes a refund (type expense, refund indicator set, amount stored positive); internal-transfer rows keep their category and direction; the mapping is written in the migration specification before migration.
  - AC: the owner loads the legacy history through the in-app upload; the details (what counts as a duplicate rule, re-run policy, whether the migration batch appears in the import history, rows outside 2026) are defined in the migration specification (D-080).
  - AC: legacy rows of a provider that is no longer a provider are migrated like every other row, as history: the provider label stays on the rows, there is no template and no future import for it (D-083).
- **FR-MIG-02 Totals reconciliation.** After migration, per-category per-month totals equal those in the existing sheet. The legacy sheet stored refunds and internal transfers as rows; the reconciliation report lists them explicitly (D-048).
  - AC: the report shows, per sub category and calendar month (by original date), source vs migrated totals with zero differences, or lists the differences.
  - AC: the report lists internal transfers explicitly and separately (per month: count and total, outside the category totals), so the sheet can be compared with and without them.
  - AC: the report lists refunds explicitly and separately (per month: count and total), in addition to their effect on the net category totals.
  - AC: unclassified rows appear as their own line in the report.
  - AC: the reconciliation always compares on the original-date basis, regardless of the user's date-basis selection (FR-DATE-05).
  - AC: the sheet's monthly category totals are taken to include the unclassified rows and, for now, the internal-transfer rows (D-084); because the internal-transfer part is provisional, the report keeps internal transfers as a separate line so the comparison can be repeated without them.
- **FR-MIG-03 Rules and mapping migration.** Existing expense rules (about 300), income rules (few), and the sub-to-parent category mapping (about 19 parents) migrate as editable data in their current order. Duplicates and the empty-keyword rule are removed and the removals are reported.
  - AC: classifying a set of source descriptions with the migrated rules gives the same category as the source for all non-removed rules; the clean-up report lists each removed rule.
  - AC: rules and the sub-to-parent mapping migrate as they are, apart from the agreed clean-up of exact duplicates and the empty-keyword rule, and from the legacy sheet's own payment-app rules (the keywords "bit" and "paybox", which are plain substrings): these are replaced by the seeded whole-word rule of FR-RUL-04, and the replacement is listed in the clean-up report (D-082).
  - Note: migrated rules remain editable on the management page afterwards (FR-MGT-02), so any rule can be changed later.
- **FR-MIG-06 (withdrawn) Refund rules migrate as refunds.** Withdrawn and superseded: migration does not reclassify, review or adjust rules or history. Migration transfers the data as it is (FR-MIG-01, FR-MIG-03). The ID is retained and not reused.
  - AC: migration produces no per-rule refund/income verdicts, no special report listing of such rules, and no refund-vs-income adjustment in the reconciliation (FR-MIG-02).
- **FR-MIG-04 Migration dedupe.** Migrated rows get IDs from the SAME algorithm as future imports (FR-IMP-12), computed from the legacy row's own attributes (provider, account/card, date, direction, amount, description). The legacy data has no provider reference, and none is required (D-048, D-049). Later imports of the same transactions are therefore recognized as duplicates.
  - AC: importing a 2026 provider file after migration adds only rows not already present.
  - AC: a fixed-input test shows that a legacy row and the matching provider-file row with the same attributes get the identical ID.
  - AC: migrated rows get IDs without any provider reference.
- **FR-MIG-05 Re-runnable safely.** Running migration twice does not duplicate data.
  - AC: second run adds zero rows.
- **FR-MIG-07 ID compatibility check and adoption step.** Before the migration is accepted, the owner runs a compatibility check in the app (D-048, D-057): the owner uploads a small real export for a period the legacy sheet also covers, and a dry run (nothing is written) reports the rows matched by ID, the rows matched only by a looser comparison (with the differing fields shown on screen) and the unmatched rows. Real data is never placed in the repository, the documents or builder sessions; only pass/fail and counts are recorded. Where legacy and export rows differ, a one-time adoption step inside the import preview reconciles them (D-057).
  - AC: for each provider with a real export, the owner's check shows that the sampled migrated rows and the matching imported rows are recognized as the same transactions.
  - AC: any mismatch is reported as a count of migrated rows that match no export row, and does not silently produce duplicates.
  - AC: the migration is not accepted while the check fails for any provider with an available sample (providers without samples: Q-007).
  - AC: the record of the check contains only pass/fail and counts.
  - AC (adoption step): for an incoming row that is not a duplicate by ID, the import preview looks for an unmatched legacy row of the same provider and account, the same direction, the exact same amount and the same date, whose description matches under a looser comparison; the proposed pairs are shown side by side with the differing fields and the counts "confirmed duplicates by ID", "proposed adoptions" and "new".
  - AC (adoption step): the owner confirms or rejects each group or all; on confirmation the incoming row is not inserted, the legacy row takes the ID the incoming row computes (an audited re-key recording old ID, new ID, batch and user), and every later re-import dedupes by ID alone.
  - AC (adoption step): a rejected candidate is inserted as a new row; nothing is merged silently.
  - AC (adoption step): a migrated row is marked as legacy until a provider row has matched or been adopted into it; installment rows, which lack the installment number in the legacy data, are always handled by adoption.

### 4.8 Settings, language, RTL (FR-SET)

- **FR-SET-01 Language setting.** UI language is a setting; V1 ships Hebrew; all user-visible text comes from a translatable source (no hardcoded strings).
  - AC: adding a second language requires no change to feature logic.
- **FR-SET-02 Direction.** Text direction (RTL/LTR) follows the language setting and can be set explicitly.
  - AC: with direction switched, layout mirrors and tables/columns/icons remain correct.
- **FR-SET-03 Number, date and currency formatting.** Formats follow the locale; currency is the local currency in V1.
  - AC: dates display per locale; amounts are displayed with as many decimals as needed, at least 2 and at most 6 (NFR-MONEY-01, D-053); amounts are stored and calculated exactly, with no rounding (NFR-MONEY-01).
- **FR-SET-04 Mixed-direction text.** Descriptions mixing Hebrew and Latin/digits display readably in RTL.
  - AC: sample mixed descriptions render with correct order.
- **FR-SET-06 Optional opening balances.** For each provider account (each bank account and each card) the user can optionally set a manual opening balance, for example the amount in a bank account at the start. The default is zero and the setting is optional; opening balances are not required in V1 and matter later for the cash-flow forecast (D-022).
  - AC: the opening balances cover both per-account balances and the opening charity balance; all default to zero and can be changed at any time.
  - AC: with no setting, every account's opening balance is zero and nothing in V1 depends on it.
  - AC: an opening balance can be set and edited per bank account and per card and persists.
  - AC: opening balances never alter income/expense totals, category totals or the charity base.
  - AC: the opening charity balance is entered as a non-negative amount together with an explicit choice, "still owed" or "overpaid", matching the sign convention of FR-CHR-10.
- **FR-SET-07 Charity tracking is a choice.** Whether the charity screens and figures (FR-CHR) are shown is a setting of each user (D-139, D-147, D-149).
  - AC: a new user is asked until they answer, and tracking is off until they switch it on. The extra percentage (FR-CHR-03) starts at 0 for them and is an option in the settings.
  - AC: switching it off or on changes no transaction, flag, setting or figure; the user who was there before keeps it on.
  - AC: the question and the switch say which income counts; the balance always runs from the first month of the ledger, also over months in which tracking was off.
  - AC: while tracking is off, or not answered yet, the ma'aser flag shows on no screen. Underneath, all income of a new user counts: every credit that is income and not an internal transfer carries the flag, whether it came by import, rule, classification, history migration or a change by hand, so switching tracking on finds all their income, the past included. From then on a flag the user takes off stays off. A legacy sheet that marks any row decides by its own marks. For the user who was there before only their own marks count, with tracking on or off, and no figure of theirs changes.
- **FR-SET-05 Settings are data.** All settings are stored and editable in the app (FR-MGT-04), not hardcoded.

### 4.9 Effective (cash-flow) date (FR-DATE)

- **FR-DATE-01 Original and effective date.** Every transaction has an original date (from the provider's file, never editable) and an optional effective date (empty means the same as the original). The user can set, change and clear the effective date per transaction (and for a selection of transactions) without losing the original date. The override affects only views that use the effective-date basis.
  - AC: setting an effective date leaves the original date unchanged; clearing it restores the original as the date used by the effective basis.
  - AC: the original date field cannot be edited by the user.
  - AC: with invented data, a salary dated 31 March with effective date 1 April keeps 31 March as its original date.
  - AC: setting or clearing an effective date changes no amount, category, flag or ID.
  - AC: when the user sets or changes an effective date, a field to enter the reason for the change is offered; the reason is optional (D-042) and is stored with the audit entry.
  - AC: every effective date records its source: "import" when it was set automatically at import (FR-DATE-08) or "user" when a user set or changed it; clearing it by a user keeps it cleared.
  - AC: transaction dates are calendar dates without a time or a time zone.
  - AC: an effective date must lie within 12 months before or after the original date; a date further away is refused with a message (D-078).
  - AC: when the user sets an effective date for a selection, the dialog shows before confirmation how many rows will change and which rows are refused because the date is more than 12 months from their original date (listed); the rows within range are changed, the refused rows stay unchanged and do not block the rest, and the summary after the action repeats both counts.
- **FR-DATE-02 Both dates visible and distinguished.** Wherever a transaction is shown, the user sees the original date and, when an override exists, the effective date, clearly distinguished: every effective date is clearly marked as such and shows the original date information, and the reason for the change is shown next to the dates.
  - AC: a row with an override shows both dates with a visible text marker (not color alone) that identifies the effective date as an override.
  - AC: a row without an override shows no override marker.
  - AC: wherever an effective date appears, it is labelled as an effective date and the original date of the same transaction is shown with it.
  - AC: the reason entered for the effective date is shown next to the two dates (for example in the row or its details), and is empty when none was given.
- **FR-DATE-03 Identity uses the original date only.** The transaction ID, the dedupe and the occurrence number (FR-IMP-12) always use the original date, never the effective date.
  - AC: setting, changing or clearing an effective date never changes the transaction's ID.
  - AC: re-importing a file that contains an overridden transaction skips it as a duplicate and leaves the override in place.
- **FR-DATE-04 Date-basis selector.** Filters, sorting and grouping offer a date-basis selector with two values: original date and effective date (the effective basis uses the original date for transactions without an override). The default basis is the original date in every view except the cash-flow view (FR-DASH-10), whose default is the effective date. The selection is remembered per view until the user signs out (D-078).
  - AC: with basis = effective, the period filter, sort by date and group by month use the effective date; with basis = original they use the original date.
  - AC: the selector is available wherever a date filter, date sort or month grouping exists, and the active basis is always visible.
  - AC: over a period that contains both dates of every overridden transaction, totals are identical under both bases; they differ only for transactions whose two dates fall in different periods.
- **FR-DATE-05 Month-by-category matrix and legacy reconciliation under each basis.** The month-by-category matrix (FR-DASH-05) follows the selected date basis (default original). The reconciliation against the legacy sheet (FR-MIG-02) always uses the original-date basis regardless of the selector.
  - AC: with basis = effective, a transaction with an override appears in the matrix column of its effective month.
  - AC: the reconciliation report gives the same result whatever the user's current date-basis selection and ignores overrides.
- **FR-DATE-06 Charity uses the original date.** The charity period assignment (FR-CHR-08) uses the original date (decided, D-041).
  - AC: a transaction dated 31 December with an effective date in January counts in the December/year-end charity period.
- **FR-DATE-07 Traceability.** Setting, changing and clearing an effective date are recorded (who, when, previous value, reason, source) per NFR-AUD-01.
  - AC: the previous effective date is visible after a change.
  - AC: the reason given when the effective date was set or changed is stored with the audit entry and visible after later changes.
  - AC: an effective date set automatically at import is audited like a user change (actor: the importing user, action: import commit).
- **FR-DATE-08 Installment rows get an automatic effective date.** At import, a row that is an installment (it has an installment number) and has a billing date gets its effective date set automatically to the billing date, with source "import" and the reason "installment" (D-059). Only installment rows get an automatic effective date: setting it for every card row is a per-provider setting that is Later and off in V1 (D-055). Installments behave exactly like any other transaction otherwise: the charity period follows the original date (the purchase date) as for every transaction (FR-DATE-06, D-041), and the billing-date effective date affects only the cash-flow view and the date-basis selector, as any effective date does.
  - AC: an installment row with a billing date is stored with effective date = billing date, source "import" and reason "installment"; its original date is the purchase date.
  - AC: a card row that is not an installment gets no automatic effective date.
  - AC: if the user edits or clears an automatic effective date, its source becomes "user" and a cleared date stays cleared; a later re-import never restores it (a skipped duplicate never changes it, FR-IMP-06).
  - AC: an installment row without a billing date keeps its effective date empty and is listed in the import report as "installment without billing date".
  - AC: the charity period of an installment is assigned by its original date, exactly as for any other transaction; no special case.
  - AC: in the cash-flow view (effective-date basis) each installment appears in its billing month.

### 4.10 Approval of transactions (FR-APR)

- **FR-APR-01 Approved state.** Each transaction is either unapproved (the default for new rows) or approved. "Approved" means the user has reviewed the transaction and confirmed its classification (category and flag); an approved transaction is protected from automatic, rule-driven, structural and settings-driven changes (FR-APR-03). A transaction in "unclassified" cannot be approved.
  - AC: a newly imported row is unapproved.
  - AC: the approval state is shown on every transaction list and is filterable and sortable (FR-XC-01).
  - AC: an attempt to approve an "unclassified" transaction is refused with a message.
  - AC: an approved transaction is never in the category "unclassified".
- **FR-APR-02 How a transaction becomes approved.** The user can approve a single transaction, a selection, a whole period (for example a month, by original date), or a whole import batch in one action.
  - AC: a bulk approval shows how many transactions will be approved and how many are skipped because they are unclassified (listed), and requires explicit confirmation.
  - AC: skipped unclassified rows do not block the approval of the rest of the scope.
  - AC: approving a period always uses the original date, whatever date basis the screen is showing; the dialog states this.
- **FR-APR-03 Default protection.** Changes to rules (add, edit, reorder, remove, flag change), re-apply of rules, and settings that affect classification never alter approved transactions by default; they affect only new and unapproved transactions. Category changes do not rewrite any transaction: re-parenting a sub category applies to all transactions, approved ones included (FR-CAT-02, D-045), and cancelling a category leaves every transaction's stored category unchanged (FR-CAT-05, D-056).
  - AC: after editing a rule and re-applying rules to a selection containing approved and unapproved rows, only unapproved, non-manual rows change; the summary reports the approved rows skipped.
  - AC: after a sub category is re-parented, all its transactions, approved and unapproved, are under the new parent (FR-CAT-02).
  - AC: no automatic process changes the category or flag of an approved transaction; a re-parent is an explicit user action (FR-CAT-02).
  - AC: cancelling a category, or changing its replacement, changes no stored category of any transaction, approved or not.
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
  - AC: a direct edit that would put an approved transaction into "unclassified" is refused with the message to unapprove it first (D-074); this includes clearing the manual mark when the current rules would re-classify the transaction as "unclassified" (FR-RUL-11).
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
  - AC: the date-basis selector applies only to lists of transactions and aggregates of transactions; other lists (import history, audit lists, reconciliation) filter and sort by their own date.
  - AC: in an ordered list (such as the rules), sorting or filtering is a temporary view and never changes the stored order; reordering is disabled while a sort other than the stored order, or a filter, is active.
- **FR-XC-02 Totals follow the filtered set.** Group subtotals and totals shown in a view always reflect the currently filtered rows, except that internal transfers are never part of a total (FR-CAT-04), even when the list shows them.
  - AC: after any filter change the displayed totals equal the sum of the visible rows other than internal transfers.
  - AC: a view that shows internal transfers states that its totals do not include them.

### 4.12 History and restore (FR-HIS)

- **FR-HIS-01 History view.** The user can open the change history of a transaction and of the other audited items (rules, categories, templates, settings, opening balances, accounts), showing who, when, the action, the previous value, the new value and the reason when one was given (D-077).
  - AC: the history of a transaction shows every change to its classification, flag, notes, effective date and approval state in order.
  - AC: the history is filterable and sortable like every list (FR-XC-01).
- **FR-HIS-02 Restore a previous value.** From the history the user can restore the previous value of a single field; the restore is itself audited (D-077).
  - AC: restoring a field sets it to the chosen earlier value and writes a new audit entry.
  - AC: restoring a value on an approved transaction follows FR-APR-06 (an explicit choice, audited).
  - AC: restoring a category that has since been cancelled is refused with a message (FR-CAT-05).


## 5. Business rules

| ID | Rule | Rationale | Decision |
|----|------|-----------|----------|
| BR-01 | Ma'aser flag on income = chargeable; on expense = deductible income-related cost (all flagged expenses deducted, education included). | Charity base is net income-related. | D-001 |
| BR-02 | Base = flagged income - flagged expenses; ma'aser = 10% of base; extra = configurable fixed % (currently 10), additional to ma'aser, so the total required is currently 20% of the base. | Matches how the household computes obligations today. | D-002 |
| BR-03 | Donated is computed from transactions in the charity category; that category has no flag; no manual donation entry. | Single source of truth, no double entry. | D-003 |
| BR-04 | Some income and expense areas (e.g. rental) and some costs (parking, tolls, public transport) are deliberately unflagged; flags are per rule, not uniform in a category. | Preserves owner's established practice. | D-004 |
| BR-05 | First matching rule wins; case-insensitive substring (whole word for rules in whole-word mode); separate income/expense lists; default "unclassified". | Simple, predictable, order is meaningful. | D-005, D-062 |
| BR-06 | Payment-app transfers (the whole words "bit" and "paybox") are deliberately "unclassified" by an early rule and classified manually; the keywords do not match inside longer words. | They cannot be classified automatically, and words such as "orbit" must not be caught. | D-062 (supersedes D-006) |
| BR-07 | Manual classification is never overwritten. | Prevents loss of user work. | D-007 |
| BR-08 | Internal transfers are excluded from totals. | Avoids double counting card bills against itemized card rows. | D-008 |
| BR-09 | Transaction ID comes from the deterministic algorithm of FR-IMP-12 (provider, account/card, date, direction, amount, normalized description, occurrence number); the provider reference is optional and not part of the ID unless proven reliable; imports dedupe. | Overlapping exports are routine; legacy rows have no reference. | D-049 (supersedes D-009, D-020) |
| BR-10 | Intake is by file upload with per-provider templates; the user picks the provider. | Detection by header words was unreliable. | D-010 |
| BR-11 | Provider files hold dates as text in a provider-specific pattern recorded in the template: Discount MM/DD/YYYY, Isracard dd.mm.yy (two-digit year read as 20yy), Max dd-mm-yyyy; the other providers' patterns are verified at their first import; no pattern is assumed for an unverified provider. | Observed export formats (the earlier "all others DD/MM/YYYY" was wrong). | D-070 (supersedes D-010) |
| BR-12 | V1 migrates 2026 only; acceptance is matching per-category per-month totals. | Bounded scope with objective check. | D-011 |
| BR-13 | Rules and categories are editable data; existing rules migrate as editable. | Owner maintains classification. | D-012 |
| BR-14 | Per-period change of the extra percentage is deferred. | Not needed now. | D-002 |
| BR-16 | Donations are not allocated between ma'aser and extra. Remaining to donate = total required (ma'aser + extra) - total donated. | The owner compares total set aside against total required at month end. | D-016 |
| BR-17 | The charity period is the calendar year (monthly view also available); the balance of over/under-donation carries over cumulatively across periods and years. | Obligations accumulate until donated. | D-017 |
| BR-18 | Internal transfers (between own accounts; bank debit paying a card bill) are neither income nor expense and are excluded from totals. | Avoids double counting, keeps cash flow correct. | D-008 |
| BR-19 | Refunds and credits on the expense side are not income: they are negative expense that reduces the expense total of their category (net expense). A refund of a flagged expense reduces the deducted flagged expenses; a refund in the charity category reduces donated. A credit is a refund when it lands in an expense-side category and income when it lands in an income-side category (the kind of the category decides, FR-IMP-14). | Keeps category totals, charity base and donated true to net spending. | D-018, D-043 |
| BR-20 | Uploaded source files are not retained; only parsed transactions plus import-batch metadata are stored. | Privacy; minimal sensitive data at rest. | D-019 |
| BR-21 | Every transaction ID comes from a fixed deterministic algorithm over the transaction's own attributes; identical rows are told apart by an occurrence number; IDs never depend on import order or file name; the provider reference is optional. | Identical real transactions exist; duplicates must be recognized reliably on re-import. | D-020, D-049 |
| BR-22 | Undo of an import removes the whole batch after a warning that lists the manually modified rows individually and an explicit confirmation; the batch is marked "undone". | A wrong file makes everything in it wrong; manual work must never be lost silently. | D-021 |
| BR-23 | Opening balances default to zero; an optional manual opening balance per bank account and card, and an optional opening charity balance. | Not relevant for V1; needed later for the cash-flow forecast. | D-022 |
| BR-24 | A credit is income or a refund by the kind of the category it lands in: a matching rule wins; income-side makes income, expense-side makes a refund; an unmatched credit is "unclassified" and the wording `spec.prd.credit_refund_wording` (“Credit (refund wording)”) (or a card credit) only makes it count provisionally as a refund until classified. Applies to new imports going forward; migrated history is not reclassified. | Keeps net expense correct, e.g. for fee refunds, without text-matching surprises. | D-043 (supersedes D-023) |
| BR-25 | A transaction keeps its original date; an optional effective (cash-flow) date overrides it only in views using the effective-date basis. ID and dedupe always use the original date. | Cash flow needs sensible dates (for example salary on the 31st counted next month) without breaking identity. | D-026 |
| BR-26 | Approved transactions are not changed by rule, category, flag or settings changes unless the user explicitly chooses to, with a preview. | Protects reviewed history. | D-027 |
| BR-27 | A transaction matching no rule is "unclassified" automatically; no guessing at this stage; the user can override any automatic category; AI suggestions are Later. | Predictable classification; AI planned as a later driver. | D-028, D-024 |
| BR-28 | Every displayed field is filterable and sortable. | The owner explores data freely. | D-025 |
| BR-29 | All amounts and charity figures are exact; there is no rounding at any step. | Exact money, with monthly and yearly figures always agreeing. | D-044 |
| BR-30 | Re-parenting a sub category is always possible and applies to all its transactions, approved ones included; there are no split parents. | One parent per sub category in every view. | D-045 |
| BR-31 | For card transactions the transaction date is the purchase date, not the billing date. | Periods, charity months and reconciliation follow when the purchase happened. | D-047 |
| BR-32 | Legacy rows get IDs from the same algorithm as future imports; refunds and internal transfers stored as rows in the legacy sheet migrate as they are. | Later imports must recognize migrated history as duplicates. | D-048, D-049 |
| BR-33 | Each installment is its own transaction with its own identity (installment number n of N); its original date is the purchase date; its effective date is set automatically to the billing date at import; otherwise it behaves like any other transaction (charity period by the original date). | Installments must not be lost as duplicates, and cash flow should show when money leaves. | D-059 |
| BR-34 | A negative charity base is allowed: the required amount is negative, exact, with no floor; the carry-over absorbs it. | Matches the formula and keeps periods exact. | D-058 |
| BR-35 | A category is cancelled with a replacement (reports roll up to it), never rewritten; a never-used category can be deleted. | Traceability without rewriting history. | D-056 |
| BR-36 | The charity widget is shown on a custom date range too, showing the whole month or calendar year that contains the range, with a visible label of the period used. | The charity period is a month or a year (FR-CHR-08). | D-063 |
| BR-37 | Rule edits never change existing transactions; precedence is manual, then approved, then unchanged; an approved transaction is never unclassified. | Protects classified history. | D-074 |
| BR-38 | An undo of an import warns about rows also present in later files; any batch can be undone at any time. | Prevents silent loss of later data. | D-075 |
| BR-15 | A duplicate row on import is skipped and the existing record stays untouched (no re-classification, no reset, manual category/flag/notes preserved); only new rows are classified. | Protects manual work and the deliberate "bit"/"paybox" handling on overlapping re-imports. | D-015 |

## 6. Non-functional requirements

- **NFR-PRIV-01 Privacy.** In the application, financial data is visible only to the user it belongs to: to no other user, and not to the operator. Outside the application, the person who runs the service holds the hosting accounts, the database's owner role and the backup key, and can technically reach everyone's data; a user is told so before they join. No data is shared with third parties other than the infrastructure strictly required to run the product (to be named in the architecture decision).
  - AC: access requires authentication; unauthenticated requests return no data.
  - AC: a signed-in user can never read, change, count or infer another user's data through any route, also when the request carries the other user's ids (D-136).
  - AC: the database itself refuses another user's rows to the application, so a query that forgets to filter returns nothing (ADR 0023).
  - AC: the full-copy download holds only the data of the user who downloads it.
- **NFR-PRIV-02 Data policy for sessions.** Claude sessions only ever see invented data. The real 2026 history is loaded by the owner through an in-app upload, and only small anonymized sample exports are shared for building templates (D-072).
  - AC: no repository file, document or builder-session input contains real transactions, account or card numbers, personal names or real export files.
  - AC: the real history is loaded only by the owner, in the application.
- **NFR-SEC-01 No shared static secret.** Access control must not rely on a hardcoded shared token embedded in code or client (lesson from the old flow).
  - AC: security review confirms no secret in source or client bundle; credentials are rotatable.
- **NFR-SEC-02 Secrets unreachable by AI.** No credential for banks, cards, or the system is ever readable by Claude or any AI tool, in development or at runtime. In V1 no bank credentials are stored at all (upload only). For later automatic pulls the same constraint applies to unattended jobs.
  - AC: no credential appears in repository, logs, prompts, docs, or AI-readable config; an architecture review verifies this before any pull feature is built.
- **NFR-SEC-03 Uploaded files.** Uploaded exports are handled as untrusted input (validated type/size) and are deleted after parsing, even on failure; source files are never retained (FR-IMP-11, D-019).
  - AC: malformed or oversized files are rejected without side effects.
  - AC: no uploaded file persists after processing, including on parse failure.
  - AC: after processing, the only file-derived data kept is the import-history metadata of FR-IMP-10 (which includes the file name; file names may contain personal details and live only in that record).
  - AC: a user uploads at most 30 provider files in 10 minutes, and the server reads one file at a time with a short line; a refused upload names the reason and when to try again, and other users are not affected (ADR 0022).
- **NFR-PERF-01 Performance.** Dashboard for a year of data (order of several thousand transactions) renders in under 3 seconds in current Chrome on desktop; an import of one provider file of up to about 2,000 rows completes in under 30 seconds.
  - AC: measured on a representative dataset.
- **NFR-MONEY-01 Exact amounts, no rounding.** All amounts and charity figures are exact. There is no rounding at any step: no rounding at the agora, the month, the period or the year, for ma'aser, extra, totals, balances or any other figure (D-044). Period totals are exact: a period total is the exact result of the underlying transactions, never a sum of rounded parts.
  - AC: all money values are stored and calculated with exact decimal arithmetic; no binary floating point is used for any amount.
  - AC: amounts read from provider files are taken exactly as written (no rounding on import).
  - AC: the invented examples of FR-CHR-03 (base 100.03 gives ma'aser 10.003, extra 10.003, total required 20.006; two such months give 40.012) hold exactly.
  - AC: ma'aser portion + extra portion equals the total required exactly, and the running balance of FR-CHR-10 is identical in the monthly and the yearly view.
  - AC: the display convention is as many decimals as needed (minimum 2, maximum 6, no trailing zeros beyond 2); transaction amounts always show 2 decimals; a non-zero fraction is never hidden or dropped on screen (D-053).
  - AC: an amount in a provider file with more than two decimals is rejected as unparseable with the reason `amount_precision`, never rounded (FR-IMP-09).
- **NFR-BAK-01 Backup and recovery.** Data is backed up automatically at least daily to a free, independent, encrypted off-site copy (Cloudflare R2 by default; Backblaze B2 is acceptable); restore is documented and tested, and the user can retrieve a full copy of their data. The owner keeps the decryption key on paper and in a password manager, never on the host or in the repository (D-052).
  - AC: a restore test recovers the ledger, rules, categories and settings.
  - AC: the daily off-site copy is encrypted before it leaves the application, and its decryption key is held only by the owner.
  - AC: the application shows the age of the last full-copy download and a banner when the daily copy fails.
  - AC: V1 has no numeric recovery-point or recovery-time requirement (D-068); the daily encrypted copy, the tested restore and the restore-drill gate of NFR-HOST-01 are the requirement.
- **NFR-BAK-02 Delete and restore one user.** The operator can delete one user, or bring one user's data back from a copy, without touching anyone else's data. Both are operator commands, not buttons (D-142, ADR 0023).
  - AC: deleting a user removes every row of their data set, the audit trail included, for good; where another user's history names them, only an empty row without name, e-mail or Google id stays, and no row of another user changes.
  - AC: one user's data can be restored from their own copy or from a backup of the whole database, and no row of another user changes.
- **NFR-AUD-01 Change traceability.** Changes (classification, flags, notes, effective dates, approvals, undo) record who/when/previous value (the user who acted, kept beside the owner of the data) to allow undoing mistakes.
  - AC: the previous category of a transaction can be seen after a change.
  - AC: changes to classification, flags, notes, effective dates, approval state and import undo record who, when and previous value, and are retained as an audit trail (history is never silently overwritten); the one exception is deleting a whole user, which erases their trail too (NFR-BAK-02, D-142).
  - AC: where the user gave a reason (undo of an import, effective date change, override of an automatic category), it is stored with the audit entry.
  - AC: the audit covers changes to transactions (classification, flags, notes, effective dates, approvals), rules, categories, templates, settings (including the extra percentage), opening balances and accounts, import commits and undo, and sign-in and user-management events (D-077).
  - AC: audit entries survive an import undo; they hold identifiers and changed values only, never file content.
- **NFR-USE-01 Desktop-sized screens first.** Primary layouts target desktop-sized browser screens; a mobile app is not now (Later, section 3.2). On phone-sized screens only viewing is required for now (D-096).
  - AC: all V1 screens are usable at desktop-sized browser windows, from the minimum window of 1024x768 up (D-086, D-098).
  - AC: at a phone-sized (mobile) viewport, sign-in, the dashboard and the charity widget are usable: no broken layout and no horizontal page scroll (D-096).
  - Editing screens on a phone are Later (section 3.2). Making one usable on a phone is optional when it costs no extra effort; it is never a requirement and is not tested (D-096).
- **NFR-PLAT-01 Web application, nothing to install.** The product is a web application (a website) used in a browser. There is nothing to install and no installable app. Consequently it is a hosted service reachable from the household's browsers, with access control (NFR-PRIV-01, NFR-SEC-01), server-held data with backups (NFR-BAK-01), and uploads over the web (NFR-SEC-03). The supported browser is Chrome, in its current and previous major version, on desktop and, on mobile, Chrome on Android only (D-095, which supersedes D-040, refined by D-104). Chrome on iPhone is "expected to work, not tested" like every other browser. Other browsers are "expected to work, not tested": no support claim and no test. This list is also recorded in ADR 0010 and the architecture overview, to be aligned by the Architect.
  - AC: every V1 function works in a browser with no installation step on the user's device.
  - AC: the supported browser list above (Chrome, current and previous major version, on desktop and on Android) is the list the acceptance criteria refer to; the V1 acceptance run uses Chrome only (D-095).
- **NFR-HOST-01 Free-first hosting with two gates.** V1 runs on free hosting (a free web service and a free PostgreSQL database in Frankfurt) for real data, at about zero cost per month, with a paid fallback of about 7 to 12 USD per month if the gates fail or the limits hurt (D-050). Two hard gates apply before the first real file is imported.
  - AC: before the first real file, a restore drill has passed (a backup restored into a throwaway database).
  - AC: before the first real file, the providers' current free-tier terms, privacy policy and data-processing terms have been re-read and the date recorded.
  - AC: no real file is imported while either gate is not recorded as passed.
  - AC: V1 has no separate staging copy and no custom domain; the host-provided web address is used (D-060, D-061).
  - AC: a new version goes to production only when the owner presses the deploy button (automatic deploy is off), followed by a short acceptance checklist; with no staging copy this is the release safeguard (D-064).
  - AC: nobody except the owner is invited before the owner has gone through the list "before the first other person" (operations runbook section 5) and recorded the go-ahead with its date (D-141).
- **NFR-AUTH-01 Sign-in.** Access is by Sign in with Google, limited to an allow-list of invited Google accounts that only the operator manages (D-136); cflow stores no passwords. Every user has Google 2-Step Verification on in their own Google account, the operator included: the owner asks each person before inviting them (D-148). cflow cannot check it. A fallback of own passwords plus an authenticator-app code stays specified in the architecture and is not built unless needed (D-051).
  - AC: a Google account that is not on the allow-list gets a "not authorized" page and no data.
  - AC: adding or removing an allow-listed account is an audited action.
  - AC: unauthenticated requests return no data (NFR-PRIV-01).
  - AC: a user stays signed in for 8 hours without use and at most 30 days in a row (D-069).
  - AC: for sensitive actions (undo of an import, user management, backup download, change of the extra percentage, large category changes: cancelling or re-parenting a category when more than 50 transactions are affected, D-088) the user is asked to confirm with Google again when the last sign-in is older than 15 minutes.
  - AC: the application is reachable over HTTPS only, with HSTS; repeated failed sign-in attempts are slowed down within the limits of ADR 0022.
- **NFR-EXT-01 Permission-ready design.** Today every user may do everything, but different permissions per user type (for example edit vs view-only) are expected later. V1 must not hard-code the assumption that every user may do every action.
  - AC: every user action (for example import, undo import, classify, approve, change rules, change settings, set effective date) is a distinctly identifiable action that a permission check can be attached to without changing the feature itself.
  - AC: audit entries record which user performed each action (NFR-AUD-01).
  - AC: every user holds all actions on their own data set; only managing other users belongs to the operator (D-136).
- **NFR-AI-01 AI-ready data.** AI analysis is a later central feature (section 3.2). V1 data and structure must make it feasible: clean, consistent data, retained history and an audit trail.
  - AC: categories, flags, dates (original and effective), amounts and types are stored in consistent, typed fields (no free-text encodings).
  - AC: history is retained and manual/automatic classification provenance and approval state are recorded per transaction.
  - AC: no AI function exists in V1; nothing in V1 sends financial data to an AI provider.
- **NFR-I18N-01** per FR-SET-01/02.

## 7. Data and sources overview

Entities (structure only):
- Transaction: ID, occurrence number, date, amount, type, description, provider, account/card, parent category, sub category, flag, classification source (rule/manual/migrated), notes, refund indicator, import-batch reference; the provider reference, when present, is stored for checking only and is not part of the ID.
- Category: sub category, parent category, kind (income/expense), reserved marker.
- Rule: list (income/expense), position, keyword, target sub category, flag.
- Provider template: provider, bank-or-card, column mapping, credit column, date format, rows to skip.
- Opening balance (optional): provider account (bank account or card), amount, default zero; plus an optional opening charity balance.
- Setting: key, value (extra percentage, language, direction, ...).
- Import batch (metadata only): batch reference, provider, time, counts of added / skipped duplicates / unparseable. Also the file name, the start and end dates found in the file, the provider's export date and time (if known), and the first and last transaction of the file in full as parsed. No file copy and no other file content is stored.

Sources:
- Banks: Discount, Poalei Agudat Israel (debit/credit may be split into two columns).
- Cards: Cal, Isracard, Max (the transaction date is the purchase date, not the billing date).
- Legacy sheets (data, rules, mapping, settings) for the 2026 migration.
- Sample exports: the owner supplied real sample files for Isracard and Max (they stay outside the repository; only their structure is recorded, with invented examples, in `reference/import-formats.md`); Amex is not a provider (D-071); the other providers as needed. Provider facts: Isracard has the purchase date per row but no billing date per row, the last four card digits only in the preamble (which also holds the holder's name, never to be read or stored) and a voucher number per row; Max has both dates and the last four digits per row, its own category column and no reference. Real exports must never be committed to docs or repositories.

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
10. **M10 User isolation.** One separate data set for each user, enforced by the database (NFR-PRIV-01, D-136). Runs after M8 and before M5 (D-137).

M8 may run earlier if the owner wants to validate with real history sooner. The owner accepted that V1 scope grew (D-036); this slicing is the mitigation (R-009).

## 9. Open questions and risks

Open questions live with their owning role, one question in exactly one file: [product](open-questions.md), [architecture](../architecture/open-questions.md), [QA](../qa/open-questions.md), [UX](../ux/open-questions.md). Risks (R-NNN) are in [../risks.md](../risks.md). Answered questions are deleted once handled; the decision is recorded in [../decisions/log.md](../decisions/log.md). Summary of the items that were open when this section was written:
- Q-001, Q-002, Q-003, Q-008: resolved (D-002, D-016, D-017).
- Q-005: resolved (D-021).
- Q-010: resolved (D-022).
- Q-011: resolved (D-023; superseded by D-043).
- Q-013: resolved (D-022 confirmed).
- Q-014: withdrawn (no per-rule review during migration; FR-MIG-06 withdrawn).
- Q-004: resolved (D-020, superseded by D-049; FR-IMP-12).
- Q-015: resolved (D-030).
- Q-016: resolved (D-031).
- Q-017: resolved (D-041).
- Q-022: resolved (D-037).
- Q-023: resolved (D-040; superseded by D-095).
- Q-024: resolved (D-042).
- Q-018: resolved (D-032; the re-parent part superseded by D-045).
- Q-019: resolved (D-033).
- Q-020: resolved (D-034).
- Q-021: resolved (D-035).
- Q-025, Q-026, Q-028, Q-029, Q-034, Q-039, Q-040, Q-064..Q-070: resolved in the 2026-12-16 owner decisions on the architecture round 2 (D-050..D-061).
- Q-072 (recovery targets) and Q-073 (sign-in parameters) were decided (D-068, D-069); Q-042 and Q-047 are postponed or not V1 (D-066, D-067).
- Q-012: exact ID algorithm details; checked against the Isracard and Max samples (D-065), remaining unknowns are verified on the first real import preview; open in the architecture file.
- Q-030, Q-036, Q-037, Q-038, Q-044, Q-045, Q-046, Q-048, Q-050, Q-051 (label and protection), Q-052, Q-055, Q-056, Q-057, Q-058, Q-062: resolved by the owner's approval of the recommended defaults (D-072..D-080).
- No product question is open. Q-033 (compatibility check rows) was closed by the owner (D-085); Q-041 was answered (D-084); Q-074 and Q-079 were answered (D-081, D-082, D-083).
- Q-042, Q-047, Q-072, Q-073: decided by D-066, D-067, D-068, D-069 (postponed or not in V1, and the sign-in parameters).
- Amex was removed as a provider by the owner (D-071); Q-078 was withdrawn.
- Q-006: resolved (D-019).
- Q-007: resolved (D-065): Isracard and Max samples received; Amex was removed as a provider (D-071).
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
- 2026-12-16 round: Q-038 (search order for credits), Q-039 (display convention for exact amounts, resolved by D-053), Q-040 (installments, resolved by D-059), Q-041 (how the legacy sheet represents refunds) and Q-042..Q-063 (QA and UX review items, each with a proposed default) were listed in the then-central questions file (now in the per-role open-questions files).

## Changelog
- 2026-12-17: Owner decision D-104 (refines D-095): "Chrome on mobile" means Chrome on Android only; iPhone is expected to work, not tested; NFR-PLAT-01 and its acceptance criterion reworded; Q-089 (product) answered and removed.
- 2026-12-17: Browser and phone alignment (branch `product/browser-nfr-alignment`): NFR-PLAT-01 now names Chrome (current and previous major version, desktop and mobile) as the supported browser, other browsers are "expected to work, not tested", and the V1 acceptance run uses Chrome only (D-095, supersedes D-040); NFR-USE-01 gains phone-sized viewing of sign-in, dashboard and charity widget, editing on phone optional and untested (D-096), and the 1024x768 minimum desktop window (D-086, D-098); section 2 and NFR-PERF-01 reworded to match. D-094, D-097 and D-099 are test-process decisions and need no PRD change. SUPERSEDED: the Chrome/Edge/Firefox/Safari list in NFR-PLAT-01 and the D-040 reference.

- 2026-12-17: Closed four QA gaps (QA PR #38): clearing the manual mark of an approved row that would become unclassified is refused (FR-RUL-11, FR-APR-06); zero-amount rows (stored), maximum amount and opening-balance limits written into FR-IMP-08; bulk effective-date set with rows outside the 12-month window (FR-DATE-01); the large-category-change threshold stated in NFR-AUTH-01 (D-088). Proposed defaults, no owner question needed. Owner overruled two defaults the same day (D-088): threshold 50 instead of 500, and zero-amount rows are stored, not dropped; FR-IMP-08 AC #7 rewritten accordingly.
- 2026-12-17: Structure fix (QA finding): FR-IMP-15 (File handling) had been inserted in the middle of FR-IMP-14, so the credit decision table and the row ACs sat under FR-IMP-15. FR-IMP-15 now follows the whole FR-IMP-14 block. No wording, ID or AC order changed (FR-IMP-14 rows 1..7 and the provisional-treatment AC; FR-IMP-15#1-4 as before). Other requirement blocks checked: none interleaved.
- 2026-12-17: Owner approves the recommended default for Q-033: the compatibility check is run by the owner in the application and no real rows are sent to any session; FR-MIG-07 unchanged; D-085.
- 2026-12-17: Owner answers Q-041: the sheet's monthly totals include the unclassified rows (yes) and, for now, the internal-transfer rows (provisional, the owner is undecided); refund and transfer mapping taken from the owner's examples: FR-MIG-01, FR-MIG-02; D-084.
- 2026-12-16: Owner answers Q-074 (a whole-word switch on every rule, off by default; the legacy payment-app rules are replaced by the seeded whole-word rule and listed in the clean-up report) and Q-079 (legacy rows of the dropped provider are migrated as history): FR-RUL-02, FR-RUL-03, FR-MIG-01, FR-MIG-03; D-081, D-082, D-083.
- 2026-12-16: Owner approved the recommended defaults of 16 product questions (by exception: not Q-033, Q-041, Q-074): D-072..D-080; new FR-IMP-15 (file handling), FR-MGT-07 (accounts), FR-HIS-01/02 (history and restore), NFR-PRIV-02 (data policy), BR-37, BR-38; ACs added to FR-IMP-08, FR-IMP-10, FR-IMP-12, FR-IMP-13, FR-RUL-03/04/05/09/11, FR-APR-01/06, FR-CAT-03, FR-DATE-01/04, FR-CHR-10, FR-MIG-01, NFR-AUD-01; the credit search order is decided (D-074). Q-041 received the owner's examples (structure only, no real data); Q-079 added.
- 2026-12-16: Sync with main after the per-role questions model and the merged decisions: section 9 pointers fixed (Q-072, Q-073, Q-074, Q-043, Q-051 now in their owners' files; the central file no longer exists); NFR-HOST-01 carries D-064 (production deploys only on the owner's deploy button). No requirement content otherwise changed; PRD, glossary and decision log checked against the open-question files and the archived answers.
- 2026-12-16: Owner decision: the Amex provider is dropped, not in V1 and not in the foreseeable future; removed from the providers list (section 3.1), the card sources (section 7) and the glossary; D-071; Q-078 withdrawn. QA, UX and architecture documents that mention Amex are to be aligned by their owners.
- 2026-12-16: Owner decisions D-065..D-069 and the Isracard/Max samples: dates are provider-specific text patterns, BR-11 corrected (D-070, supersedes D-010); FR-IMP-03 gains header row, footer stop rule, account identifier location, and the rule that a holder name in a preamble is never read or stored; provider facts in section 7 (details in `reference/import-formats.md`); NFR-AUTH-01 takes the D-069 values; NFR-BAK-01 has no RPO/RTO (D-068); FR-IMP-12 and section 9 updated for D-065; Amex consistency checked and one question added (Q-078). SUPERSEDED: "DD/MM/YYYY for all others" (BR-11, FR-IMP-03).
- 2026-12-15: Owner gave final approval of the PRD (V1 scope as drafted, including the accepted risk R-009). The PRD, the decision log (every entry formerly `proposed` is now `accepted`, the owner having approved the PRD as a whole including its decisions), the glossary and the risks/questions list are now Status accepted. Q-007 and Q-012 and risks R-001 to R-008 stay open; R-009 stays accepted. No requirement content changed.
- 2026-12-15: Initial draft (planner session).
- 2026-12-15: Owner answers: extra = 10% additional to ma'aser (total 20%); FR-CHR-02/03 figures fixed. SUPERSEDED: FR-CHR-04 "ma'aser and extra shown separately" wording (now one total donated, one remaining) and FR-CHR-06 allocation (withdrawn, ID retained). Added FR-CHR-10 (cumulative carry-over), FR-CHR-08 calendar year, BR-16/17/18, FR-CAT-04 internal-transfer rationale, D-016/D-017.
- 2026-12-16: Owner decisions (QA's OQ-6 and OQ-8, branch `prd/owner-feedback-3`): the payment-app rule matches the whole words "bit" and "paybox", not substrings (FR-RUL-01, FR-RUL-02, FR-RUL-04, BR-05, BR-06; D-062, supersedes D-006); the charity widget is also shown on a custom date range, showing the containing month or year with a label (FR-DASH-07, BR-36; D-063). Open requirements gaps added as questions: backup recovery targets (Q-072) and sign-in session, transport and throttling (Q-073), with recommendations; Q-074 added; Q-051 and Q-043 narrowed. SUPERSEDED: the substring wording of the payment-app rule.
- 2026-12-16: Owner decisions on the architecture round 2 (branch `prd/owner-feedback-2`): no staging copy and no custom domain in V1 (D-060, D-061, NFR-HOST-01 note); free-first hosting with two hard gates, NFR-HOST-01 (D-050); Sign in with Google, NFR-AUTH-01 (D-051); free encrypted daily backup, key custody, NFR-BAK-01 (D-052); display option A and amount_precision, NFR-MONEY-01, FR-SET-03, FR-IMP-09 (D-053); extra percentage at most two decimals, FR-CHR-03 (D-054); card effective date from billing date for all rows off in V1, section 3.2 (D-055); category cancel with replacement, final FR-CAT-05, FR-CAT-02, FR-APR-03 (D-056, refines D-046); adoption step and in-app compatibility check, FR-MIG-07 (D-057); negative charity month allowed, FR-CHR-02 (D-058); installments, FR-IMP-03, FR-IMP-05, FR-IMP-08, FR-IMP-12, FR-DATE-01/07, new FR-DATE-08 (D-059; D-047 installment point resolved; the charity period follows the original date, FR-DATE-06 unchanged); BR-33..BR-35. SUPERSEDED: the "under redesign" placeholder of FR-CAT-05, the open installment AC of FR-IMP-03, the open display convention of NFR-MONEY-01.
- 2026-12-16: Owner decisions round 1 (branch `prd/owner-feedback-1`): credit vs refund decided by the kind of the category the credit lands in, decision table, FR-IMP-14 rewritten, FR-RUL-01, BR-19, BR-24 (D-043, supersedes D-023, QA QR-03); no rounding anywhere, NFR-MONEY-01 added, FR-CHR-02/03 and FR-SET-03 amended (D-044; display convention open, Q-039); re-parenting always applies to all transactions, FR-CAT-02 amended, split parents removed, FR-APR-03 amended (D-045, supersedes D-032, QA QR-01); FR-CAT-05 marked under redesign, no final text (D-046); card date is the purchase date, FR-IMP-03/04 (D-047), installments open (Q-040); legacy refunds and internal transfers migrate as rows, reconciliation lists them, same ID algorithm, owner-run compatibility check, FR-MIG-01/02/04 amended and FR-MIG-07 added (D-048, QR-05, QR-08); provider reference optional and not part of the ID, FR-IMP-12 (D-049, supersedes D-020 and D-009); stale wording fixed (BR-09, section 7, FR-MIG-04, glossary); editorial findings from the QA and UX reviews applied (FR-IMP-05, FR-IMP-08, FR-RUL-11, FR-APR-02, FR-XC-01/02, FR-SET-06, NFR-PLAT-01); remaining findings listed as open questions Q-042..Q-063 with proposed defaults. SUPERSEDED wording: the D-032 re-parent semantics, the D-023 credit wording, and the reference in the ID in D-020.
- 2026-12-15: Owner fourth round: Q-017 closed, the charity period uses the original date (FR-DATE-06 and FR-CHR-08 now state a decided rule; D-041); Q-024 closed, the reason fields are optional (FR-IMP-13, FR-DATE-01, FR-RUL-11 wording; D-042); the owner reconfirmed the default date basis is the original date, with the cash-flow view on the effective date (FR-DATE-04 unchanged); D-026 and D-027 marked accepted because D-031..D-035 and D-041 cover their remaining open details.
- 2026-12-15: Owner third review round: reasons for undo (stored with the undone batch, which stays in the history), for effective-date changes and for overriding an automatic category (optional; none needed when the previous category is "unclassified") (FR-IMP-13, FR-IMP-10, FR-DATE-01/02/07, FR-RUL-06, FR-RUL-11, NFR-AUD-01; D-037..D-039; Q-022 resolved; Q-024 new); supported browsers decided (NFR-PLAT-01, D-040, Q-023 resolved); Q-017 still open (default: original date); Q-012 note on sample exports. APPROVAL STATUS: the owner stated that anything he has not addressed in review so far is considered accepted. This records approval without explicit objection for the drafted content; the document stays Status draft, and the formal `accepted` marking waits for the owner's final approval of the PRD.
- 2026-12-15: Owner second review round: product is a web app in the browser, desktop-sized screens first, nothing to install (section 2, 3.2, NFR-USE-01 reworded, NFR-PLAT-01 new, NFR-PERF-01, D-029, Q-023); import history also stores file name and first/last transaction in full, still no file retention (FR-IMP-10, FR-IMP-11, NFR-SEC-03, section 7, D-019 updated; SUPERSEDED: earlier "no file name stored" wording; Q-022); accepted owner answers Q-015, Q-016, Q-018, Q-019, Q-020, Q-021 (D-030..D-035; Q-017 still open); V1 scope growth accepted (D-036, R-009); milestones re-sliced to M1..M9 (section 8).
- 2026-12-15: Owner review notes (sections 1-4.5), 11 items: permissions moved from non-goals to Later with permission-ready design constraint (NFR-EXT-01, section 2, 3.2/3.3, D-013); AI as central driver, vision statement, AI-ready data (NFR-AI-01, section 1, 3.2, D-024, R-008); period comparison, user-configurable/smart charts and mascot added to Later; basic V1 charts proposed (FR-DASH-09, Q-015); every displayed field filterable and sortable (FR-XC-01/02, FR-DASH-03/04, D-025); effective cash-flow date with date-basis selector (FR-DATE-01..07, FR-DASH-08, FR-DASH-10, FR-IMP-06/08/10 ACs, FR-MIG-02 AC, BR-25, D-026, Q-016, Q-017); import history also stores file start/end dates and export time (FR-IMP-10, D-019); no guessing for unclassified and manual override of any automatic category (FR-IMP-07, FR-RUL-02, FR-RUL-11, BR-27, D-028); approval of transactions protects past data (FR-APR-01..09, FR-IMP-13 AC, FR-RUL-09, FR-MGT-06, FR-MIG-01 AC, FR-CHR-03 AC, BR-26, D-027, Q-018..Q-021, R-009). M1/M3 outline updated.
- 2026-12-15: Owner answers Q-013 (confirmed: opening balances cover per-account and charity, default zero, changeable any time; FR-SET-06, FR-CHR-10) and Q-014: SUPERSEDED/WITHDRAWN FR-MIG-06 (ID retained) and the per-rule review; migration transfers data as it is (FR-MIG-01, FR-MIG-03 ACs; FR-MIG-02 unchanged, no refund adjustment); BR-24 and D-023 migration wording corrected.
- 2026-12-15: Owner answers Q-005, Q-010, Q-011: undo per whole batch with row-level warning (FR-IMP-13, FR-IMP-10 reworded, BR-22, D-021); optional opening balances per account and optional opening charity balance (FR-SET-06, FR-CHR-10 AC reworded, BR-23, D-022); bank credit classification and refund rules in migration (FR-IMP-14, FR-MIG-06, BR-24, D-023). SUPERSEDED: Q-005 proposed default (undo only unmodified rows), Q-010 proposed default wording, Q-011 proposed default. Q-013 and Q-014 added.
- 2026-12-15: Owner decision Q-004: deterministic unique transaction IDs with occurrence numbers (FR-IMP-12 added, FR-IMP-06 reworded: the "provider + date + reference, fingerprint fallback" wording is SUPERSEDED), BR-21, D-020, R-007, Q-012 (open design item). Q-004 closed.
- 2026-12-15: Owner answers Q-009 and Q-006: refunds are net expense (FR-IMP-08 extended, FR-DASH-01 / FR-CHR-02 / FR-CHR-05 ACs, BR-19, D-018); uploaded files not retained (FR-IMP-05 note, FR-IMP-10 reworded to metadata only, FR-IMP-11 added, NFR-SEC-03 reworded, BR-20, D-019). Q-004 and Q-005 stay open with proposed defaults; Q-011 added.
- 2026-12-15: Owner clarification on duplicates: FR-IMP-06 and FR-IMP-07 extended; FR-RUL-05 extended; BR-15 and D-015 added.
- 2026-12-16: Section 9 pointer updated for the decentralized questions model (per-role open-questions files, risks.md, decisions log; no central list or archive).
- 2026-12-22: Many users with one separate data set each (D-136): sections 1, 2 and 3.2, NFR-PRIV-01 (three new ACs), NFR-AUTH-01, NFR-AUD-01, NFR-EXT-01. The charity tracking becomes a choice for new users (FR-SET-07, D-139).
- 2026-12-24: Google 2-Step Verification for every user again, not only for the operator (NFR-AUTH-01, D-148).
- 2026-12-24: Owner decisions after the review of M10 (D-140 to D-147): no extra percentage for a new user and a balance from the beginning (FR-CHR-03, FR-CHR-10, FR-SET-07); the owner's check before the first other person (NFR-HOST-01); delete and restore of one user (NFR-BAK-02, new) and the exception in NFR-AUD-01; four digits in a nickname (FR-MGT-07); a market product is Later (section 3.2). Also: what the operator can technically reach (NFR-PRIV-01); charity widget and chart only for those who track charity (FR-DASH-07, FR-DASH-09); M10 in section 8. 30 provider files in ten minutes (NFR-SEC-03).
