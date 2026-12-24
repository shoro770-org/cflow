# Proposed decision-log entries

Status: accepted
Date: 2026-12-16
Owner: product owner (household finance)

### D-001: Meaning of the ma'aser flag
Status: accepted   Date: 2026-12-15
Area: charity
Decision: Every transaction has a ma'aser flag. On income it marks chargeable income; on an expense it marks an income-related expense that reduces the base. All flagged expenses are deducted, education included.
Critical question: Does education count as a deductible expense?
Owner's answer: Yes, education/courses count as investment in earning and are deducted like other flagged expenses.
Rationale / consequences: Base is net of income-related costs. FR-CHR-01, FR-CHR-02.

### D-002: Charity formula and percentages
Status: accepted   Date: 2026-12-15
Area: charity
Decision: Base = flagged income minus flagged expenses. Ma'aser = fixed 10% of the base. Extra (chomesh) = configurable fixed percentage. Per-period change of the percentage is deferred to later.
Critical question: Does "20% total" mean extra = 20% on top of ma'aser, or extra = 10%?
Owner's answer: Ma'aser 10% plus extra (chomesh) 10% = 20% of the base in total; the extra setting is currently 10. Changing it per period is not needed now.
Rationale / consequences: Simple setting, no history of percentages in V1. FR-CHR-02, FR-CHR-03. (Wording corrected 2026-12-15 after owner answer to Q-001.)

### D-003: Donated amount is computed from transactions
Status: accepted   Date: 2026-12-15
Area: charity
Decision: "Donated" is the sum of transactions in the charity category. That category carries no flag. No manual donation entry exists.
Owner's answer: Donations are bank/card transactions, so they come from the ledger.
Rationale / consequences: Single source of truth; classification quality drives charity accuracy. FR-CHR-05.

### D-004: Deliberately unflagged items and non-uniform flags
Status: accepted   Date: 2026-12-15
Area: charity
Decision: Rental income and expenses of the rental apartments, parking, tolls and public transport are deliberately not flagged. Flags are set per rule and are not uniform within a category (for example work clothing flagged, children's clothing not). Migration preserves this as-is.
Owner's answer: Confirmed as intentional.
Rationale / consequences: The system must not "fix" or propagate flags by category. FR-CHR-07, FR-MIG-03.

### D-005: Rule matching semantics
Status: accepted   Date: 2026-12-15
Area: classification
Decision: Rules map a keyword to a category and a flag. Matching is case-insensitive substring; the first matching rule wins, so order matters. Income and expense rule lists are separate. Default category is "unclassified".
Owner's answer: Keep the existing behavior.
Rationale / consequences: Predictable, matches migrated rules. FR-RUL-01, FR-RUL-02.

### D-006: Payment-app transfers are classified manually
Status: superseded   Date: 2026-12-15
Superseded by: D-062
Area: classification
Decision: Descriptions containing "bit" or "paybox" are classified "unclassified" by an early order-controlling rule; the owner classifies them manually. The product surfaces unclassified items as a work queue.
Critical question: Should the system try to guess a category for payment-app transfers?
Owner's answer: No, they cannot be classified automatically; manual by design.
Rationale / consequences: FR-RUL-04, FR-RUL-06, FR-DASH-06.

### D-007: Manual classification sticks; retroactive correction is supported
Status: accepted   Date: 2026-12-15
Area: classification
Decision: A manual classification is never overwritten by imports or rule runs. Users can correct already auto-classified transactions per transaction and by re-applying changed rules to chosen transactions without overwriting manual choices.
Owner's answer: Required; (re-apply to a selection is wanted, ideally).
Rationale / consequences: FR-RUL-05, FR-RUL-08, FR-RUL-09.

### D-008: Internal transfers excluded from totals
Status: accepted   Date: 2026-12-15
Area: dashboard
Decision: Bank debits that pay card bills and transfers between the household's own accounts get the category "internal transfer" and are excluded from totals.
Owner's answer: Needed to avoid double counting against itemized card transactions.
Rationale / consequences: FR-CAT-04.

### D-009: Transaction identity and dedupe
Status: superseded   Date: 2026-12-15
Superseded by: D-049 (via D-020)
Area: import
Decision: Each transaction has a unique ID (provider + date + reference) and a fingerprint (date + amount + description). Imports dedupe, including re-import of overlapping files.
Owner's answer: As above.
Rationale / consequences: FR-IMP-06, FR-MIG-04.

### D-010: Intake by upload with per-provider templates
Status: superseded   Date: 2026-12-15
Superseded by: D-070
Area: import
Decision: Intake is by file upload (.xlsx or .csv). Each provider has a template mapping its columns to one unified format. Providers: Discount, Poalei Agudat Israel (banks); Cal, Isracard, Max, Amex (cards), all in V1. Discount dates are MM/DD/YYYY; others DD/MM/YYYY. Provider detection is designed explicitly (user picks the provider, optional auto-detect), not by header words.
Critical question: How should the provider be identified, given blank header identity terms for Max and Isracard?
Owner's answer: Left to design; selection by the user with optional auto-detect is acceptable.
Rationale / consequences: FR-IMP-02, FR-IMP-03. Isracard/Amex/Max samples pending (Q-007).

### D-011: V1 migrates 2026 only
Status: accepted   Date: 2026-12-15
Area: other
Decision: V1 migrates one year (2026) of already-classified history. Acceptance: per-category per-month totals match the existing sheet.
Owner's answer: One year is enough for V1.
Rationale / consequences: FR-MIG-01, FR-MIG-02.

### D-012: Rules and categories are editable data; migration cleans duplicates
Status: accepted   Date: 2026-12-15
Area: classification
Decision: Existing rules (about 300 expense, a few income) and the sub-to-parent mapping migrate as editable data. Duplicates and one empty-keyword rule are cleaned during migration.
Owner's answer: Migrate as editable; clean up.
Rationale / consequences: FR-MIG-03, FR-MGT-01, FR-MGT-02.

### D-013: Single shared view for the household
Status: superseded   Date: 2026-12-15
Superseded by: D-136 (the shared view; the language and direction settings stand)
Area: settings
Decision: Owner and spouse share the same view in V1 with no per-user permissions; different permissions per user type (for example edit vs view-only) are expected later, so V1 actions are individually identifiable and can later be gated by permission. UI language and direction are settings: Hebrew RTL in V1, English LTR possible later. Desktop first.
Owner's answer: As stated.
Rationale / consequences: FR-SET-01, FR-SET-02, NFR-EXT-01; per-user permissions moved from non-goals to Later (updated 2026-12-15 after owner review).

### D-014: Security constraints for secrets
Status: accepted   Date: 2026-12-15
Area: other
Decision: The new system must not use a hardcoded shared token (lesson from the old flow). In any later automatic pull, credentials are stored securely and are never accessible to Claude or any AI while the job runs unattended.
Owner's answer: Hard constraint.
Rationale / consequences: NFR-SEC-01, NFR-SEC-02; later-scope items in PRD 3.2.

### D-015: Duplicates are skipped and existing records stay untouched
Status: accepted   Date: 2026-12-15
Area: import
Decision: When an imported row is detected as a duplicate (by ID or fingerprint), the existing record is left completely untouched: classification is not re-run, it is not reset to "unclassified", and no manual classification, flag or notes are overwritten. The duplicate is skipped and reported as skipped in the import report. Only genuinely new rows are classified on import.
Owner's answer: Confirmed as stated (owner clarification relayed by the coordinator); matters especially for the early "bit"/"paybox" rule.
Rationale / consequences: Extends D-007 and D-009. FR-IMP-06, FR-IMP-07, FR-RUL-05, BR-15.

### D-016: No allocation of donations between ma'aser and extra
Status: accepted   Date: 2026-12-15
Area: charity
Decision: Donations are not split between ma'aser and extra. Remaining to donate = total required (ma'aser + extra, currently 20% of the base) minus total donated. The required amount may be displayed broken down; donated and remaining are single totals. This supersedes the earlier "shown separately" wording of FR-CHR-04 and the allocation requirement FR-CHR-06 (withdrawn).
Critical question: How are donations divided between ma'aser and extra?
Owner's answer: They are not. At month end the owner looks at the total set aside versus the total required.
Rationale / consequences: Simpler model, no allocation logic. FR-CHR-04, FR-CHR-06, BR-16.

### D-017: Charity period is the calendar year; balance carries over cumulatively
Status: accepted   Date: 2026-12-15
Area: charity
Decision: The charity period is the calendar (Gregorian) year, with a monthly view also available. An over- or under-donation always carries over to the next period; the running balance is cumulative across months, years and several years, while views are per period.
Critical question: Does the balance carry over between periods, and which year definition applies?
Owner's answer: Always carries over, also from year to year; calendar year; monthly view also used.
Rationale / consequences: FR-CHR-08, FR-CHR-10, BR-17. Opening balance before the first tracked period is open (Q-010).

### D-018: Refunds and credits on the expense side are negative expense
Status: accepted   Date: 2026-12-15
Area: classification
Decision: Refunds and credits on the expense side are not income. They are negative expense that reduces the expense total of the category they belong to (net expense). A credit row is classified by the same rules as expenses, is stored as type expense with a refund indicator, and carries a negative effect. A refund of a flagged expense reduces the flagged expenses deducted from the base; a refund in the charity category reduces donated.
Owner's answer: Refunds are not income; they reduce the category's expenses.
Rationale / consequences: FR-IMP-08, FR-DASH-01, FR-CHR-02, FR-CHR-05, BR-19. How a bank credit is told apart from income is open (Q-011).

### D-019: Uploaded files are not retained
Status: accepted   Date: 2026-12-15
Area: import
Decision: Each uploaded file is parsed and only the resulting transactions are stored; the original file is discarded after processing (not kept on disk or in storage), even on failure. Each transaction carries an import-batch reference, and import history records metadata only: time, provider, file name, counts of added, skipped and unparseable, the start and end dates found in the file, the export date and time if known, and the first and last transaction of the file in full as parsed. The file itself and any other file content are never stored.
Owner's answer: Files do not need to be retained.
Rationale / consequences: Less sensitive data at rest. FR-IMP-10, FR-IMP-11, NFR-SEC-03, BR-20. Undo of an import (Q-005) must work from the batch reference, not from the file. Privacy remark: file names may contain personal details; they live only in the import-history record (updated 2026-12-15 after owner review).

