# Migration specification (skeleton)
Status: accepted
Date: 2026-12-17
Owner: software architect

Skeleton of the 2026 migration specification (PRD FR-MIG-01..07, D-011, D-034, D-048, D-049, D-057; Q-041, Q-058). It fixes the structure, the mapping rules and the checks; items marked **[OWNER]** can only be answered from the real legacy sheet by the owner and must be filled in (counts and descriptions of structure only, never real rows) before milestone M8 starts. All examples are invented.

## 1. Principles
1. The owner loads the legacy data through an in-app admin upload (ADR 0017); real data never enters the repository, documents or builder sessions. Builders work from invented fixtures that copy the STRUCTURE the owner describes here.
2. Migration is the import pipeline with kind `migration`: same parsing, same ID functions (ADR 0013), same audit, one batch per run, visible in the import history, undoable as a whole (with the warning listing the approved rows; every classified migrated row is approved, so the confirmation is typed, not a single click).
3. Migration transfers data as it is (D-048, FR-MIG-01): no reclassification, no refund/income verdicts, nothing dropped or merged.
4. Only 2026 is migrated (D-011). Rows dated outside 2026 are not imported; they are counted and listed by month in the report.

## 2. Inputs
The owner exports the legacy workbook and uploads the parts in the admin screen (.xlsx, or .csv per sheet). Nothing is stored (ADR 0006).
| Input | Content | Notes |
|---|---|---|
| Data sheet | one row per transaction; columns and formats in section 2.1 (owner description of 2026-12-20) **[OWNER: one sheet or one per provider; header rows above the column labels, if any]** | structure inventory goes in section 9 |
| Expense rules | keyword, sub category, flag, in order (about 300) | FR-MIG-03 |
| Income rules | same (few) | FR-MIG-03 |
| Mapping | sub category to parent category (about 19 parents) | FR-MIG-03 |
| Settings | extra percentage and others, if kept in the sheet **[OWNER]** | compared with the app's settings, not imported silently |

### 2.1 Data sheet structure (owner description of 2026-12-20)
The owner described the data sheet in chat with the column labels and five sample rows; the labels are Hebrew in the sheet and are given here in English (the exact labels are in the fixture `qa/fixtures/legacy-sheet-real.csv`, whose rows are invented). About 1,600 rows.
| Column (in sheet order) | Content seen | Maps to (section 4) |
|---|---|---|
| unique id | empty on many rows (the owner says not every row has one); a filled id has the form `PROVIDER_yyyy-mm-dd_<reference>`: an upper-case provider tag, the date, and the provider's reference number (a long digit string; invented example `CAL_2026-03-03_12345678`) **[OWNER: whether it must be kept]** | not used for the ID (ADR 0013); a possible hint for the adoption step (ADR 0021), since its reference may equal a provider file's reference; may go to `notes` if the owner wants it kept |
| date | `dd/mm/yyyy` | `original_date` **[OWNER: for card rows, purchase or billing date; installments]** |
| amount | shekel sign then the amount, POSITIVE for both expenses and income; two decimals or none (for example a whole salary amount) **[OWNER: number with a currency format or text]** | `amount_minor` |
| description | merchant or payer text | `description` |
| source | a free label for the card or account: card company plus card product plus last four digits, a bank's short name, or "American Express" | account mapping (section 3); "American Express" rows are the dropped provider (D-083) |
| category | the sub category name (for example shopping, charity, insurance and health, a salary line) | `category_id` |
| expense/income | the word "expense" or "income"; the ONLY source of the direction (owner, 2026-12-20, mandatory) | direction: expense = debit, income = credit; never from sign, category or description |
| relevant for ma'aser | "yes" or empty | `maaser_flag` |
| notes | free text, empty in the sample | `notes` |
Seen in the sample: a 2025 row (reported, not imported, D-011), an American Express row, card rows labelled with the last four digits, and an income row from the bank with the ma'aser flag. **Direction rule (owner, 2026-12-20, mandatory):** the direction of every legacy row is taken ONLY from the expense/income column: "expense" = debit, "income" = credit. It is never inferred from the amount's sign, the category or the description. Every amount is positive and there is no separate refund marker, so a refund in the sheet is an "income" row and migrates as a credit. This differs from the refund wording recorded in D-084 ("negative amounts on expense rows"), which does not match the sheet as the owner now describes it; the decision log needs a follow-up entry. Section 5's split of a credit into income or refund by category kind sets only the type and refund indicator, never the direction.

## 3. Account mapping step
Before any row is read the admin screen lists the distinct card/account identifiers found in the data sheet and asks the owner to map each to an account: provider, display name, new or existing account key (ADR 0013). The mapping is shown with row counts per identifier and must be complete (a row with an unmapped identifier is unparseable, reported by row number). Account keys, once chosen, never change (IDs depend on them). **[OWNER]** how many cards and accounts exist and what the sheet shows as identifier (last digits only?).

## 4. Field mapping
| Legacy field | cflow field | Rule |
|---|---|---|
| date | `original_date` | parsed with the sheet's format **[OWNER: format; for cards purchase date or billing date? installment rows?]**; date-only |
| description | `description`, `description_norm` | stored as in the sheet (control characters removed); `description_norm` by the shared function; used for the ID |
| amount | `amount_minor`, `direction` | see section 5; never rounded: an amount with more than two decimals is unparseable (`amount_precision`) |
| card/account identifier | `account_id` | through the account mapping |
| category and sub category | `category_id` | by name against the migrated category list; the mapping sheet creates the parents; a sub category missing from the mapping is reported; unknown names are NOT created silently |
| ma'aser flag | `maaser_flag` | as in the sheet |
| notes | `notes` | as in the sheet |
| (none) | `classification_source` = `migrated`; `identity_status` = `legacy`; `import_batch` = the migration batch; `provider_ref` empty; `effective_date` empty | |
| (none) | `approval_state` | classified rows approved, unclassified rows unapproved (D-034, FR-APR-07) |

## 5. How refunds, internal transfers, income and unclassified rows map (Q-041)
The direction of every legacy row must be known from the sheet; type and refund indicator then follow the single domain function (data model section 3): a debit is an expense; a credit lands in income (income) or in an expense-side category (refund) according to the KIND of the category the row already has in the sheet.
Decision table the owner fills in, one answer per row type **[OWNER]**:
| Legacy row type | How the sheet shows it (check one) | Maps to |
|---|---|---|
| Ordinary expense | positive amount in an expense sheet/column; or negative amount; or debit column | direction debit, type expense |
| Income (salary, interest) | positive amount in an income list; or credit column; or a sign | direction credit, type income, category of kind income |
| Refund/credit of an expense | negative amount in the expense list; or an income row with an expense category; or a credit column | direction credit, category expense-side, type expense with refund indicator (never income) |
| Internal transfer | a row in category "internal transfer", amount sign **[OWNER]** | its direction as shown; category kind `transfer`; excluded from totals |
| Card-bill debit in the bank sheet | a row in "internal transfer" | as above |
| Legacy row of the dropped American Express provider | any row whose provider label is American Express | migrated as history under the `history_only` provider `amex` (data model, D-083): no template, no future import |
| Zero amount | amount 0 in any column | stored like any other row (D-088): direction as shown in the sheet (a zero without a sign takes the direction of a positive amount, ADR 0017 stage 3), counted, no effect on totals; listed in the report as an informational "zero amount" line |
| Unclassified | category "unclassified" or empty | `unclassified`, unapproved |
| Installment | description or column with "n of N" **[OWNER]**, date used (purchase or billing) **[OWNER]** | no installment fields (the sheet lacks them); handled later by adoption (ADR 0013, 0019) |
Checks the owner answers about the sheet (plain language): (1) Are refunds in the sheet negative expenses, or income rows? (2) Are internal transfers rows in the sheet, in both directions? (3) Do the sheet's monthly category totals include internal transfers and unclassified rows? (4) Which date does the sheet use for card purchases and installments? (5) Are descriptions edited by hand or changed by the old script (prefix, trimmed, lower-cased)? (6) Is the card identifier the last four digits? (7) Are there rows outside 2026?
Invented illustration (not real data): `2026-03-05 | SUPER SHOP TLV | 123.50 | card-a | Groceries/Supermarket | flag no | note empty` becomes direction debit, type expense, amount 12350, category Supermarket, approved; `2026-03-09 | SUPER SHOP TLV | -23.50 | card-a | Groceries/Supermarket` (a credit shown as a negative expense) becomes direction credit, type expense, refund indicator set, amount 2350, approved.

## 6. IDs and duplicates inside the sheet
IDs come from the shared functions with the account key, original date, direction, amount, normalized description and no extras; identical legacy rows get occurrence numbers 1..n in sheet order; the second run of the migration adds nothing (FR-MIG-05). Fixed-input test: a legacy row and the matching provider-file row with the same attributes produce the identical ID (FR-MIG-04). Legacy rows start as `identity_status = legacy`; matching and adoption are ADR 0021.