### D-020: Deterministic unique transaction IDs with occurrence numbers
Status: superseded   Date: 2026-12-15
Superseded by: D-049
Area: import
Decision: Every transaction gets a unique ID from a fixed, documented, deterministic algorithm over its own attributes (provider, account/card, date, amount, normalized description, and the provider's reference number when a reliable one exists), never random and never dependent on import order or file name. Identical rows are distinguished by an occurrence number among identical rows. Re-importing a transaction always yields the same ID (duplicate); two genuinely different transactions never share an ID. The exact algorithm and the reliable provider fields are an open design item for the architecture/data-model phase (depends on Q-007), not decided here. Supersedes the ID/fingerprint wording of D-009.
Critical question: How are genuinely identical transactions (same date, amount, merchant) kept distinct yet still deduplicated on re-import?
Owner's answer: Identical transactions are real; every transaction needs a unique ID from a fixed deterministic algorithm; the algorithm details are left to design.
Rationale / consequences: FR-IMP-06, FR-IMP-12, BR-21, R-007, Q-012.

### D-021: Undo of an import removes the whole batch after an explicit warning
Status: accepted   Date: 2026-12-15
Area: import
Decision: An import can be undone per import batch, and undo removes the whole batch. Before it executes, a warning lists how many rows are affected and which rows of the batch the user had manually modified (category, flag or notes), and explicit confirmation is required. The batch is marked "undone" in the history. The undo screen offers a text field for the reason for the cancellation, and the undone batch stays in the import history, marked "undone", with the reason (D-037).
Critical question: When undoing an import, should manually modified rows be kept?
Owner's answer: No. If the wrong file was imported, everything in it is wrong, so the whole batch is removed; the user must be shown which rows were manually modified and confirm.
Rationale / consequences: Replaces the earlier proposed default (undo only unmodified rows). FR-IMP-13, FR-IMP-10, BR-22, D-037.

### D-022: Opening balances default to zero and are optional
Status: accepted   Date: 2026-12-15
Area: settings
Decision: Opening balances default to zero. An optional manual opening balance can be set per provider account (each bank account and each card), and an optional manual opening charity balance for the charity carry-over (FR-CHR-10). They are not relevant for V1 and matter later for the cash-flow forecast.
Critical question: Is there an opening balance, and for what?
Owner's answer: Opening balances (e.g. how much was in each bank account at the start) are not very relevant for V1; default zero, optional setting. Confirmed (Q-013): the optional opening balances cover both per-account balances and the opening charity balance; always default zero, changeable at any time.
Rationale / consequences: FR-SET-06, FR-CHR-10, BR-23.

### D-023: Classification of bank credits and refund rules
Status: superseded   Date: 2026-12-15
Superseded by: D-043
Area: classification
Decision: A bank credit whose description says "זיכוי" is a refund (negative expense, net expense), never income; a plain "זכות" with no "זיכוי" wording is income. Rules decide the category as usual, with the "זיכוי" wording as the default refund signal; a rule or manual classification into an expense-side category also makes a credit a refund. Card credits remain refunds. This applies to new imports going forward; migrated history and rules are transferred as they are and not reclassified (rules stay editable afterwards).
Critical question: How is a bank credit told apart as refund versus income?
Owner's answer: "זיכוי" in the description means refund (e.g. a fee refund); plain "זכות" means income.
Rationale / consequences: Builds on D-018. FR-IMP-14, BR-24. Earlier refund-rule migration wording withdrawn (FR-MIG-06 withdrawn, Q-014 withdrawn).

### D-024: AI is a central later driver; V1 prepares the data
Status: accepted   Date: 2026-12-15
Area: other
Decision: Later, AI analysis, smart conclusions and suggestions (including suggesting a category for unclassified transactions) are a central feature and a main driver of the project. V1 does not include AI but its data and structure must make AI analysis feasible (clean, consistent data, history, audit trail). No AI ever has access to credentials. Sending financial data to an AI provider is a privacy matter decided (what is sent, anonymization, hosting) before that feature is built.
Owner's answer: AI is a central feature and a main driver, not a side feature.
Rationale / consequences: Section 1 vision, section 3.2, NFR-AI-01, NFR-SEC-02, R-008.

### D-025: Every displayed field is filterable and sortable
Status: accepted   Date: 2026-12-15
Area: dashboard
Decision: In every table, list and view, every displayed field is filterable and sortable.
Owner's answer: General V1 requirement for all views.
Rationale / consequences: FR-XC-01, FR-XC-02, FR-DASH-03, FR-DASH-04, BR-28.

### D-026: Effective (cash-flow) date override without losing the original date
Status: accepted   Date: 2026-12-15
Area: dashboard
Decision: A transaction keeps its original date and may have an optional effective date used only in views on the effective-date basis (for example salary dated the 31st counted on the 1st of the next month in cash flow). Both dates are shown and distinguished. The transaction ID and dedupe always use the original date. Filters, sorting and grouping offer a date-basis selector (original or effective); default original, except the cash-flow view where it is effective. The legacy reconciliation always uses the original date. Charity assignment uses the original date (D-041).
Critical question: Which date does the cash flow use when the user overrides it, and how should the override interact with identity and filters?
Owner's answer: The user wants to override the date for cash flow without losing the original; ID and dedupe stay on the original date.
Rationale / consequences: FR-DATE-01..07, FR-DASH-08, FR-DASH-10, BR-25, D-031, D-041.

### D-027: Approved transactions are protected from changes
Status: accepted   Date: 2026-12-15
Area: classification
Decision: Changes to rules, categories, flags and settings never alter transactions the user has approved, unless the user explicitly chooses to, with a preview. "Approved" means the user has reviewed a transaction and confirmed its classification; new imports are unapproved; transactions can be approved singly, by selection, by period or by import batch; unclassified transactions cannot be approved; the user can unapprove. Direct edits by the user of a single transaction are explicit choices and are audited.
Critical question: How are past approved transactions protected, and what does "approved" mean?
Owner's answer: Changes must never alter past approved transactions unless the user explicitly chooses to.
Rationale / consequences: FR-APR-01..09, BR-26. Details decided in D-032 to D-035 (rename/re-parent, extra percentage, migration, direct edit).

### D-028: No guessing for unclassified; manual override of any automatic category
Status: accepted   Date: 2026-12-15
Area: classification
Decision: A transaction that matches no rule automatically gets "unclassified"; at this stage nothing is guessed (AI suggestion is Later). The user can override any automatic category (and flag) per transaction, and an override is never overwritten later.
Owner's answer: Matches no rule means "unclassified"; in the future AI will suggest; the user can always override.
Rationale / consequences: FR-IMP-07, FR-RUL-02, FR-RUL-05, FR-RUL-11, BR-27.

### D-029: The product is a web application used in a browser
Status: accepted   Date: 2026-12-15
Area: other
Decision: The product is a web application (a website) used in the browser, desktop-sized screens first. Nothing is installed and there is no installable app. A mobile app stays "not now". The supported browsers are decided in D-040.
Owner's answer: A web app used in the browser, not an installed desktop application.
Rationale / consequences: Replaces "desktop first" everywhere. Implies a hosted web application, input for the architecture phase. NFR-PLAT-01, NFR-USE-01, D-040.

### D-030: V1 basic charts and what is Later
Status: accepted   Date: 2026-12-15
Area: dashboard
Decision: V1 has three basic charts drawn from the filtered dashboard data: expenses by parent category for the period, income vs expenses per month with net, and charity required vs donated per month with the running balance. User-chosen chart data, "smart" charts, period-comparison charts and forecast charts are Later.
Critical question: Which charts are in V1 and which are Later?
Owner's answer: Accepted the proposed split.
Rationale / consequences: FR-DASH-09, section 3.2.

### D-031: A minimal cash-flow view is part of V1
Status: accepted   Date: 2026-12-15
Area: dashboard
Decision: V1 includes a minimal cash-flow view: monthly income, expenses and net on the effective-date basis by default. The cash-flow forecast stays Later.
Critical question: Is a minimal cash-flow view part of V1, given that the effective-date override is a V1 requirement?
Owner's answer: Accepted, a minimal cash-flow view is in V1.
Rationale / consequences: FR-DASH-10, FR-DATE-04.

### D-032: Category rename and re-parent versus approved transactions
Status: superseded   Date: 2026-12-15
Superseded by: D-045
Area: classification
Decision: Renaming a category relabels it everywhere (no totals change). Re-parenting a sub category applies to unapproved transactions only; approved transactions keep the parent stored on them unless the user explicitly applies the change with a preview.
Owner's answer: Accepted as proposed.
Rationale / consequences: FR-APR-03, FR-APR-04.

### D-033: Changing the extra percentage with approved past periods
Status: accepted   Date: 2026-12-15
Area: charity
Decision: The extra percentage currently applies to the whole period range; changing it recalculates every period but only after a per-period before/after preview and explicit confirmation. Defining the charity percentage per period is Later.
Critical question: How can the extra percentage change when approved past periods must not change silently?
Owner's answer: Accepted in this form; in the future the owner may want to define the charity percentage per period.
Rationale / consequences: FR-CHR-03, FR-APR-09; refines D-002.

### D-034: Migrated classified transactions arrive approved
Status: accepted   Date: 2026-12-15
Area: other
Decision: Migrated 2026 transactions that are classified arrive approved; those unclassified in the sheet arrive unapproved (they cannot be approved).
Owner's answer: Accepted as proposed.
Rationale / consequences: FR-APR-07, FR-MIG-01.

### D-035: Direct edits of an approved transaction are allowed
Status: accepted   Date: 2026-12-15
Area: classification
Decision: The user may directly edit a single approved transaction (category, flag, notes, effective date). It is an explicit choice, the transaction stays approved, and the change is audited.
Owner's answer: Accepted as proposed.
Rationale / consequences: FR-APR-06, NFR-AUD-01.

### D-036: Growth of V1 scope is accepted
Status: accepted   Date: 2026-12-15
Area: other
Decision: The owner accepts that V1 scope grew (approval state, effective date, filter/sort on every field, charts, minimal cash-flow view) and wants the needed adjustments made, including re-slicing the milestone outline.
Owner's answer: Explicitly accepted.
Rationale / consequences: R-009 (accepted risk), section 8 milestones M1..M9.

### D-037: An undone import stays in the history with its reason
Status: accepted   Date: 2026-12-15
Area: import
Decision: An undone import batch stays in the import history, marked "undone", and keeps its metadata (file name, start/end dates, export time, first and last transaction, counts). When the user undoes an import, a text field records the reason for the cancellation; it is optional (D-042).
Critical question: What happens to the history entry of an undone import?
Owner's answer: It stays in the history, marked undone, with the reason for the cancellation.
Rationale / consequences: Closes Q-022. FR-IMP-13, FR-IMP-10. The reason is optional (D-042).

### D-038: Reason for an effective-date change
Status: accepted   Date: 2026-12-15
Area: dashboard
Decision: When the user sets or changes an effective date, a field records the reason for the change. It is stored with the audit entry and shown next to the dates. Every effective date is clearly marked as such and shows the original date information. The reason is optional (D-042).
Owner's answer: There is a field for the reason; effective dates are clearly marked and show the original date.
Rationale / consequences: FR-DATE-01, FR-DATE-02, FR-DATE-07, NFR-AUD-01.

### D-039: Reason for overriding an automatic category
Status: accepted   Date: 2026-12-15
Area: classification
Decision: When the user overrides an automatic category, there is an optional reason field. No reason is requested when the previous category is "unclassified" (assigning a category to an unclassified transaction needs no explanation), including in the unclassified work queue.
Owner's answer: The reason is optional (רשות); none is needed when the previous category is unclassified.
Rationale / consequences: FR-RUL-11, FR-RUL-06, NFR-AUD-01.

### D-040: Supported browsers
Status: superseded   Date: 2026-12-15   Superseded by: D-095
Area: other
Decision: The supported browsers are the current and previous major versions of the mainstream desktop browsers.
Owner's answer: Accepted as proposed.
Rationale / consequences: Closes Q-023. NFR-PLAT-01; the exact list goes into the architecture overview.

### D-041: The charity period uses the original date
Status: accepted   Date: 2026-12-15
Area: charity
Decision: The charity period (month and year assignment) uses the transaction's original date, never its effective date. A salary dated 31 December with an effective date of 1 January counts in the year the money actually arrived.
Critical question: Does the charity period assignment use the original date or the effective date?
Owner's answer: The original date; confirmed ("yes").
Rationale / consequences: Closes Q-017. FR-DATE-06, FR-CHR-08. Together with D-031 to D-035 it settles the open details of D-026 and D-027, which are now accepted. The owner also reconfirmed that the default date basis is the original date, with the cash-flow view on the effective date (FR-DATE-04).

### D-042: Reason fields are optional
Status: accepted   Date: 2026-12-15
Area: other
Decision: The reason fields for undoing an import, for changing an effective date and for overriding an automatic category are all optional.
Critical question: Are the reason fields optional or mandatory?
Owner's answer: Optional.
Rationale / consequences: Closes Q-024. FR-IMP-13, FR-DATE-01, FR-RUL-11, D-037, D-038, D-039.

### D-043: A credit is income or a refund by the kind of the category it lands in
Status: accepted   Date: 2026-12-16
Area: classification
Supersedes: D-023
Decision: A credit (bank or card) is income or a refund according to the KIND of the category it lands in, not by text matching. A matching rule wins, and the kind of the matched category (income-side or expense-side) decides: income-side makes income, expense-side makes a refund (negative expense). A credit that matches no rule is "unclassified"; the wording "זיכוי" stays only as a provisional hint for how an unclassified credit is counted until classified (a bank credit with the wording, and any card credit, counts provisionally as a refund; otherwise as income), as in D-023. A rule match beats the wording. When the user classifies a credit, the kind of the chosen category decides, with no separate switch.
Critical question: How is a credit told apart as income or refund without circular or contradictory text-matching rules (QA finding QR-03)?
Owner's answer: Accepted the recommendation: decide by the kind of the category the credit lands in, not by text matching.
Rationale / consequences: FR-IMP-14 (decision table with one AC per row), FR-RUL-01, BR-19, BR-24. Refines the classification sentence of D-018. The order in which the income and expense lists are searched for a credit is open (Q-038).

### D-044: No rounding, ever
Status: accepted   Date: 2026-12-16
Area: charity
Decision: All amounts and charity figures are exact. There is no rounding at any step and no rounding rule (no half-up per month or otherwise). Period totals are exact. The display convention for values with more than two decimals is an open item for the Architect.
Critical question: Should charity amounts be rounded to the agora month by month (QA finding QR-04, OQ-2)?
Owner's answer: No rounding, ever.
Rationale / consequences: NFR-MONEY-01, FR-CHR-02, FR-CHR-03, FR-SET-03, BR-29. Replaces the half-up-per-month proposal of ADR 0015 and Q-034 (rounding part); the Architect redesigns exact arithmetic (Q-039).

### D-045: Re-parenting a sub category always applies to all transactions
Status: accepted   Date: 2026-12-16
Area: classification
Supersedes: D-032 (the re-parent semantics)
Decision: Re-parenting a sub category is always possible and applies to ALL its transactions, approved ones included. There are no split parents: a sub category has exactly one parent in every view.
Critical question: Should approved transactions keep their old parent when a sub category is re-parented (QA finding QR-01, UX P-01)?
Owner's answer: No. Re-parenting is always possible and applies to all transactions, approved ones included.
Rationale / consequences: FR-CAT-02, FR-APR-03, BR-30. Renaming a category (the other half of D-032) is under redesign, see D-046.

### D-046: Category removal and renaming are being redesigned
Status: accepted   Date: 2026-12-16
Area: classification
Decision: A category can be marked "cancelled from now on", with a replacement category used for charts and reports. Deleting and renaming categories (FR-CAT-02, FR-CAT-05) are being redesigned by the Architect; FR-CAT-05 is marked under redesign and has no final text yet.
Owner's answer: Accepted as the direction; the Architect redesigns delete and rename.
Rationale / consequences: FR-CAT-05 placeholder. Final text pending the redesign. Related findings: QR-02, UX P-02.

### D-047: The date of a card transaction is the purchase date
Status: accepted   Date: 2026-12-16
Area: import
Decision: For card transactions, the transaction date is the PURCHASE date (the date of the deal), not the billing (charge) date. Installments are not decided here (Q-040).
Critical question: Which date is "the date" on a card export (QA finding QR-06)?
Owner's answer: The purchase date, not the billing date.
Rationale / consequences: FR-IMP-03, FR-IMP-04, BR-31. Periods, the charity month and the reconciliation follow the purchase date.

### D-048: Legacy refunds and internal transfers migrate as rows; same ID algorithm; owner-run check
Status: accepted   Date: 2026-12-16
Area: import
Decision: The legacy sheet stored refunds and internal transfers as rows; migration transfers them as they are, and the reconciliation report lists internal transfers and refunds explicitly. Migrated rows get IDs from the SAME algorithm as future imports (the legacy data has no provider reference), so later imports of the same transactions are recognized as duplicates. The owner runs a compatibility check on a few real rows before the migration is accepted.
Critical question: How do migrated rows dedupe against later provider files, and how are the legacy refunds and internal transfers reconciled (QA findings QR-05, QR-08)?
Owner's answer: Migrate them as they are; the reconciliation lists them explicitly; same ID algorithm; owner-run compatibility check on a few real rows.
Rationale / consequences: FR-MIG-01, FR-MIG-02, FR-MIG-04, FR-MIG-07, FR-DASH-05, BR-32. How the sheet represents refunds is Q-041.

### D-049: The provider reference is optional and not part of the ID
Status: accepted   Date: 2026-12-16
Area: import
Supersedes: D-020, D-009
Decision: Every transaction gets a unique ID from a fixed, documented, deterministic algorithm over its own attributes (provider, account/card, date, direction, amount and normalized description), never random and never dependent on import order or file name. Identical rows are distinguished by an occurrence number among identical rows. The provider's reference number is optional: it is not required for IDs and is not part of the ID unless it is proven reliable for a provider. Re-importing a transaction always yields the same ID (a duplicate), and two genuinely different transactions never share an ID.
Critical question: May the provider reference be required for IDs, given that the legacy sheet has none?
Owner's answer: No. The reference must not be required for IDs.
Rationale / consequences: FR-IMP-12, FR-MIG-04, BR-09, BR-21. Wherever D-009 or D-015 say "fingerprint" or "provider + date + reference", read: the transaction ID of this decision. Closes Q-032.

### D-050: Free-first hosting for real data, with two hard gates
Status: accepted   Date: 2026-12-16
Area: other
Decision: V1 runs on free hosting (a free web service and a free PostgreSQL database in Frankfurt, named in ADR 0002) for real data, at about zero cost per month, with a paid fallback of about 7 to 12 USD per month if the gates fail or the free limits hurt. Two hard gates apply before the first real file is imported: (1) a restore drill passes; (2) the providers' current free-tier terms, privacy policy and data-processing terms are re-read and the date recorded.
Critical question: Is free-first hosting acceptable for real data, given the free-tier limits (Q-025, Q-064)?
Owner's answer: Accepted, with the two gates; yes to re-reading the providers' terms before the first real file.
Basis: owner, explicit
Rationale / consequences: NFR-HOST-01, R-010, R-022. The questions about a staging copy (Q-026) and a custom domain (Q-029) are not decided here.

### D-051: Sign in with Google, allow-list of two accounts
Status: accepted   Date: 2026-12-16
Amended by: D-136 (the list holds invited users, not two household accounts), D-148 (2-Step Verification for every user)
Area: settings
Decision: Login is Sign in with Google, limited to an allow-list of the two household Google accounts; cflow stores no passwords. The owner turns on Google 2-Step Verification on both accounts. The fallback of own passwords plus an authenticator-app code stays specified in the architecture (ADR 0004) and is not built unless needed.
Critical question: How do the two users sign in (Q-066, which replaces Q-027)?
Owner's answer: Sign in with Google.
Basis: owner, explicit
Rationale / consequences: NFR-AUTH-01, NFR-PRIV-01, NFR-SEC-01, R-024.

### D-052: Free encrypted daily backups, key kept by the owner
Status: accepted   Date: 2026-12-16
Area: other
Decision: A daily encrypted off-site copy goes to a free object-storage bucket (Cloudflare R2 by default; Backblaze B2 is acceptable). The decryption key is kept by the owner on paper and in a password manager, never on the host or in the repository. The in-app full-copy download stays.
Critical question: Which off-site backup and who keeps the key (Q-028)?
Owner's answer: Free encrypted daily backups to R2 (B2 acceptable); the key on paper and in a password manager.
Basis: owner, explicit
Rationale / consequences: NFR-BAK-01, R-018 (losing the key makes the off-site copies unreadable).

### D-053: Display of exact amounts: as many decimals as needed (option A)
Status: accepted   Date: 2026-12-16
Area: other
Decision: Amounts are shown with as many decimals as needed: at least 2 and at most 6, no trailing zeros beyond 2. Transaction amounts always show 2 decimals, a non-zero fraction is never hidden, and an amount in a provider file with more than two decimals is rejected (reason `amount_precision`), never rounded.
Critical question: How are exact values with more than two decimals shown (Q-039)?
Owner's answer: Option A, as many decimals as needed (minimum 2, maximum 6).
Basis: owner, explicit
Rationale / consequences: NFR-MONEY-01, FR-SET-03, FR-IMP-09, D-044, R-027.

### D-054: The extra percentage has at most two decimals
Status: accepted   Date: 2026-12-16
Area: charity
Decision: The extra charity percentage accepts at most two decimals (for example 12.34).
Critical question: How precise may the extra percentage be (Q-065)?
Owner's answer: At most two decimals.
Basis: owner, explicit
Rationale / consequences: FR-CHR-03, D-002.

### D-055: Effective date from the billing date for all card rows is off in V1
Status: accepted   Date: 2026-12-16
Area: dashboard
Decision: Setting the effective date of every card row from its billing date is OFF in V1; a per-provider setting for it is Later. Only installment rows get an automatic effective date (D-059).
Critical question: Should every card row, not only installments, get its effective date from the billing date (Q-067)?
Owner's answer: Off in V1; a per-provider setting later.
Basis: owner, explicit
Rationale / consequences: Section 3.2 (Later), FR-DATE-08, D-047.

### D-056: Category cancel with a replacement, delete only if never used
Status: accepted   Date: 2026-12-16
Area: classification
Decision: A category is cancelled "from now on" with a replacement (an active, non-reserved sub category of the same kind) that charts and reports use; old transactions keep their original category. Rules that target the cancelled category are retargeted to the replacement automatically, shown in the confirmation. Past reports change retroactively, with a before/after preview and an audit entry. A cancelled category can be reactivated. A category that was never used can be deleted. Renaming is always allowed and relabels everywhere; there is no separate merge feature.
Critical question: Should rules move to the replacement automatically, may past reports change, may a cancelled category return, may a never-used category be deleted (Q-068)?
Owner's answer: Yes to all four.
Basis: owner, explicit
Rationale / consequences: FR-CAT-02, FR-CAT-05, FR-APR-03, R-020. Completes D-046 (the redesign direction) and the rename half of D-032.

### D-057: Migration adoption step and in-app compatibility check
Status: accepted   Date: 2026-12-16
Area: import
Decision: To make migrated legacy rows match later provider rows, the import preview offers a one-time adoption step: an incoming row that is not a duplicate by ID is paired with an unmatched legacy row (same provider and account, direction, exact amount and date, looser description match), the owner confirms or rejects each group, and a confirmed legacy row takes the incoming row's ID through an audited re-key. The owner also runs a compatibility check in the app (a dry run on a small real export) before the migration is accepted.
Critical question: Is the adoption step plus the in-app compatibility check acceptable for dedupe of migrated history (Q-070)?
Owner's answer: Yes.
Basis: owner, explicit
Rationale / consequences: FR-MIG-07, R-013, R-025. Refines D-048.

### D-058: A negative charity month is allowed
Status: accepted   Date: 2026-12-16
Area: charity
Decision: When flagged expenses exceed flagged income in a period, the base and the required amount are negative, exactly and with no floor; the carry-over absorbs it.
Critical question: May the charity obligation of a month be negative (Q-034)?
Owner's answer: Yes, allowed, exact, no floor.
Basis: owner, explicit
Rationale / consequences: FR-CHR-02, BR-34, D-044, D-017.

### D-059: Installments are their own transactions; charity follows the original date
Status: accepted   Date: 2026-12-16
Area: import
Decision: Each installment row is its own transaction; its identity includes the installment number n of N; its original date is the purchase date; its effective date is set automatically to the billing date at import (only for installment rows), with source "import". Apart from that, installments behave exactly like any other transaction: there is no special case, and the charity period follows the original date as for every transaction (D-041). The billing-date effective date affects only the cash-flow view and the date-basis selector, as any effective date does.
Critical question: Which date decides the charity period of an installment, and how are installments handled (Q-069, Q-040)?
Owner's answer: Installments behave exactly like any other non-charity transaction; no special case.
Basis: owner, explicit
Rationale / consequences: FR-IMP-03, FR-IMP-08, FR-IMP-12, FR-DATE-08, BR-33, R-021 (closed charity years can still change when late installments arrive). Resolves the installment point left open by D-047.

### D-060: No separate staging copy in V1
Status: accepted   Date: 2026-12-16
Area: other
Decision: V1 has no separate staging copy of the application before production. Releases are verified by the automated tests and the owner's acceptance steps; a staging copy can be reconsidered later.
Critical question: Should there be a separate staging copy (with invented data only) before production (Q-026)?
Owner's answer: Not in V1.
Basis: owner, explicit
Rationale / consequences: Removes one hosting service and its upkeep. Architecture documents that assume a staging environment (ADR 0014, ADR 0002, the build plan) need to be aligned by the Architect; the restore drill of D-050 still needs a throwaway database.

### D-061: No custom domain in V1
Status: accepted   Date: 2026-12-16
Area: other
Decision: V1 uses the host-provided web address; there is no custom domain. A custom domain can be added later without changing the product.
Critical question: Buy a custom domain name or use the host's address (Q-029)?
Owner's answer: Not in V1; use the host-provided address.
Basis: owner, explicit
Rationale / consequences: Saves the yearly domain cost. The sign-in redirect address (D-051) is the host-provided one.

### D-062: The payment-app rule matches whole words
Status: accepted   Date: 2026-12-16
Area: classification
Supersedes: D-006
Decision: The seeded early rule classifies a description as "unclassified" when it contains the WHOLE WORD "bit" or the WHOLE WORD "paybox" (case-insensitive), not as a plain substring, so words such as "orbit", "habit" or "debit" are not caught. The owner still classifies these transfers manually, and the product still surfaces unclassified items as a work queue. Every other rule stays a plain case-insensitive substring (D-005) unless it is in whole-word mode.
Critical question: Should "bit" and "paybox" match only as whole words (QA question OQ-6, QR-19)?
Owner's answer: Yes, whole words.
Basis: owner, explicit
Rationale / consequences: FR-RUL-01, FR-RUL-02, FR-RUL-04, BR-05, BR-06. Open follow-ups: the "system rule" label and confirmation for moving or deleting it (Q-051), a whole-word option on user rules and the legacy sheet's own payment-app rules on migration (Q-074).

### D-063: The charity widget is shown on a custom date range
Status: accepted   Date: 2026-12-16
Area: dashboard
Decision: When the dashboard period is a custom date range, the charity widget is still shown. It shows the whole month or calendar year that contains the range, with a visible label naming the period it actually shows.
Critical question: For a custom date range on the dashboard, should the charity widget show the whole month or year that contains it (QA question OQ-8, QR-10)?
Owner's answer: Yes.
Basis: owner, explicit
Rationale / consequences: FR-DASH-07, BR-36, FR-CHR-08. A custom range spanning several calendar years, and whether chart (c) and the widget are narrowed by the dashboard filters, stay open in Q-043.



### D-064: Production deploys only on the owner's deploy button
Status: accepted   Date: 2026-12-16
Area: other
Decision: Production deploys happen only when the owner presses the deploy button (automatic deploy is off), followed by a short acceptance checklist.
Critical question: Is it acceptable that production deploys only when the owner presses the deploy button (about one minute per release) (Q-071)?
Owner's answer: Yes (relayed by the coordinator; recorded here retroactively because it had no decision entry).
Basis: owner, explicit
Rationale / consequences: ADR 0014. Combined with D-060 (no staging), the manual deploy and the acceptance checklist are the release safeguard.

### D-065: Isracard and Max samples received; Amex sample not needed
Status: accepted   Date: 2026-12-16
Area: import
Decision: The owner supplied sample exports for Isracard and Max (full real files, kept outside the repository). No Amex sample is needed. The provider reference stays optional (D-049): Isracard has a voucher number (stored for checking, not part of the ID), Max has none. Remaining unknowns (credits, installments, foreign currency, overlap, CSV) are verified on the first real import preview and the compatibility check, not by asking the owner again.
Critical question: Q-007 (samples) and Q-012 (ID details that depend on real formats).
Owner's answer: Isracard and Max attached; remove Amex from the list, no need for it; Q-012 is tied to the samples.
Basis: owner, explicit
Rationale / consequences: `reference/import-formats.md`, ADR 0013 profiles. Whether Amex remains a V1 provider is for the PRD session (the owner said no sample is needed).

### D-066: Concurrency and stale preview acceptance criteria are postponed
Status: accepted   Date: 2026-12-16
Area: other
Decision: The acceptance criteria for concurrent imports and stale previews (QA QR-09) are postponed (not in V1). The design keeps the per-provider advisory lock and the unique ID constraint (ADR 0013, 0017) as engineering safeguards.
Critical question: Q-042.
Owner's answer: Postponed ("נדחית").
Basis: owner, explicit
Rationale / consequences: No PRD AC in V1; QA cases TC-IMP-039, TC-NEG-010..012, TC-APR-022, TC-ID-025 become non-V1 or exploratory.

### D-067: Additional security requirements with acceptance criteria are not in V1
Status: accepted   Date: 2026-12-16
Area: security
Decision: No additional security NFR acceptance criteria (NFR-SEC-04 and following) are added for V1. The mechanisms in ADR 0004, 0005, 0006 and 0022 stay as design; the existing NFR-SEC-01..03 and NFR-AUTH-01 remain the requirements.
Critical question: Q-047.
Owner's answer: Not for V1.
Basis: owner, explicit
Rationale / consequences: QA security cases beyond the existing requirements are non-V1.

### D-068: No recovery-point or recovery-time requirement in V1
Status: accepted   Date: 2026-12-16
Area: backup
Decision: V1 states no RPO or RTO acceptance criteria. NFR-BAK-01 (daily encrypted off-site copy, tested restore, full copy download) stays; ADR 0022 section A (about a day of loss, about 4 hours) remains non-binding design guidance, including the automatic backup after every import.
Critical question: Q-072.
Owner's answer: Not for V1.
Basis: owner, explicit
Rationale / consequences: Restore drill still gates real data (D-050); no numeric targets are tested.

### D-069: Sign-in session, transport and throttling parameters accepted (ADR 0022 option B)
Status: accepted   Date: 2026-12-16
Area: security
Decision: The architect's recommendation is accepted: stay signed in 8 hours without use and at most 30 days in a row; Google asks to confirm again when the last sign-in is older than 15 minutes for sensitive actions (undo import, user management, backup download, change of the extra percentage, large category changes); HTTPS only with HSTS; repeated failed attempts are slowed down with the limits of ADR 0022.
Critical question: Q-073.
Owner's answer: Accepted the recommendation.
Basis: owner, explicit
Rationale / consequences: ADR 0022 section B accepted; replaces the 14 and 90 day example of ADR 0004; NFR-AUTH-01 can take these values (PRD session).

### D-070: Provider files hold dates as text with provider-specific patterns
Status: accepted   Date: 2026-12-16
Area: import
Supersedes: D-010
Decision: Intake is by file upload (.xlsx or .csv); each provider has a template mapping its columns to one unified format; the user picks the provider on upload. Providers: Discount and Poalei Agudat Israel (banks); Cal, Isracard and Max (cards), all in V1; Amex was dropped by the owner (D-071). Provider files hold dates as text in a provider-specific pattern recorded in the template: Discount MM/DD/YYYY, Isracard dd.mm.yy (two-digit year read as 20yy), Max dd-mm-yyyy; the other providers' patterns are verified at their first import. Files have a preamble above the header and a footer, so a template has a header row and a footer stop rule. A card holder's name found in a preamble is never read, stored or logged.
Critical question: Which date patterns do the providers use (the earlier "DD/MM/YYYY for all the others" was an assumption)?
Owner's answer: The Isracard and Max sample files showed the real patterns (D-065).
Basis: owner, explicit
Rationale / consequences: FR-IMP-03, BR-11, `reference/import-formats.md`. Amex is not a provider (D-071).

### D-071: Amex is not a provider
Status: accepted   Date: 2026-12-16
Area: import
Decision: Amex is not a provider: not in V1 and not in the foreseeable future. It is removed from the list of providers, the templates and the tests. The providers are Discount and Poalei Agudat Israel (banks) and Cal, Isracard and Max (cards).
Critical question: Is Amex still a V1 provider, now that no sample is needed (Q-078)?
Owner's answer: The Amex provider is unused: not for version 1 and not in the foreseeable future; it can be removed from the providers list and the tests.
Basis: owner, explicit
Rationale / consequences: Resolves the open point of D-065 (whether Amex remains a V1 provider) and withdraws Q-078. PRD section 3.1, section 7, glossary; QA, UX and architecture documents to be aligned by their owners.

### D-072: Data policy for sessions
Status: accepted   Date: 2026-12-16
Area: other
Decision: Claude sessions only ever see invented data; the real 2026 history is loaded by the owner through an in-app upload; only small anonymized sample exports are shared for building templates.
Critical question: Q-030.
Owner's answer: Approved the recommended default.
Basis: owner, explicit (approved the recommended defaults of 16 product questions by an exception list, 2026-12-16)
Rationale / consequences: NFR-PRIV-02, ADR 0005, ADR 0017.

### D-073: Import file handling, identity text and first-period details
Status: accepted   Date: 2026-12-16
Area: import
Decision: Files of at least 10 MB and 20,000 rows are accepted; CSV encoding is detected (byte-order mark, then strict UTF-8, then Windows-1255); an upload is held at most 15 minutes. The first and last transaction of a file are the first and last data rows in file order, and the export time is stored as written. Descriptions are normalized by one fixed procedure (ADR 0013), the same for the ID, search and rule matching. The first tracked charity period is the month of the earliest transaction.
Critical question: Q-037, Q-045, Q-046, Q-057.
Owner's answer: Approved the recommended default.
Basis: owner, explicit (approved the recommended defaults of 16 product questions by an exception list, 2026-12-16)
Rationale / consequences: FR-IMP-10, FR-IMP-12, FR-IMP-15, FR-CHR-10.

### D-074: Rule and approval semantics
Status: accepted   Date: 2026-12-16
Area: classification
Decision: Credits are matched against the income list first and then the expense list, first match winning (D-043). Rule edits never change existing transactions; clearing a manual mark re-classifies at once and is audited; a flag-only manual change marks the row manual; precedence is manual, then approved, then unchanged. An approved transaction is never unclassified: a direct edit that would unclassify it is refused (unapprove first). The seeded payment-app rule carries a system-rule label, and moving or deleting it needs an explicit confirmation.
Critical question: Q-036, Q-038, Q-051, Q-052.
Owner's answer: Approved the recommended default.
Basis: owner, explicit (approved the recommended defaults of 16 product questions by an exception list, 2026-12-16)
Rationale / consequences: FR-RUL-01, FR-RUL-03, FR-RUL-04, FR-RUL-05, FR-RUL-09, FR-RUL-11, FR-APR-01, FR-APR-06, BR-37. Whether users may mark their own rules as whole word is Q-074.

### D-075: Undo of an import: later files and any time
Status: accepted   Date: 2026-12-16
Area: import
Decision: The undo warning also says how many of the batch's rows were present in later files (skipped there as duplicates) and lists effective-date overrides individually. Any batch can be undone at any time; an undone batch cannot be undone again.
Critical question: Q-050.
Owner's answer: Approved the recommended default.
Basis: owner, explicit (approved the recommended defaults of 16 product questions by an exception list, 2026-12-16)
Rationale / consequences: FR-IMP-13, BR-38; refines D-021.

### D-076: Identity of the charity category
Status: accepted   Date: 2026-12-16
Area: charity
Decision: The charity category is identified by a fixed internal marker, not by name; it carries no ma'aser flag; a debit cannot be moved into an income-side category; a credit follows D-043.
Critical question: Q-044.
Owner's answer: Approved the recommended default.
Basis: owner, explicit (approved the recommended defaults of 16 product questions by an exception list, 2026-12-16)
Rationale / consequences: FR-CAT-03, FR-CHR-05.

### D-077: History view and restore action in V1
Status: accepted   Date: 2026-12-16
Area: other
Decision: V1 has a history view of audited changes and a restore action for a single previous value, and the audit covers rules, categories, templates, settings, opening balances, accounts, import commits and undo, and sign-in and user-management events; audit entries survive an import undo.
Critical question: Q-048.
Owner's answer: Approved the recommended default.
Basis: owner, explicit (approved the recommended defaults of 16 product questions by an exception list, 2026-12-16)
Rationale / consequences: FR-HIS-01, FR-HIS-02, NFR-AUD-01. The UX question of an undo toast stays in the UX file.

### D-078: Date semantics and the session
Status: accepted   Date: 2026-12-16
Area: dashboard
Decision: Transaction dates are calendar dates without a time or time zone. An effective date must lie within 12 months before or after the original date. The per-view date-basis choice is remembered until the user signs out.
Critical question: Q-055.
Owner's answer: Approved the recommended default.
Basis: owner, explicit (approved the recommended defaults of 16 product questions by an exception list, 2026-12-16)
Rationale / consequences: FR-DATE-01, FR-DATE-04.

### D-079: Accounts and cards are managed items
Status: accepted   Date: 2026-12-16
Area: settings
Decision: Each bank account and card is a managed item with a nickname, provider, active flag and optional opening balance, created from the first import that carries a new identifier; no merging in V1; account and card numbers are never displayed.
Critical question: Q-056.
Owner's answer: Approved the recommended default.
Basis: owner, explicit (approved the recommended defaults of 16 product questions by an exception list, 2026-12-16)
Rationale / consequences: FR-MGT-07, FR-SET-06.

### D-080: Migration details and validation rules
Status: accepted   Date: 2026-12-16
Area: import
Decision: The owner loads the legacy history through the in-app upload; the migration specification defines the details (duplicate rules, re-run policy, whether the migration batch appears in the history, rows outside 2026). Amount, description, direction, original date and ID of a stored transaction cannot be edited; the other value limits are validation rules of the design.
Critical question: Q-058, Q-062.
Owner's answer: Approved the recommended default.
Basis: owner, explicit (approved the recommended defaults of 16 product questions by an exception list, 2026-12-16)
Rationale / consequences: FR-MIG-01, FR-IMP-08. The architecture's own confirmations are Q-077.

### D-081: Whole-word mode is a per-rule switch
Status: accepted   Date: 2026-12-16
Area: classification
Decision: Every rule has a whole-word switch, off by default for new rules; the seeded payment-app rule is in whole-word mode (D-062). The user can switch the mode on or off for any rule.
Critical question: May the user also mark their own rules as whole word (Q-074, part 1)?
Owner's answer: Accepted the proposal.
Basis: owner, explicit
Rationale / consequences: FR-RUL-02, FR-RUL-03. Refines D-005 and D-062.

### D-082: Legacy payment-app rules are replaced on migration
Status: accepted   Date: 2026-12-16
Area: import
Decision: The legacy sheet's own payment-app rules (the keywords "bit" and "paybox", plain substrings) are not migrated as they are: they are replaced by the seeded whole-word rule, and the replacement is listed in the clean-up report. Every other rule migrates as it is.
Critical question: What happens on migration to the legacy payment-app rules, which are plain substrings (Q-074, part 2)?
Owner's answer: Accepted the recommendation.
Basis: owner, explicit
Rationale / consequences: FR-MIG-03. Refines D-012 (migrate as editable) with one exception.

### D-083: Legacy rows of a dropped provider are migrated as history
Status: accepted   Date: 2026-12-16
Area: import
Decision: Legacy rows of a provider that is no longer a provider (the American Express rows in the 2026 sheet, D-071) are migrated like every other row, as history: the provider label stays, there is no template and no future import.
Critical question: Migrate the legacy rows of the dropped provider, or leave them out (Q-079)?
Owner's answer: Option a: migrate them as history.
Basis: owner, explicit
Rationale / consequences: FR-MIG-01, D-012, D-071.

### D-084: Legacy sheet totals include unclassified rows and, for now, internal transfers
Status: accepted   Date: 2026-12-17
Superseded in part by: D-129 (only the sentence on how refunds appear; the totals decision stands)
Area: import
Decision: The legacy sheet's monthly category totals include the unclassified rows (yes) and, for now, the internal-transfer rows (provisional: the owner is undecided and may revise it). The reconciliation therefore compares the sheet's totals including both, and keeps internal transfers as a separate line so the comparison can be repeated without them. The sheet's refunds are negative amounts on expense rows and its internal transfers are ordinary rows in the internal-transfer category with a positive amount and the direction in the expense/income column; the mapping to (type, refund indicator) follows these examples.
Critical question: Do the sheet's monthly category totals include the internal-transfer rows and the unclassified rows (Q-041)?
Owner's answer: Unclassified rows: yes. Internal transfers: undecided, for now yes.
Basis: owner, explicit
Rationale / consequences: FR-MIG-01, FR-MIG-02, R-004; refines D-048. The internal-transfer part can be revisited without changing the report layout.

### D-085: The compatibility check on real rows is run by the owner in the application
Status: accepted   Date: 2026-12-17
Area: import
Decision: The compatibility check of migrated rows against a real provider export (FR-MIG-07, D-048, D-057) is run by the owner in the application, when the migration is prepared. No real legacy or provider rows are sent to any Claude session or stored in the repository; nothing in the design waits for such rows.
Critical question: Are legacy and provider sample rows needed from the owner for the ID compatibility check (Q-033)?
Owner's answer: OK (accepted the recommended default: the owner runs the check).
Basis: owner, explicit
Rationale / consequences: FR-MIG-07, D-072, R-013.

### D-086: QA measurement, milestone gating and accessibility defaults accepted
Status: accepted   Date: 2026-12-17
Area: other
Decision: (1) Performance (NFR-PERF-01) is measured on a reference ledger of 5,000 rows and a reference import file of 2,000 rows, as the 95th percentile of 10 runs in the production-like CI job on the production image (there is no staging); an import is timed from the upload click to the completed commit. (2) Acceptance criteria that depend on a later milestone are tested progressively: tested when their dependencies exist and re-tested when later ones land (qa/acceptance-plan.md section 2); the PRD is not changed for this. (3) Accessibility target: WCAG 2.1 AA on the key screens, with a minimum desktop window of 1024x768.
Critical question: Q-049, Q-059, Q-060 (QA findings on measurement, milestone mapping and accessibility).
Owner's answer: Accepts all recommended defaults.
Basis: owner, explicit
Rationale / consequences: NFR-PERF-01, NFR-USE-01 and the PRD acceptance wording for performance and accessibility should reference these definitions (PRD session); TC-PERF-001..004, TC-PLAT-003, TC-PLAT-004.

### D-087: English-only files and PRs, enforced by a check
Status: accepted   Date: 2026-12-17
Area: process
Decision: Every official artifact is English only: docs, guidelines, code comments, commit messages, and the PR title, description and owner brief (the PR brief is English; the chat brief stays Hebrew). A check finds Hebrew a change adds and shows it with context; the owner decides per finding: translate, allow the term (allowlist), or approve once (label `hebrew-approved`). It is a required CI check. Exempt: the glossary and Hebrew translation files (translation keys are always English, so texts can be managed and translated). No other exempt paths for now.
Critical question: How strict, and what about the Hebrew owner brief, UI text, the glossary and the CI check (owner's rulings of 2026-12-17)?
Owner's answer: PRs are English only, chat may be Hebrew, and the rule is enforced; texts are managed as English keys with a Hebrew translation file that is exempt; the glossary is exempt; the owner brief in the PR is enforced; no other exempt paths; the CI check is mandatory, with an explanation of how to allow Hebrew.
Basis: owner, explicit
Rationale / consequences: Supersedes the Hebrew PR brief in pr-owner-brief.md (D-081..D-083 unaffected). See guidelines/english-only.md. Existing Hebrew (mainly docs/ux/) is flagged only when a change adds lines with it. The translation-file path patterns are provisional until the i18n layout is chosen.


### D-088: Zero-amount rows are stored; large category change means more than 50 transactions
Status: accepted   Date: 2026-12-17
Area: import, security
Decision: (1) A row with amount 0 is a valid row: it is stored, shown and classified as usual (type from the file's direction), counted in the row counts, has no effect on any total, and is listed in the import summary as an informational note "zero amount", not an error. (2) A category change (cancel or re-parent) counts as large, and asks for Google re-confirmation, when it affects MORE THAN 50 transactions.
Critical question: Proposed defaults were: drop zero-amount rows as unparseable; threshold 500 (ADR 0022).
Owner's answer: Keep zero-amount rows; the threshold is 50 (relayed by the coordinator, 2026-12-17).
Basis: owner, explicit
Rationale / consequences: FR-IMP-08, FR-IMP-09, NFR-AUTH-01. Architect to align ADR 0022 (500 -> 50). QA to align TC-NEG-004 (stored as a zero row, informational note) and any large-change test. The maximum amount 99,999,999.99 and the negative account opening balance stay as proposed.

### D-089: Lean test-case rubric
Status: accepted   Date: 2026-12-17
Area: process
Decision: A test case ID is created only if it has an anchor (a requirement or acceptance criterion, a business rule, a D-NNN, a risk R-NNN or a fixed defect) and catches a failure that no existing case catches; otherwise the check extends an existing case (a vector row or an assertion). Per-area caps (qa/lean-testing-research.md section 3.2) are soft ceilings on case IDs; vector rows are not counted; exceeding a cap needs a one-line justification accepted by QA. Builder agents implement one automated test per assigned case ID and do not invent cases (a fixed defect still adds a row or a case).
Critical question: Q-080 (adopt the lean-testing rules).
Owner's answer: Accepts all recommended defaults of Q-080 to Q-083.
Basis: owner, explicit
Rationale / consequences: 502 cases for 341 criteria before any code (qa/lean-testing-research.md section 1). Updates guidelines/qa.md section 3, qa/test-strategy.md, qa/test-cases/README.md.

### D-090: One level per test case; P0 redefined
Status: accepted   Date: 2026-12-17
Area: process
Decision: Each case has exactly one level, the cheapest that proves it: logic (a number, a rule, an ID) at unit level with the PRD's worked examples and the independent oracle; persistence (constraints, undo, approved protection, audit) at integration level; the displayed numbers through the end-to-end journeys on the golden fixture, compared with the oracle. This replaces the rule "tricky logic is tested twice". P0 is reserved for cases that check a number the household reads, a data-loss or silent-change scenario, or a privacy boundary (target about 30% of case IDs); "P0 is never skipped" is unchanged.
Critical question: Q-080.
Owner's answer: Accepts all recommended defaults of Q-080 to Q-083.
Basis: owner, explicit
Rationale / consequences: 175 cases listed two or three levels; 55% were P0. The guarantee that the screen shows the right number is kept, once per screen instead of once per rule.

### D-091: Consolidation of the existing test cases
Status: accepted   Date: 2026-12-17
Area: process
Decision: Before builders write tests, QA consolidates the 502 case IDs to about 240 (similar cases merged into vector tables, one level per case, priorities re-rated, the golden set and the money core merged into one golden list), in one pull request per group of areas, money and data areas first. A pass is accepted only if every acceptance criterion that had a firm case still has one (checked by the traceability generator). Absorbed IDs are retired, not reused, and listed in an "absorbed into" table.
Critical question: Q-081.
Owner's answer: Accepts all recommended defaults of Q-080 to Q-083.
Basis: owner, explicit
Rationale / consequences: qa/lean-testing-research.md sections 3.2 and 3.6. Blocks builder test writing (F-02, M1) until the money and data groups are done.

### D-092: End-to-end budget: user journeys
Status: accepted   Date: 2026-12-17
Area: process
Decision: End-to-end (browser) tests are user journeys: about 20 (hard cap 30), each under about 60 seconds on one engine, on the synthetic golden fixture, every displayed number compared with the independent oracle; the initial list is qa/lean-testing-research.md section 7. Arithmetic variants, dedupe scenarios, per-column and per-action checks are not end to end. A journey carries the area tags of every area it crosses.
Critical question: Q-082.
Owner's answer: Accepts all recommended defaults of Q-080 to Q-083.
Basis: owner, explicit
Rationale / consequences: Replaces about 280 cases with an end-to-end level. The journeys are written as TC-E2E-NN cases in the next QA step.

### D-093: Browser engines per run
Status: superseded   Date: 2026-12-17   Superseded by: D-094
Area: process
Decision: Branch pushes, the selected set and the FULL run before merge run the end-to-end journeys on Chromium. FULL also runs a cross-browser subset (sign-in, import, dashboard, RTL) on Firefox and WebKit. Release candidates run every journey on all three engines.
Critical question: Q-083.
Owner's answer: Accepts all recommended defaults of Q-080 to Q-083.
Basis: owner, explicit
Rationale / consequences: Supersedes the "three browser engines" part of FULL in ADR 0020 section 4 and the engine line of ADR 0011 layer 3; the Architect aligns both ADR texts. Saves most of the GitHub Free CI allowance.

### D-094: Tested browser: Chrome only, desktop and mobile viewport
Status: accepted   Date: 2026-12-17
Area: process
Decision: Automated browser tests (the end-to-end journeys, visual RTL/LTR comparison, accessibility scan) run on Chrome (Playwright Chromium) only, at a desktop viewport and a mobile viewport. Real iPhone or Android devices, and other browsers, are used only when a specific case needs them (a platform-specific behavior), never by default. There is no multi-browser matrix on any run, including release candidates. "Tested browsers" (what CI runs) is kept separate from "supported browsers" (what the product claims, D-040, ADR 0010); the supported list is not changed by this decision (see Q-084). What the mobile viewport must show is Q-085.
Critical question: Does browser testing need a three-browser matrix?
Owner's answer: Chrome only, desktop and mobile viewport; real devices only when a case needs them (relayed by the coordinator and confirmed by the owner in the QA session, 2026-12-17).
Basis: owner, explicit
Rationale / consequences: Supersedes D-093. ADR 0010, 0011, 0014 and 0020, the architecture overview and the build plan are aligned or marked; QA docs updated (test-strategy, test-impact-selection, acceptance-plan, TC-PLAT-001, TC-I18N-007). Conflicts with NFR-PLAT-01#2 ("the V1 acceptance run uses" the supported list) until Q-084 is answered.

### D-095: Supported browser is Chrome, desktop and mobile
Status: accepted   Date: 2026-12-17
Area: other
Decision: The supported browser is Chrome (current and previous major version) on desktop and on mobile. Other browsers are "expected to work, not tested": no support claim, no test. NFR-PLAT-01 and its acceptance criterion refer to this tested list; the V1 acceptance run uses Chrome only.
Critical question: Q-084: tests run on Chrome only (D-094) while the product promised Chrome, Edge, Firefox and Safari.
Owner's answer: Accepts the recommended default.
Basis: owner, explicit
Rationale / consequences: Supersedes D-040. PRD NFR-PLAT-01 to be updated by the product session (requested through the coordinator); ADR 0010 and the architecture overview section 10 to be aligned by the Architect. Resolves the conflict with NFR-PLAT-01#2 noted in D-094.

### D-096: Phone-sized screens: viewing only for now
Status: accepted   Date: 2026-12-17
Area: other
Decision: At the mobile viewport, sign-in, the dashboard and the charity widget must be usable (no broken layout, no horizontal page scroll). Editing screens on a phone stay "Later". If making an editing screen usable on a phone costs no extra effort it may be done, but it is not required and not tested.
Critical question: Q-085: what must work on a phone-sized screen.
Owner's answer: For now viewing only, unless it costs no extra effort.
Basis: owner, explicit
Rationale / consequences: Interpretation of "unless it costs no extra effort": optional, never a requirement or a test. NFR-USE-01 stays desktop-first; the mobile-viewport end-to-end runs cover only the read-only journeys.

### D-097: Lighter cadence for heavy CI runs
Status: accepted   Date: 2026-12-17
Area: process
Decision: (a) The nightly FULL run on main runs only when main changed since the last nightly; performance, accessibility, visual comparison, dependency audit and outbound-connection recording run weekly and on release candidates. (b) The production-like CI job (production image, migration rehearsal on the synthetic seed, performance check, log-residue scan) runs on pull requests that touch schema, migrations, the query layer, import, the Dockerfile or dependencies, and always in the FULL run before merge.
Critical question: Q-086: can the heavy automatic runs run less often?
Owner's answer: Yes.
Basis: owner, explicit
Rationale / consequences: Measurement method unchanged (D-086). Amends ADR 0020 section 4 and ADR 0014 (Architect to align); test-impact-selection S9 and test-strategy sections 2, 7, 9 and 10 updated.

### D-098: Two desktop window sizes
Status: accepted   Date: 2026-12-17
Area: other
Decision: Desktop layout is checked at two sizes, the minimum 1024x768 (D-086) and 1920x1080, on the key screens of the end-to-end journeys.
Critical question: Q-087: two desktop sizes instead of four?
Owner's answer: Two.
Basis: owner, explicit
Rationale / consequences: TC-PLAT-003 updated.

### D-099: Exploratory sessions only before money and data milestones
Status: accepted   Date: 2026-12-17
Area: process
Decision: The 60-minute exploratory session is held only before closing milestones that move money or data: M2 and M7 (import), M3 (classification), M4 (charity), M8 (migration) and M9 (final). Other milestones rely on the journeys and the gate cases.
Critical question: Q-088: exploratory session before every milestone?
Owner's answer: Accepts the recommendation.
Basis: owner, explicit
Rationale / consequences: M7 (remaining providers) is counted as import. acceptance-plan.md sections 1 and 3 updated.
### D-100: Adoption step text comparison thresholds accepted
Status: accepted   Date: 2026-12-17
Area: import
Decision: The adoption step compares text as written in ADR 0021: amount, direction, account and date exactly equal; text equal after removing punctuation, spaces and final letters (class A), or one contained in the other with at least 6 letters or digits and at least 60 percent coverage (class B). Every pair still needs the owner's confirmation.
Critical question: Q-076: accept the 6 characters and 60 percent thresholds?
Owner's answer: OK to the recommended default (2026-12-17).
Basis: owner, explicit
Rationale / consequences: FR-MIG-07, D-057, R-025. ADR 0021 accepted. Changing a threshold needs a new ADR.

### D-101: V1 architecture baseline accepted
Status: accepted   Date: 2026-12-17
Area: process
Decision: The architecture overview, data model, build plan, code-area map, ID test vectors, migration specification (structure; its owner blanks remain M8-00 input) and ADRs 0001, 0003, 0005, 0006, 0007, 0009, 0010, 0011, 0012, 0016, 0017 and 0021 are accepted; builders may read them as the source of truth. A later change is a new ADR that supersedes.
Critical question: Q-089: accept the V1 architecture baseline as written?
Owner's answer: OK to the recommended default (2026-12-17).
Basis: owner, explicit
Rationale / consequences: Closes the architect phase (architecture/phase-closure.md E-10). All 22 ADRs are now accepted.

### D-102: The next phase is milestone slice files
Status: accepted   Date: 2026-12-17
Area: process
Decision: Requirements for building are written as milestone slice files `milestones/Mn-slug.md`: the epic is the milestone goal, each story is a build-plan task with its PRD requirement IDs, QA case IDs, dependencies, owner-input gates and done condition (referenced by ID, never copied). There is no separate backlog of epics and stories.
Critical question: Q-090: milestone slice files or a classic epics-and-stories backlog?
Owner's answer: OK to the recommended default (2026-12-17).
Basis: owner, explicit
Rationale / consequences: Keeps one source per fact (PRD, build plan, traceability). The stories are written by the next phase, not by the architect.

### D-103: Hebrew allowed in test cases and test data
Status: accepted   Date: 2026-12-17
Area: process
Decision: The English-only rule (D-087) has one more exempt group: test cases and test data, `docs/qa/test-cases/**`, `docs/qa/fixtures/**`, `docs/qa/test-data.md`, `e2e/fixtures/**`, `packages/**/test/fixtures/**`, `apps/**/test/fixtures/**` (in `scripts/english-only.config`). Hebrew there must be invented or generic strings (app and merchant names, import description text), never real transactions, names or account data. Prose, code comments, commit messages and PR text stay English; the allowlist and the `hebrew-approved` label stay owner-controlled.
Critical question: Hebrew in test cases and test data?
Owner's answer: Allowed, because real tests compare Israeli text such as the payment app name in Hebrew letters and bank and card descriptions as they appear in imports.
Basis: owner, explicit
Rationale / consequences: Path-based exemption chosen over marker comments (simplest, no per-line bypass; a new path needs an owner decision and a HARNESS PR). Test code files are not exempt, so Hebrew in a code comment still fails. Adds to D-087.

### D-104: "Chrome on mobile" means Chrome on Android only
Status: accepted   Date: 2026-12-17
Area: other
Decision: The mobile part of the supported browser (D-095) is Chrome on Android only, current and previous major version. Chrome on iPhone, like every other browser, is "expected to work, not tested": no support claim and no test. Tests keep using Chrome (Playwright Chromium) at a mobile viewport (D-094).
Critical question: Q-089 (product): does "Chrome on mobile" mean Android only, or also iPhone? (The ID Q-089 was also used by an earlier architecture question, D-101.)
Owner's answer: Android only; iPhone expected to work, not tested (answered in the coordinator chat).
Basis: owner, explicit
Rationale / consequences: Refines D-095 (does not supersede it). PRD NFR-PLAT-01 and its acceptance criterion reworded. To align by their owners: architecture overview section 10 and ADR 0010 ("on mobile" to "Chrome on Android"), qa/acceptance-plan.md and TC-PLAT-001/002 (platform wording), qa/traceability.md NFR-PLAT-01#2 if it quotes the old wording.

### D-105: Hebrew allowed in the style-direction mockups
Status: accepted   Date: 2026-12-17
Area: process, ux
Decision: Hebrew UI sample text is allowed in the static style mockups under `docs/ux/style-directions/**`; that folder is exempt from the English-only check. Everything else stays English only (D-087), including `docs/ux/style-direction-review.md`.
Critical question: Q-UX-17 (Hebrew sample text in mockups: English placeholders, or Hebrew?).
Owner's answer: "Allow Hebrew in the mockups" (chat, 2026-12-17).
Basis: owner, explicit
Rationale / consequences: Adds one exempt path to `scripts/english-only.config` (a HARNESS change: a PR carrying it needs a Critical topics section). Mockups use invented data only and glossary terms (`reference/glossary.md`); the Hebrew applies to this folder only and does not exempt other `docs/ux/` files. Interpretation: all four directions, not only the chosen one. Supersedes nothing; amends D-087 by one exempt path, in the same way as D-103 (test cases and fixtures).

### D-106: Visual direction A, Calm Paper
Status: accepted   Date: 2026-12-17
Area: ux
Decision: The product's visual direction is A, Calm Paper: warm off-white canvas, deep teal accent, labeled side navigation, comfortable density, light and dark themes as equal twins. Tokens: `ux/visual-direction.md` section 2 (direction A). B, C and D are not pursued.
Critical question: Q-UX-01 (which visual style: A, B, C or D).
Owner's answer: "I definitively choose style A, Calm Paper" (chat, 2026-12-17).
Basis: owner, explicit
Rationale / consequences: UX applies A to the remaining screens and writes requirements per this choice. Q-UX-18 (borrowing traits from another direction), Q-UX-19 (navigation shape), Q-UX-20 (density), Q-UX-21 (fonts) and Q-UX-22 stay open; A's defaults are the recommendations on those rows. The mockups of B-D stay in `ux/style-directions/` as reference.

### D-107: Style round defaults: traits, navigation, density, fonts, first component set
Status: accepted   Date: 2026-12-17
Area: ux
Decision: (1) Direction A is the single base; borrowing traits from other directions is allowed up to two, each named explicitly and recorded when used (none named yet). (2) Navigation is the labeled side bar with the live "To classify" badge. (3) Default table density is comfortable (44 px rows) with a dense option (32 px). (4) One open-licensed Hebrew-capable font family is self-hosted, with no third-party font server; the stack in `ux/visual-direction.md` section 3 is the contract, and architecture confirms the packaging. (5) The first set of eight components and screens in `ux/style-direction-review.md` section 1 is confirmed.
Critical question: Q-UX-18, Q-UX-19, Q-UX-20, Q-UX-21, Q-UX-22.
Owner's answer: "All recommended defaults" (chat, 2026-12-17). Interpretation: the recommended default of each of the five rows.
Basis: owner, explicit
Rationale / consequences: Follows D-106. UX applies these to the remaining screens; architecture to record the font packaging (self-hosting) in the relevant ADR or the overview.

### D-108: Charity headline includes the carried balance
Status: accepted   Date: 2026-12-17
Area: charity, ux
Decision: The main "remaining to donate" figure on the Charity page includes the balance carried from earlier periods (example: required 1,600 + carried 600 owed - donated 300 = 1,900). The period-only figure ("remaining for the period", example 1,300) is shown separately and smaller.
Critical question: Does the headline include the carried balance (UX finding on the charity spec example)?
Owner's answer: Approved ("approves", coordinator chat 2026-12-17; confirmed in the UX chat the same day).
Basis: owner, explicit
Rationale / consequences: `ux/screens/charity.md` and the Charity mockup updated. Product to align FR-CHR-04 wording (remaining = required + carried - donated, plus the period-only figure); QA to align the charity test cases.

### D-109: Classification workflow defaults: approve while classifying, flag default, undo toast
Status: accepted   Date: 2026-12-17
Area: ux, classification workflow
Decision: (1) In "To classify", assigning a category also approves the transaction: on by default, with a switch, and the toast says the item was classified and approved (Q-UX-02). (2) The ma'aser flag starts as "same as last time in that category", always visible, one key to flip; if charity figures show mistakes, revisit by forcing a choice (Q-UX-03). (3) A single-transaction edit offers an "undo last change" toast in V1 (Q-UX-04; needs a restore action in the build, see Q-048 outcome).
Critical question: Q-UX-02, Q-UX-03, Q-UX-04.
Owner's answer: Recommended defaults, approved ("approves", coordinator chat 2026-12-17; confirmed in the UX chat the same day).
Basis: owner, explicit
Rationale / consequences: `ux/screens/work-queue.md`, `ux/screens/global-patterns.md`. Approval is recorded separately from the category (FR-APR); classification rules and matching are unchanged. Architecture to include the restore action in the build plan.

### D-110: Dashboard filter and chart defaults, and one flag in V1
Status: accepted   Date: 2026-12-17
Area: ux, dashboard, flags
Decision: (1) The charity widget and chart (c) use the original date, are not narrowed by dashboard filters, show the month or year containing the selected period with a visible label, and for a custom range spanning years show the year of its end date, labelled; chart (b) shows 6 months of context while the table follows the selected period (Q-043). (2) Category state (classified/unclassified) and classification source (rule/default/manual/migrated) are separate filters; displayed totals show income, net expenses and net separately (Q-053). (3) V1 has only the ma'aser flag; a list of flags is designed when a second flag is needed (Q-063).
Critical question: Q-043 (incl. Q-UX-09), Q-053, Q-063 (incl. Q-UX-14).
Owner's answer: Proposed defaults, approved ("approves", coordinator chat 2026-12-17; confirmed in the UX chat the same day).
Basis: owner, explicit
Rationale / consequences: `ux/screens/dashboard.md`, `ux/screens/settings.md`. Other roles to align their own files: Product (FR-DASH-09 ACs, FR-DASH-03/04/06 filter wording and totals, FR-MGT-04 flags) and QA (TC-DASH-026, TC-CHR-035/036, TC-DASH-011/012/015). The shared rows lived in the UX file; their text is removed there.

### D-111: M1 seed overlay and the F0-close production checks
Status: accepted   Date: 2026-12-17
Area: qa, test data
Decision: (1) The M1 seed keeps generator LV1 unchanged (its checksums stay) and adds a documented overlay "LV1+": over the expense rows in order, every 80th is unclassified, else every 60th an internal transfer, else every 40th a refund; the counts and totals are fixed in `qa/fixtures/README.md` section 8 and checked by TC-PERF-005. (2) At the close of F0 the owner does one real Google sign-in on the production address, one refused sign-in with a second Google account that is not on the allow-list, and one rollback by button; the outcome goes in the release checklist (TC-HOST-005). If the owner has no second account, the stranger check stays in CI (TC-E2E-001).
Critical question: Q-098 (seed with refunds, transfers and unclassified rows) and Q-099 (real Google and rollback check at F0 close).
Owner's answer: "Questions 98 and 99: I approve the default answer" (owner chat 2026-12-17, relayed verbatim by the coordinator). Q-098 default: overlay on LV1 (refund every 40th expense row, transfer every 60th, unclassified every 80th) with oracle checksums before M1-02; the "first matching rule wins" order (unclassified, transfer, refund) is QA's reading, because 80 is a multiple of 40.
Basis: owner, explicit
Rationale / consequences: `qa/fixtures/README.md` section 8, TC-PERF-005, TC-HOST-005, `qa/acceptance-plan.md`. The architect's M1-02 builds the seed to this specification.

### D-112: MVP is F0, M1 to M4, part of M6 and M7, and a light M9
Status: accepted   Date: 2026-12-17
Area: other
Decision: The first version the household uses with real data is F0, M1, M2, M3, M4, the categories (M6-01) and settings (M6-03) tasks of M6, M7 for the providers with a sample, and from M9 only the security review and a household walk-through. M5, M8, the rest of M6 and the rest of M9 follow in V1, M8 first. Details and the per-milestone reasons: [product/mvp.md](../product/mvp.md).
Critical question: Q-094 to Q-097 (product open questions): cutover month, day-one providers, parallel run, no charts at first.
Owner's answer: Agrees with option B (the recommended MVP cut) and accepts the recommended defaults of all four questions (interpretation, confirmed in chat): Q-094 fresh start from a cutover month with the opening charity balance entered by hand, categories and rules built in the app; Q-095 day-one providers Max, Isracard and Discount (Poalei Agudat Israel and Cal join when their samples arrive); Q-096 one full month in parallel with the spreadsheet, then owner sign-off; Q-097 no charts, effective dates or cash-flow view at first.
Basis: owner, approval of 2026-12-17
Rationale / consequences: Smallest cut that serves the goal (ledger plus charity on real data) and keeps the migration risk (R-004, R-009) off the critical path. If accepted, the architect confirms the task-level slicing (M6-02/04/05 and M9-03..05 behind the gate) in the milestone files. Does not change V1 scope (D-036).

### D-113: Blocked sub-sessions send a BLOCKED message; the coordinator checks status
Status: accepted   Date: 2026-12-17
Area: harness, coordination
Decision: (1) Progress updates stay forbidden, but a blocked sub-session must send ONE message to the coordinator at once: `BLOCKED: <blocker> | recommended default: <default> | what I continue with meanwhile`, keep working on what does not depend on it, and never wait silently or save a blocker for the final report. A question only in a sub-session chat is not a report. (2) After starting a sub-session the coordinator sets one status check a few minutes later reading only `status_bucket` and `post_turn_summary.needs_action`, scans blocked children at the start of every turn, and treats a session waiting for input as BLOCKED. Automatic updates cover completion and failure only.
Critical question: How to avoid a sub-session waiting silently for hours (a builder was blocked 14 seconds after start and the coordinator learned of it many minutes later).
Owner's answer: Asked for these changes in chat, 2026-12-17.
Basis: owner, explicit
Rationale / consequences: A BLOCKED message costs one small notification; silent waiting costs hours, and a blocked session never finishes, so no completion notification comes. Changed: coordinator.md (4.2, 4.5, 6), all-roles.md (4, 5), builder.md (7), qa.md, ux.md, architect.md, new-role.md (4).

### D-114: Off-site backup deferred; first production deploys may release without it (temporary deviation from D-052)
Status: accepted   Date: 2026-12-20
Amended by: D-116 (the trigger), D-141 (the manual copy of item 3 protects one user only)
Area: operations, backup
Decision: (1) The daily encrypted off-site backup to R2 or B2 (D-052, ADR 0008 layers 2 and 4) is deferred to a later version; there is no set-up card for it now. (2) For the FIRST production deploys the release step may run WITHOUT the off-site backup. This is opt-in: the Builder implements an environment flag `ALLOW_RELEASE_WITHOUT_BACKUP=true`, off by default; when set, the release step logs a warning and continues; without it, production refuses to release when no backup can be made. (3) Protection meanwhile: Neon 6-hour instant restore (ADR 0008 layer 3), plus the monthly manual in-app full-copy download (layer 1). (4) Temporary deviation from D-052 and ADR 0008 layers 2 and 4. Exit condition: the off-site backup (D-052) must exist and a restore from it must have passed BEFORE the first real file is imported (the first real import is the trigger, not a calendar date); the flag must then be removed from the production settings. (5) Unchanged: the restore-drill gate (D-050, TC-HOST-001 and TC-HOST-003) stays in force before any real file is imported, and NFR-BAK-01 stays the requirement for real data; it is not met until the exit condition is reached.
Critical question: Skip the off-site backup set-up for now (cost and effort of accounts, keys and a scheduler) while only synthetic data exists?
Owner's answer: Skip the off-site R2/B2 backup for now, no set-up card; defer it to a later version (confirmed directly to the coordinator in chat, 2026-12-20).
Basis: owner, explicit
Rationale / consequences: With no real data, an off-site copy protects nothing of value; the deviation is safe only while that stays true. Risk: real data entered before the exit condition would have only the 6-hour Neon window and manual downloads (R-018 does not apply until off-site copies exist; new risk R-029). Reversal cost is low: the code for layer 2 stays in the plan (F-08) and is switched on later without changing the full-copy format. QA: TC-BAK-001/005 (off-site) are not gate cases until the exit condition; TC-HOST-001/003 stay gates. Refines D-052; ADR 0008 amended; runbooks updated.

### D-115: Run-to-completion mode; the coordinator merges non-critical PRs
Status: accepted   Date: 2026-12-20
Area: harness, coordination
Decision: (1) For a milestone the owner assigns, the coordinator runs the tasks to the end under `guidelines/coordinator.md` section 8: definition of done, builder prompt for code, order and concurrency (at most 3 active builder sessions), stop thresholds and token budget, close-out in a new coordinator session per milestone. (2) The coordinator merges a PR itself only when it touches none of AUTH, RULES, HARNESS, its brief level is `No need to look`, and the required checks and FULL are green; every other PR waits for the owner, who gets one consolidated list. (3) This amends the ADR 0020 workflow line "nothing merges without the owner's approval" for non-critical PRs only; deploy stays with the owner.
Critical question: How to run a whole milestone without the owner approving every PR, and without letting critical changes through unseen?
Owner's answer: Accepted the proposals for a "done" definition, a code-task template, a merge rule, run order and concurrency, stop thresholds with token budget, and the close-out handoff (owner chat 2026-12-20: "accepted, do it"; the exact thresholds are the coordinator's proposal and the owner approved them as proposed).
Basis: owner, explicit
Rationale / consequences: Removes the per-PR wait for routine work while keeping a human on AUTH, RULES and HARNESS. Changed: coordinator.md (new section 8), builder.md (sections 1, 5), ADR 0020 section 6 (note). Risk: a mistaken "routine" classification; mitigated by the path list in `scripts/critical-paths.txt` and the author's duty to declare.

### D-116: Real data only by the owner in the app; backup checks do not delay the first real load
Status: accepted   Date: 2026-12-20
Area: operations, data
Decision: (1) No session ever receives or handles real data; sessions use synthetic data only. (2) The first real load is the owner's 2026 data up to about October, already classified, loaded by the owner inside the app once the import milestones allow; the owner keeps all the source files, so the load can be repeated. (3) Backup work (restore drill, off-site copy) is treated as not critical for that first load and must not delay the build. This amends D-114 item 4: the exit condition "the off-site backup exists and a restore passed BEFORE the first real file" is replaced by "owner-accepted risk for the first load, off-site backup and restore drill to be done soon after, before data that cannot be re-created from source files is added"; the flag `ALLOW_RELEASE_WITHOUT_BACKUP` stays until then. D-050's restore-drill gate is deferred to the same point.
Critical question: Should the backup checks block the first real data load?
Owner's answer: "All backup work comes later, after real transactions exist. The first step is loading 2026 through about October, already classified, and I always have the source files. I do not want to be held up by backup checks, it is not critical." (owner chat 2026-12-20, interpretation confirmed by acting on it)
Basis: owner, explicit
Rationale / consequences: Data of the first load is re-creatable from the owner's source files, so loss costs a re-import, not history. The deviation stays safe only while that holds: once the household enters data that exists nowhere else (manual edits, new months), the off-site backup and a passed restore drill are required. Risk: R-029 (updated). Touches D-114, D-050, ADR 0008 and F-08 gate wording; the architect aligns those documents in a follow-up.

### D-117: Human checkpoints: choose the recommended option; ask only at eight triggers; the owner's short reply approves a merge
Status: accepted   Date: 2026-12-20
Area: harness, coordination
Decision: (1) When a task has several implementation options, sessions pick their recommended option and continue, stating the choice in one line. (2) Sessions stop and ask the owner only for: an irreversible step; real data, money or permissions beyond the ask; external cost; options that change goal or scope; a contradiction of a recorded decision, the architecture docs or an explicit owner ask; weakening a safeguard; exposing or moving secrets or sending data to a new outside service; a PR touching AUTH, RULES or HARNESS (question goes in the PR). (3) When a thread asked the owner to merge a PR, the owner's short reply in that thread (for example "approved") is the approval: the session merges once required checks are green and does not ask again; with several waiting PRs and no name, it approves all green ones. Only the owner's own message counts. Documented in `guidelines/human-checkpoints.md`.
Critical question: Which questions deserve the owner's attention, given that the owner picks the recommended option about 95% of the time?
Owner's answer: Sessions should choose their own recommendation instead of asking, with limits; and a short "approved" in the thread should suffice to merge (owner chat 2026-12-20; the eight triggers are the agreed limits).
Basis: owner, explicit
Rationale / consequences: Removes per-choice interruptions while keeping a human on irreversible, costly, scope-changing and safety-weakening steps. Amends the per-PR wait of ADR 0020 section 6 and D-115 only in that a short owner reply in the thread counts as merge approval. Risk: a wrongly judged "safe" step; mitigated by "when in doubt whether something is safe, ask" and by the one-line statement of every choice.

### D-118: A charity category row can never carry the ma'aser flag (QR-11)
Status: accepted   Date: 2026-12-20
Area: charity, classification
Decision: A transaction in the charity category never carries the ma'aser flag. Any attempt to set it is refused with a message and nothing is stored: a rule whose target is the charity category with flag 1 cannot be saved, and a manual flag on a donation row is refused. No charity row in the database ever has the flag set.
Critical question: QR-11: when someone tries to flag a charity row, does the app refuse, or store the flag with no effect on the base?
Owner's answer: "There is no need to allow marking charity as part of ma'aser" (owner chat 2026-12-20; the coordinator restated it as "refuse, with a message, for both the rule and the manual path" and the owner then approved the task built on it).
Basis: owner, explicit
Rationale / consequences: Keeps D-003 and BR-03 true in the data itself: "donated" is the charity category and can never also enter the base, and no stored flag silently does nothing. TC-CHR-031 asserts the refusal (base stays 8,000.00, the message shows). The refusal is built in M3-02 (rules) and the manual flag action of M3-04; QA's QR-11 tag is closed.

### D-119: Charity widget big number includes the carried balance (M4 divergence accepted)
Status: accepted   Date: 2026-12-20
Area: charity, ux, dashboard
Decision: The big number of the dashboard charity widget is the running remaining including the balance carried from earlier periods (D-108: required + carried - donated), the same figure as the Charity page hero; the period-only remaining is shown as a smaller line under it. This is what M4 shipped (PR 113); `ux/screens/dashboard.md` is aligned to it.
Critical question: Keep the shipped widget, or change it back to the period-only figure the dashboard sketch showed?
Owner's answer: Approved the M4 divergences ("approve M4", owner chat 2026-12-20).
Basis: owner, explicit
Rationale / consequences: One headline meaning on both screens, so the two figures are never confused. No business rule changes; FR-CHR-04 and D-108 already define both figures.

### D-120: TC-PERF-004 runs on a 12-month seed (M4 divergence accepted)
Status: accepted   Date: 2026-12-20
Area: qa, performance
Decision: The performance case TC-PERF-004 (charity view on a large ledger) runs on a seed of 12 months, not the 5 years its case text names; the bound stays 3 seconds and is asserted on that seed.
Critical question: Accept the shorter seed that M4 shipped, or extend it to 5 years?
Owner's answer: Approved the M4 divergences ("approve M4", owner chat 2026-12-20).
Basis: owner, explicit
Rationale / consequences: Matches what CI runs today (PR 112). Risk: the running balance over many years is not timed; revisit if the charity view slows on real multi-year data. QA to align the data line of TC-PERF-004 in `qa/test-cases/audit-security-nfr.md` (left for a follow-up, outside this change).

### D-121: M2 builds Max first; Isracard is the next template; the others follow in M7 (Q-091)
Status: accepted   Date: 2026-12-20
Area: import, milestones
Decision: The first provider template (M2-03) and the provider rows of the M2 gate cases use Max. Isracard is the next template (M7-03, first in M7 because its sample exists); Discount, Poalei Agudat Israel and Cal follow in M7 as their samples arrive. This is what M2 already builds (the Max template only).
Critical question: Q-091: which provider does M2 build first, Max (sample structure documented) or Cal (the acceptance plan's earlier recommendation, no real structure)?
Owner's answer: "It does not matter which provider is built first; I will give you samples of all of them, you choose." (owner chat 2026-12-20, translated); the coordinator recorded the recommended default (Max, then Isracard) as the choice.
Basis: owner, explicit (choice delegated to the recommended default)
Rationale / consequences: Max has a documented sample structure, so the first template is real. The acceptance plan's M2 heading and scope note no longer name Cal as the first provider; the M2 and M7 slice files cite this entry.

### D-122: M8 (migration of the 2026 history) runs right after M3, before M5 and M7 (Q-092)
Status: accepted   Date: 2026-12-20
Amended by: D-137 (M10 comes before M5)
Area: milestones, migration
Decision: M8 starts as soon as M3 is closed and runs before M5 and M7. Its prerequisites are unchanged: M2-02, M2-05, M3-02, M3-07 and the owner's migration specification (M8-00). M8-05 (owner-run compatibility check) runs at M8 for the providers whose templates exist then (Max) and is re-run for each M7 provider when its template lands (acceptance plan M8 exit). M6 may still run in parallel.
Critical question: Q-092: should M8 run early, right after M3, so the household validates on real history sooner? (recommended default was: no, keep it after M4.)
Owner's answer: "I want to run everything as fast as possible once it is possible", and the history comes first (owner chat 2026-12-20, translated); restated by the coordinator as "M8 runs right after M3, before M5 and M7", which the owner then approved for recording.
Basis: owner, explicit
Rationale / consequences: Real-history surprises (R-004) are found before charts and the remaining providers. Changes the order in D-112 (M8 was "after the MVP, first in line"); `product/mvp.md` and the order note of `architecture/build-plan.md` are aligned in a follow-up by their owners. Updated: `milestones/README.md`, the M5, M7 and M8 slice files.

### D-123: The first real data is the legacy history through M8; provider files only after it (Q-093)
Status: accepted   Date: 2026-12-20
Area: operations, data, migration
Decision: (1) The first real data in the app is the owner's legacy 2026 history from the owner's spreadsheet, uploaded by the owner inside the app through the M8 migration. (2) Real provider files are imported only after that history is in and the owner has checked it (the M8 reconciliation). (3) Unchanged: no session or builder ever receives real data and nothing real enters the repository (D-116 item 1, M8 scope); the owner fills only the counts and structure of the migration specification (M8-00), never amounts or descriptions. (4) Backup condition: D-116 applies, not the original D-050 and D-114 wording. The legacy sheet is re-creatable from the owner's source, so the restore drill and the off-site backup do not gate the history upload; they must exist before data that cannot be re-created from source files is entered.
Critical question: Q-093: when may the first real file be uploaded? (recommended default was: after the F-08 restore drill passes and M3 is closed.)
Owner's answer: "Before I give you provider files, I first want to upload the history, so the history is saved and we see that everything is fine. I have a Google Sheets file with all the transactions and I want to upload it first; only then start giving new transactions." (owner chat 2026-12-20, translated)
Basis: owner, explicit
Rationale / consequences: The first real load arrives already classified, as the owner keeps it in the sheet, and later provider imports adopt migrated rows (M8-06) instead of duplicating them. Updated: the M2 and M8 slice files. The F-08 wording in `architecture/build-plan.md` is aligned with D-116 in the architect's follow-up.

### D-124: The code-area map follows the shipped M1 paths (Q-102)
Status: accepted   Date: 2026-12-20
Area: qa, test selection
Decision: `architecture/code-area-map.md` gets rows for the paths that shipped in M1 (`apps/server/src/query/dashboard.ts`, `apps/web/src/dashboard/**` = DASH, `apps/web/src/table/**` = XC), so changes there stop selecting FULL. The code is not moved.
Critical question: Q-102: align the map to the code, or the code to the map?
Owner's answer: "Q-102: yes, the decision is to add the paths to the map" (owner chat 2026-12-20, translated; the owner also accepted the proposed answers of Q-100 to Q-105).
Basis: owner, explicit
Rationale / consequences: Test selection becomes precise for those paths; until then they select FULL (safe, slow). The map change is a HARNESS change and is made in its own follow-up PR; the Q-102 row stays in `architecture/open-questions.md` marked decided until that PR merges.

### D-125: The opening charity balance is edited in the settings screen, audited (Q-104, architecture)
Status: accepted   Date: 2026-12-20
Area: charity, settings
Decision: The setting `opening_charity_balance_minor` (FR-CHR-10#4) gets an edit path on the settings screen as one more `setting.change` action, audited with the previous and the new value, in an M6 follow-up task. TC-CHR-021 gates it.
Critical question: Q-104 (architecture): which task adds the missing edit path for the opening charity balance?
Owner's answer: "Q-104: add it to the settings" (owner chat 2026-12-20, translated).
Basis: owner, explicit
Rationale / consequences: Closes a missing path, not a new rule (FR-CHR-10 already allows the manual opening balance). Code work, so it waits for a follow-up task after M2 and M3 merge; listed in the M4 and M6 slice files.

### D-126: Import templates stay in code for V1; the editor is a validator (Q-105, architecture)
Status: accepted   Date: 2026-12-20
Area: import, management
Decision: V1 keeps provider templates in code. The templates editor of M6-02 stays a validator and sample tester with no Save button and no `template.change` audit. A persistent template store may come in a later version, for example when a provider needs an owner-edited template.
Critical question: Q-105 (architecture): build a persistent template store with a `template.change` audit in V1, or keep templates in code?
Owner's answer: "I accept that they stay in code in the first version and the editor is used for checking only. In later versions we may want to change the templates so they are not in code; we will see." (owner chat 2026-12-20, translated)
Basis: owner, explicit
Rationale / consequences: The save half of FR-IMP-04 and FR-MGT-03 and of TC-IMP-057 is not a V1 gate; the M6 slice file records it. Revisit when M7 or a later version needs owner-edited templates.

### D-127: QA questions answered with the proposed defaults (Q-100, Q-101, Q-103, Q-104 QA, Q-105 QA)
Status: accepted   Date: 2026-12-20
Area: qa
Decision: (1) Q-100: `deriveTypeAndRefund` gets its own case, TC-MONEY-007 (unit, vector table of the `data-model.md` section 3 rows). (2) Q-101: TC-E2E-010 keeps the range 2026-01-15..2026-02-15 and expects 120.00 for Cal AND flag yes. (3) Q-103: the 16-minute re-confirmation steps of TC-E2E-012 (extra percentage) and TC-E2E-020 (full copy) leave the journeys and are covered by the server-level case TC-AUTH-005 with a fake clock; no clock hook enters the e2e stack. (4) Q-104 (QA): before M6 is accepted, TC-E2E-016 (with TC-MGT-006) is automated and the pseudo-locale walk is extended to the categories, templates and users screens; TC-E2E-020, the I18N cases beyond the walk and the 20-case English smoke subset move to the final acceptance report. (5) Q-105 (QA): TC-CHR-035 stays a level E case in `charity.md` and is listed in `journeys.md`; TC-CHR-030 and TC-CHR-031 are built at M3 (M3-04, M3-02; 031 asserts the refusal of D-118); TC-CHR-021 at M6 once the opening balance has its edit path (D-125).
Critical question: The five QA questions found at the M1, M4 and M6 closes.
Owner's answer: "Questions Q-100 to Q-105: I accept the proposed answers in the file", then per question: "Q-100 add a case; Q-101 fix the test to 120; Q-103 move it to a server test with a fake clock; Q-104 complete the two small ones now and leave the rest to the final acceptance; Q-105 as proposed" (owner chat 2026-12-20, translated).
Basis: owner, explicit
Rationale / consequences: Case texts updated in `qa/test-cases/` (TC-MONEY-007 new; TC-E2E-010, 012, 020 and TC-AUTH-005; journeys list), the M6 gate notes in `qa/acceptance-plan.md`. Follow-ups outside this change: list TC-MONEY-007 in `scripts/select-tests/automated-cases.txt` once the open PR that edits that file merges; the test code for TC-E2E-010 (range and 120.00), TC-AUTH-005 and TC-MONEY-007. The IDs Q-104 and Q-105 exist in both the architecture and the QA files; the file is named with each.

### D-128: Overlapping filters and search and sort behave as built in M1 (QR-21, QR-22)
Status: accepted   Date: 2026-12-20
Area: dashboard, cross-cutting
Decision: QR-21: classification status and category state are separate filters (D-110), so a row is never listed under two status values; several values of one filter combine with OR, different filters combine with AND; totals are the sums of the visible rows, with income, net expenses and net shown separately and internal transfers excluded. QR-22: text filters are "contains", case-insensitive; the typed text is trimmed at both ends and an empty text filters nothing; inner spaces are matched as typed (until the ADR 0013 normalization of M2 fills `description_norm`); text sorts case-insensitively under the ICU root collation; empty values sort last in both directions; equal values keep the view's tie-break, always ascending and ending in a unique column (ledger: date, then ID).
Critical question: QR-21 (how overlapping filter values behave and what the total sums) and QR-22 (case, whitespace, empty values and tie order in search and sort).
Owner's answer: "Yes, I approve what was built in M1" (owner chat 2026-12-20, translated, answering the coordinator's question on QR-21 and QR-22).
Basis: owner, explicit
Rationale / consequences: The M1 code (query builder and ledger registry) and the cases TC-DASH-010, 014, 015 and TC-XC-001 already describe this behavior; their [QR-21]/[QR-22] marks are removed and the acceptance plan's M1 entry line updated.

### D-129: Legacy sheet direction comes only from the expense/income column
Status: accepted   Date: 2026-12-20
Area: import, migration
Decision: In the legacy data sheet every amount is positive, and the direction of a row (debit or credit) is determined ONLY by its expense/income column: "expense" = debit, "income" = credit. The direction is never inferred from the amount's sign, the category or the description. There is no separate refund marker, so a refund appears in the sheet as an "income" row and migrates as a credit. This supersedes the sentence of D-084 saying that the sheet's refunds are negative amounts on expense rows; the rest of D-084 (what the sheet's totals include) stands.
Critical question: How does the legacy sheet show whether a row is a debit or a credit, and how does a refund appear?
Owner's answer: "In the existing transactions sheet all amounts are positive, and whether it is a credit or a debit depends on a column where it says expense or income"; "Not by the category or the description, only by the expense or income column. Mandatory."; then "Yes, add it" to recording this as a new decision (owner chat 2026-12-20, translated).
Basis: owner, explicit
Rationale / consequences: `architecture/migration-spec.md` section 2.1 states the rule; the legacy reader of M8 maps direction from that column alone. Section 5's split of a credit row into income or refund by category kind sets only the type and refund indicator, never the direction. FR-MIG-01, FR-MIG-02.

### D-130: The four migration-spec assumptions confirmed (sheet columns A to I, no stored percentage, unique id not kept, whole amounts are a label)
Status: accepted   Date: 2026-12-21
Area: migration
Decision: (1) The legacy data tab has columns A to I: the eight columns the legacy code writes (A to H) and column I, "notes", typed by hand; I is imported into the app's `notes` field. No other columns, formulas or rows outside A to I are expected. (2) No extra percentage is stored anywhere in the sheet; the owner sets the extra percentage once in the app's settings before comparing the charity figures. (3) The legacy unique id is not kept: it is not migrated to any field, `notes` included. If it is wanted later, a re-run does not add it to rows that already exist; the whole migration batch has to be undone and run again. (4) An amount shown without agorot marks a row typed by hand. This is a label in the migration report only: the amount is read the same way, so no number changes.
Critical question: The four items marked [ASSUMED, owner to confirm] in `architecture/migration-spec.md` (M8-00).
Owner's answer: "1 to 8 approved" (owner chat 2026-12-21, translated, answering the coordinator's numbered list of eight decisions with a recommendation each; items 1 to 4 are this entry).
Basis: owner, explicit
Rationale / consequences: `architecture/migration-spec.md` sections 2, 2.1 and 12 no longer carry [ASSUMED] marks. The M8 legacy reader expects nine columns; the owner's sample of 2026-12-20 and the fixture `qa/fixtures/legacy-sheet-real.csv` already have the notes column. FR-MIG-01, FR-MIG-02.

### D-131: Restore switches off only the guard triggers, for the restore transaction only
Status: accepted   Date: 2026-12-21
Area: operations, backup
Decision: During a restore (PR 145) the guard triggers that check changes to categories, rules and transactions are off for the restore transaction only; constraints and foreign keys stay on, and the guards are back on when the transaction ends. The behaviour was checked by hand on PostgreSQL 16 with a non-superuser owner, not on Neon. The real restore drill into a throwaway Neon project (D-116) is done by the owner and must pass before the app holds data that exists nowhere else.
Critical question: Keep the guard triggers off during restore only, with constraints and foreign keys on?
Owner's answer: "1 to 8 approved" (owner chat 2026-12-21, translated; item 5).
Basis: owner, explicit
Rationale / consequences: `runbooks/restore.md` states the behaviour and the open drill. The drill stays an owner-input gate (D-116); no code change.

### D-132: A new rule's default place is right after the system rules
Status: accepted   Date: 2026-12-21
Area: rules, ux
Decision: When a rule is added in the rules screen, the default place is right after the "bit" and "paybox" system rules of its list (as built in PR 153), not the top of the list. The other places stay offered (top, end, a number). A new rule therefore does not win over the payment-app rules unless the owner moves it above them and confirms the level 2 dialog for moving a system rule. This changes the default of UXD-12; the rest of UXD-12 (ask where, with a preview) stands.
Critical question: Keep PR 153's default (after the system rules) and update the spec, or move the default to the top as the spec said?
Owner's answer: "1 to 8 approved" (owner chat 2026-12-21, translated; item 6).
Basis: owner, explicit
Rationale / consequences: Updated: `ux/ux-overview.md` (UXD-12), `ux/screens/rules.md`, `ux/information-architecture.md`, `ux/screens/transactions.md`. Classification and matching are unchanged; only the default of the place picker. The "rule from a row" dialog of the work queue (PR 151) uses the same default since 2026-12-21: an empty position places the rule right after the system rules.

### D-133: "Approve while classifying" is remembered per browser
Status: accepted   Date: 2026-12-21
Area: ux, classification workflow
Decision: The work queue switch "approve while classifying" (D-109) is kept in the browser (local storage, PR 151), not on the server. In another browser, or after the browser's data is cleared, it is back to its default, on. Revisit if the household uses several browsers and the reset gets in the way.
Critical question: Keep the switch in the browser, or store it per user on the server as the UX file said?
Owner's answer: "1 to 8 approved" (owner chat 2026-12-21, translated; item 7).
Basis: owner, explicit
Rationale / consequences: `ux/screens/work-queue.md` section 3 updated. No code change.

### D-134: The M4 exploratory session runs in production, on an invented file, before real data
Status: accepted   Date: 2026-12-21
Area: qa, charity
Decision: The 60-minute M4 exploratory session (D-099, acceptance plan section 3) runs in production while production holds no real data, because V1 has no staging copy (D-060). It uses an invented file that the coordinator prepares, and the import of that file is undone at the end of the session. The audit trail and import history keep a record of the session. The owner runs it and notes the findings in a few lines; the coordinator turns them into cases or defects.
Critical question: Where to run the M4 exploratory session, given there is no staging copy?
Owner's answer: "1 to 8 approved" (owner chat 2026-12-21, translated; item 8).
Basis: owner, explicit
Rationale / consequences: `qa/acceptance-plan.md` section 3 and `milestones/M4-charity.md` record where it runs. The session must happen before the first real data enters production (D-123); after that, a session needs another place.

### D-135: Docs hold translation keys plus English, never Hebrew UI text
Status: accepted   Date: 2026-12-21
Area: docs, ux, i18n
Decision: Docs do not contain Hebrew screen text. A label or message is written as its translation key plus the English meaning. The Hebrew text lives only in the locale files: `he.json` for keys the app uses, and `he.spec.json` (with `en.spec.json`) for keys that exist only in a screen spec until the screen is built. Rules: `guidelines/english-only.md` section 5.
Critical question: Keep Hebrew labels in the UX docs (each edit needing the `hebrew-approved` label), or move all Hebrew to the locale files?
Owner's answer: "switch to keys" (owner chat 2026-12-21 09:43 UTC, translated).
Basis: owner, explicit
Rationale / consequences: One place for Hebrew wording, no per-PR approval for doc edits, and the docs are readable in English. `docs/ux/**`, the PRD and the traceability file were converted in one PR; the glossary, test cases, fixtures and style mockups stay exempt (D-087, D-103, D-105). PR 157 (D-132 wording) is folded into this change.

### D-136: Many users, one separate data set each, enforced by the database
Status: accepted   Date: 2026-12-22
Amended by: D-140 (the two stages of opening cflow to others)
Area: product, privacy, architecture
Supersedes: D-013 (the shared household view). Amends: D-051 (two accounts).
Decision: Every user has their own data set: accounts, transactions, categories, rules, settings, imports and history. No user sees another user's data. All users share one database and one app; every ledger row carries its owner, and PostgreSQL row-level security refuses other owners' rows (ADR 0023). An operator invites people. Sharing a data set with another person is a later feature and the design leaves room for it. The current goal's "one family only" and the multi-tenant non-goal are removed.
Critical question: Carry out the proposal of the research document "cflow: architecture for many users"?
Owner's answer: "Carry out the architecture proposal" (owner chat 2026-12-22, translated).
Basis: owner, explicit
Rationale / consequences: `product/goal.md`, `product/PRD.md` (NFR-PRIV-01, NFR-AUTH-01, NFR-EXT-01), ADR 0023, milestone `milestones/M10-user-isolation.md`. Transaction ids keep formula v1, so nothing is re-keyed.

### D-137: The isolation work comes before M5
Status: accepted   Date: 2026-12-22
Area: planning
Decision: M10 (user isolation) is built before M5 (effective date, charts, cash flow), because each new screen adds queries that would have to be converted. M5 follows it in its own thread. This amends the order of D-122.
Critical question: Do the isolation work before M5?
Owner's answer: "Carry out the architecture proposal; when it is done, if possible, continue M5 in a separate thread" (owner chat 2026-12-22, translated).
Basis: owner, explicit
Rationale / consequences: `milestones/README.md` (order), `coordination/status.md`.

### D-138: One user for now; the release never decides about the second user by itself
Status: accepted   Date: 2026-12-22
Amended by: D-143 (the second current user is deleted, and their name does not stay)
Area: product, operations
Decision: The two-user set-up ends. The owner wants to be the only user for now. All existing ledger data goes to one main user that the owner names in the release settings. When other active users exist, the release refuses to run until the owner also says what happens to them: `deactivate` (they can no longer sign in) or `empty-ledger` (they keep their sign-in and start with an empty data set). In both cases their name stays on the changes they made.
Critical question: What happens to the second current user?
Owner's answer: One user for now, for simplicity, with one data set per user and sharing by e-mail as a later possibility (voice call 2026-12-22, recorded by the coordinator, not a literal quote).
Basis: owner, as recorded by the coordinator; the final choice is the setting that the owner enters at the release
Rationale / consequences: `operations/runbook.md` (release settings). The recommended value for the owner's stated wish is `deactivate`; a deactivated user can be invited again later.

### D-139: Charity tracking is a choice for new users
Status: accepted   Date: 2026-12-22
Amended by: D-147 (no extra percentage for a new user; the balance runs from the beginning), D-149 (the flag is hidden while tracking is off)
Area: charity, settings
Decision: A new user is asked at the start whether to track ma'aser, and it stays off unless they want it. The existing user's settings do not change: tracking on, with the same extra percentage and opening balance. Switching it off hides the charity screens and figures; it changes no transaction, flag or figure, so switching it on again shows the same numbers.
Critical question: Should new users get the charity tracking by default?
Owner's answer: Included in "carry out the architecture proposal" (owner chat 2026-12-22, translated), whose recommendation this is.
Basis: owner, approval of 2026-12-22
Rationale / consequences: a new setting `charity_tracking`; the calculation of `FR-CHR-*` is untouched.

### D-140: Two stages: friends and family first, a market product is studied in parallel
Status: accepted   Date: 2026-12-22 (recorded 2026-12-24)
Area: product
Amends: D-136.
Decision: Stage one: family and friends get cflow free of charge, by invitation, to try it and give feedback, with a proper user statement and not as a business. Stage two, studied in parallel and not built now: what cflow needs to be a product on the regular market. Open sign-up, billing and a public product are therefore Later, not non-goals.
Critical question: What is the direction after the household?
Owner's answer: To start thinking of the product in the direction of delivery to market; first "give it to family, friends" with a proper user statement, "not in a business sense", and in parallel check in depth what is required for a product on the regular market (voice call 2026-12-22, transcript, shortened and translated).
Basis: owner, explicit
Rationale / consequences: corrects `product/goal.md`, which listed a public product as a non-goal and credited D-136 with it. `product/PRD.md` section 3.2.

### D-141: The first person other than the owner is invited only after the owner's own check
Status: accepted   Date: 2026-12-24
Area: product, operations, privacy
Amends: D-114 (item 3), D-116.
Decision: Nobody except the owner is invited before the owner has checked and said so. The list the owner checks is in the runbook section 5: off-site backup on, a restore drill passed on Neon, a one-page incident plan, a lawyer's check. The monthly full-copy download that D-114 and D-116 rely on holds only the data of the user who downloads it since M10, so it protects everyone only while there is one user.
Critical question: What must exist before the first invitation? (proposed: the four items above)
Owner's answer: "Only after a check of mine" (owner chat 2026-12-24, translated).
Basis: owner, explicit, for the rule. The reading that the owner's personal go-ahead is the gate, and the four proposed items are the list to check, was put to the owner the same day and confirmed ("You understood excellently", translated).
Rationale / consequences: The application does not enforce this: the invite screen works for the operator from the release on. NFR-HOST-01, runbook sections 1, 5 and 6, R-029, R-030, R-031, `milestones/M10-user-isolation.md`.

### D-142: Deleting a user erases their history too, for good
Status: accepted   Date: 2026-12-24
Area: privacy, audit
Amends: ADR 0009 (retention of the audit trail).
Decision: The operator can delete a user with an operator command. It removes every row of that user's data set, the audit trail included, and cannot be undone without a copy. Where the history of another user names the deleted user as the author of a change, an empty row stays, without name, e-mail or Google id. This is the only way an audit entry ever disappears; the application itself still cannot change or delete one.
Critical question: Does deleting a user also erase their change history for good?
Owner's answer: "Of course" (owner chat 2026-12-24, translated).
Basis: owner, explicit
Rationale / consequences: NFR-BAK-02 (new), the exception in NFR-AUD-01, ADR 0009, ADR 0023, runbook section 9, TC-BAK-008. Copies made earlier still hold the data: off-site backups for up to 12 months by ADR 0008, downloads until someone deletes them.

### D-143: The second current user is deleted at the M10 release
Status: accepted   Date: 2026-12-24
Area: product, operations
Amends: D-138.
Decision: The second user who exists today is deleted, not only deactivated. All shared data stays with the owner. The release runs with `OTHER_USERS=deactivate`, and after the owner has checked the numbers, the delete command of D-142 removes the user (runbook section 8, "After"). Their name no longer stays on the changes they once made: the history then reads "Deleted user".
Critical question: The second current user at the release: deactivate, or an empty data set of their own?
Owner's answer: "The existing second user will be deleted" (owner chat 2026-12-24, translated). On the call of 2026-12-22 the owner had already asked to remove the two-user set-up, "also from the main one", so that there is one user for now (transcript, translated).
Basis: owner, explicit; "permanently deleted at the release, the shared data stays with you" was put to the owner the same day and confirmed. Two steps instead of one is the session's choice: the check of the numbers comes before the step that cannot be undone.
Rationale / consequences: The research document of 2026-12-22 recommended an empty data set of their own; the owner's words decide otherwise. No code change is needed. Tried on 2026-12-24 on PostgreSQL 16 with invented data and the code of PRs 188 and 191 together: every ledger row of the main user stayed equal, and no name, e-mail, Google id or session of the second user was left. Not tried on Neon.

### D-144: The off-site backup runs in a process separate from the web server
Status: accepted   Date: 2026-12-24
Area: architecture, backup, security
Amends: ADR 0008 (layer 2), ADR 0023 (its open point).
Decision: The job that reads every user's rows does not run in the web server, and the web server's process does not get the login of `cflow_backup`. Until that is built, `BACKUP_DATABASE_URL` is not set in production.
Critical question: Run the off-site backup separately from the web server, or accept that the server can reach everyone's rows?
Owner's answer: "True", to "the off-site backup will run separately from the server" (owner chat 2026-12-24, translated).
Basis: owner, explicit
Rationale / consequences: A flaw in the web server then does not reach every user's rows through that login. It needs code and one more service at the host before the off-site backup is switched on (ADR 0008, amendment of 2026-12-24).

### D-145: 30 provider files in ten minutes for each user
Status: accepted   Date: 2026-12-24
Area: import, limits
Decision: A user may upload 30 provider files in ten minutes instead of 10, because the first load of one year is 12 files for each card.
Critical question: 30 files in ten minutes instead of 10?
Owner's answer: "I accept" (owner chat 2026-12-24, translated).
Basis: owner, explicit
Rationale / consequences: The number changes together with the code when the fix branches of the M10 review are joined; until then NFR-SEC-03, ADR 0022 and TC-SEC-011 still say 10.

### D-146: Four digits in a nickname stay allowed
Status: accepted   Date: 2026-12-24
Area: accounts, privacy
Decision: The nickname of an account or card may hold four digits, for example the last four of a card. A longer number that looks like a card or account number is still refused. No masking is added now.
Critical question: Refuse a nickname with four digits too, unless they look like a year?
Owner's answer: "No need to mask for now" (owner chat 2026-12-24, translated; one word of the message had a typing mistake).
Basis: owner, explicit; the reading "four digits stay allowed" was put to the owner the same day and confirmed.
Rationale / consequences: FR-MGT-07; no code change.

### D-147: A new user has no extra percentage, and the charity balance runs from the beginning
Status: accepted   Date: 2026-12-24
Area: charity, settings
Amends: D-139, D-002 (the default of the extra percentage).
Decision: (1) A new user who tracks ma'aser starts with the 10% only; the extra percentage is 0 until they add it in the settings. The existing user's extra percentage does not change. (2) The running balance counts from the first transaction of the ledger, also when the tracking is switched on later. A setting for another starting point may come later if it is needed; it is not built now.
Critical question: Does a new user start with the extra 10%? When tracking is switched on late, where does the balance start?
Owner's answer: "The default is without an addition above the ma'aser. It is only an option." and "For now from the beginning. Later, if needed, we may allow it by a setting." (owner chat 2026-12-24, translated).
Basis: owner, explicit
Rationale / consequences: FR-CHR-03, FR-CHR-10, FR-SET-07. Which income counts when tracking is switched on late: D-149.

### D-148: Everyone who is invited has Google 2-Step Verification on
Status: accepted   Date: 2026-12-24
Area: sign-in, privacy
Amends: D-051 (which asked it of the two household accounts).
Decision: The owner asks every person, before inviting them, to turn on 2-Step Verification in their own Google account. It is turned on once, in Google and not in cflow; it is not an extra step at each sign-in to cflow. The operator's account has it too.
Critical question: Require two-step sign-in of everyone who is invited? (explained first: it is set once in the Google account before the invitation, and cflow cannot check it)
Owner's answer: "Yes, require it" (owner chat 2026-12-24, translated).
Basis: owner, explicit
Rationale / consequences: cflow cannot check that it is on, so it is a line on the owner's own list and not a rule of the application. NFR-AUTH-01, runbook sections 4, 5 and 6. It ends the narrowing to the operator only, which came in with D-136 without a decision.

### D-149: Without charity tracking the ma'aser flag is hidden, and all income counts underneath
Status: accepted   Date: 2026-12-24
Area: charity
Amends: D-139.
Decision: For a user who does not track charity the ma'aser flag is not shown. Underneath, all their income counts as belonging to ma'aser, so when they switch the tracking on, all income, the historical too, is relevant to ma'aser by default.
Critical question: Hide the ma'aser flag while tracking is off?
Owner's answer: "Only hide the flag, but behind the scenes all income 'belongs to ma'aser', so that if the user turns the switch on, by default all income, the historical too, is relevant to ma'aser" (owner chat 2026-12-24, translated).
Basis: owner, explicit
Rationale / consequences: Built with the charity fixes of the M10 review (PR 197), which also hold the exact behavior and its requirement text.