## 7. Rules and mapping migration
Expense and income rules and the sub-to-parent mapping are loaded as editable data in their current order (FR-MIG-03). Clean-up with a report: exact duplicate rules (same list, keyword, target, flag) and the empty-keyword rule are removed and listed. Matching in the app uses the shared normalization, so a few legacy rules may behave differently on exotic text; the acceptance test classifies a set of invented descriptions with the migrated rules and compares to the sheet's results for non-removed rules. The seeded "bit" and "paybox" system rules match WHOLE WORDS (owner decision): a legacy rule whose keyword is exactly `bit` or `paybox` is treated as a duplicate of the system rule and removed with a report line (owner decision D-062: whole-word matching; the replacement itself is Q-074, because a legacy substring rule would also have caught words such as "orbit"). Rules never touch migrated approved rows (FR-APR-03); unapproved migrated rows keep their sheet classification until the user re-applies rules.

## 8. Reconciliation report (FR-MIG-02)
Computed at migration time from the sheet and from the migrated rows, on the ORIGINAL-date basis, exact (no rounding), stored in the migration batch `report` as aggregates only (no descriptions, no file content) so it stays reproducible after later re-parenting or category cancellation (ADR 0018):
1. Per sub category and calendar month: source total, migrated total, difference (zero or listed). Totals are signed effects (refunds negative, ADR 0015).
2. Separate section "internal transfers": per month, count and total, outside the category totals.
3. Separate section "refunds": per month, count and total, in addition to their effect on the net totals.
4. A line for unclassified rows (count and total per month).
5. Counts: rows read, imported, skipped outside 2026 (by month), unparseable (row number and reason code), per account.
6. Rules and mapping: loaded, removed (each listed), differing classifications in the acceptance sample.
The report shows both views the sheet may have used (with and without internal transfers) so the owner can match whichever the sheet used.

## 9. Owner-run compatibility check (FR-MIG-07)
Before acceptance, for each provider with a real export: the owner uploads a small export for a period the sheet also covers; the dry run (ADR 0021 section 6) reports counts matched by ID, class A, class B, ambiguous, new in the export, missing from the export. Pass means ambiguous = 0 and missing = 0; "pass, adoption needed" is allowed. Only pass/fail and counts are recorded. Providers without samples are skipped and listed (Q-007). Installments are checked explicitly with one month containing an installment deal.

## 10. Re-run, undo, history
Re-run: same rows give the same IDs and are skipped; a changed sheet adds only rows with new IDs and never updates existing rows (the report counts rows whose attributes differ from the stored ones). The batch appears in the import history as `migration`, shows its counts and report, and can be undone as a whole after a typed confirmation that lists how many rows are approved. Adopted rows (ADR 0021) are not undone with a later file batch.

## 11. Acceptance checklist (owner)
1. Account mapping complete; counts per account match the sheet.
2. Row count and date range match (FR-MIG-01).
3. Reconciliation shows zero differences, or each difference is explained (FR-MIG-02).
4. Internal transfers and refunds sections match the sheet with and without them.
5. Rules and mapping report reviewed; classification sample matches.
6. Compatibility check passes for each provider with a sample.
7. A backup was taken before the migration (automatic) and the restore drill had passed (D-050).

## 12. Questions and decisions
Owner input still needed from the real sheet: only the [OWNER] blanks above (counts and structure, never real rows). The Q-041 questions are answered (D-084). Decided (no owner question needed): rows dated outside 2026 are reported and not imported (D-011); the migration batch appears in the import history and can be undone as a whole (FR-IMP-10, FR-IMP-13); the legacy "bit"/"paybox" rules are replaced by the whole-word system rule (D-081, D-082); legacy rows of the dropped provider are migrated as history (D-083). Q-058 is answered by sections 2, 10 and these decisions.

## Changelog
- 2026-12-16: Initial skeleton (architect), from QA finding QR-26 and the coordinator's request.
- 2026-12-17: Zero-amount legacy rows are stored like any row (D-088).
- 2026-12-17: Section 12 updated: Q-041, Q-074 and Q-077 are answered or decided (D-084, D-081, D-082, D-011); only the owner blanks remain.
- 2026-12-20: Section 2.1 added: the data sheet's columns and formats from the owner's description; the remaining [OWNER] blanks are unchanged.
- 2026-12-20: Section 2.1: the owner confirmed the direction column and gave the form of a filled unique id.
- 2026-12-20: Section 2.1: mandatory direction rule (only the expense/income column); refunds are "income" rows with no separate marker; conflict with D-084 noted (owner answers).
