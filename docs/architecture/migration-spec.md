# Migration specification (skeleton)
Status: accepted
Date: 2026-12-17
Owner: software architect

Skeleton of the 2026 migration specification (PRD FR-MIG-01..07, D-011, D-034, D-048, D-049, D-057; Q-041, Q-058). It fixes the structure, the mapping rules and the checks; the former **[OWNER]** blanks were filled on 2026-12-20 from the legacy code that wrote the sheet (source: legacy code reading (structure only), the owner's legacy scraper and Apps Script repository); answers the code does not give were sensible defaults, confirmed by the owner on 2026-12-21 (D-130). All examples are invented.

## 1. Principles
1. The owner loads the legacy data through an in-app admin upload (ADR 0017); real data never enters the repository, documents or builder sessions. Builders work from invented fixtures that copy the STRUCTURE the owner describes here.
2. Migration is the import pipeline with kind `migration`: same parsing, same ID functions (ADR 0013), same audit, one batch per run, visible in the import history, undoable as a whole (with the warning listing the approved rows; every classified migrated row is approved, so the confirmation is typed, not a single click).
3. Migration transfers data as it is (D-048, FR-MIG-01): no reclassification, no refund/income verdicts, nothing dropped or merged.
4. Only 2026 is migrated (D-011). Rows dated outside 2026 are not imported; they are counted and listed by month in the report.

## 2. Inputs
The owner exports the legacy workbook and uploads the parts in the admin screen (.xlsx, or .csv per sheet). Nothing is stored (ADR 0006).
| Input | Content | Notes |
|---|---|---|
| Data sheet | ONE data tab for all providers and accounts (named after the year, "transactions 2026"), not one per provider; the column labels are in row 1 and data starts in row 2, with no title or total rows above (legacy code reading). The code writes columns A to H; column I, "notes", is typed by hand (D-130). The tab has no other columns, formulas or rows outside A to I (owner, D-130). Columns and formats in section 2.1 | structure inventory goes in section 9 |
| Expense rules | keyword, sub category, flag, in order (about 300); in the legacy Settings tab, three columns (keyword, category, ma'aser "yes"), data from row 2 (legacy code reading) | FR-MIG-03 |
| Income rules | same (few); in the legacy Settings tab, the same three columns in a separate block (legacy code reading) | FR-MIG-03 |
| Mapping | sub category to parent category (about 19 parents) | FR-MIG-03 |
| Settings | the legacy Settings tab holds provider parsing settings (one row per provider: column positions, date format, bank or card) and the two rule blocks above; it has NO extra percentage or other numeric setting (legacy code reading). No percentage is kept anywhere else in the sheet (owner, D-130), so nothing is imported from it besides the rules; the owner sets the extra percentage once in the app's settings | provider parsing settings are not imported (the app has its own provider templates) |

### 2.1 Data sheet structure (owner description of 2026-12-20)
The owner described the data sheet in chat with the column labels and five sample rows; the labels are Hebrew in the sheet and are given here in English (the exact labels are in the fixture `qa/fixtures/legacy-sheet-real.csv`, whose rows are invented). About 1,600 rows.
| Column (in sheet order) | Content seen | Maps to (section 4) |
|---|---|---|
| unique id | empty on many rows (the owner says not every row has one); a filled id has the form `PROVIDER_yyyy-mm-dd_<reference>`: an upper-case provider tag, the transaction date, and the provider's reference number (a long digit string; invented example `CAL_2026-03-03_12345678`). When the provider gave no reference the script wrote `fallback-<date>-<amount>` instead, and a later script version appended `-2`, `-3` to repeats within one fetch. The legacy code used it ONLY to skip duplicates when appending; no code reads or looks up rows by it (legacy code reading). Not kept (owner, D-130): it is not migrated to any field, `notes` included; adding it later means undoing the whole migration batch and running it again | not used for the ID (ADR 0013) |
| date | a date cell shown as `dd/mm/yyyy` (the code writes a date value and applies that format; a .csv export gives the text `dd/mm/yyyy`). Card rows carry the TRANSACTION (purchase) date the scraping library returns, never the billing date; bank rows the library's transaction date (legacy code reading). Installments: see section 5 | `original_date` |
| amount | a NUMBER cell with a currency format (shekel sign, thousands separator, two decimals), POSITIVE for both expenses and income: the code writes the absolute value and puts the direction in the expense/income column (legacy code reading). An amount shown without agorot marks a row typed by hand (owner, D-130); this is a label in the report only and the value is read the same way. The reader takes the numeric value; a text cell of the same shape (a .csv export) is parsed too | `amount_minor` |
| description | merchant or payer text | `description` |
| source | the script writes the provider's display name, a space, and the last four digits of the account or card number, for banks and cards alike (legacy code reading); the owner's sample also shows a card product in the label, a bank's short name, and "American Express" | account mapping (section 3); "American Express" rows are the dropped provider (D-083) |
| category | the sub category name (for example shopping, charity, insurance and health, a salary line); "unclassified" when no rule matched (the script also turned "other" into "unclassified"); "internal transfer" for transfers (section 5) | `category_id` |
| expense/income | the word "expense" or "income"; the ONLY source of the direction (owner, 2026-12-20, mandatory). The legacy script filled it from the sign of the charged amount (and, for cards, "income" also when the description held a refund or credit word); the migration does not repeat that logic, it reads the word | direction: expense = debit, income = credit; never from sign, category or description |
| relevant for ma'aser | "yes" or empty | `maaser_flag` |
| notes (column I) | free text typed by hand (the legacy code does not write it), empty in the sample | `notes` |
Seen in the sample: a 2025 row (reported, not imported, D-011), an American Express row, card rows labelled with the last four digits, and an income row from the bank with the ma'aser flag. **Direction rule (owner, 2026-12-20, mandatory, D-129):** the direction of every legacy row is taken ONLY from the expense/income column: "expense" = debit, "income" = credit. It is never inferred from the amount's sign, the category or the description. Every amount is positive and there is no separate refund marker, so a refund in the sheet is an "income" row and migrates as a credit. Recorded as D-129, which supersedes the refund wording of D-084 ("negative amounts on expense rows"). Section 5's split of a credit into income or refund by category kind sets only the type and refund indicator, never the direction.

## 3. Account mapping step
Before any row is read the admin screen lists the distinct card/account identifiers found in the data sheet and asks the owner to map each to an account: a new one, by provider and nickname, or an existing one. The server makes the key of a new account (ADR 0013); the nickname follows the rules of FR-MGT-07 and is not proposed from the label, which holds digits of the card. The account keeps the label in `source_identifiers`, which is never shown on it, so that a second run finds the account again; a label whose rows are already in one account is refused for another. The mapping is shown with row counts per identifier and must be complete (a row with an unmapped identifier is unparseable, reported by row number). Account keys, once chosen, never change (IDs depend on them). The identifier is the whole text of the source column: the provider's display name, a space and the last four digits (legacy code reading); a label without digits (a bare provider name, or a hand-typed label) is mapped like any other. The number of cards and accounts is not needed in advance: the mapping step lists every distinct label with its row count.

## 4. Field mapping
| Legacy field | cflow field | Rule |
|---|---|---|
| date | `original_date` | a date cell, or text `dd/mm/yyyy` in a .csv export; for cards the purchase date (section 2.1), for installments the date in section 5; date-only |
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
Decision table, filled from the legacy code (source: legacy code reading (structure only)). The direction always comes only from the expense/income column (D-129):
| Legacy row type | How the sheet shows it (check one) | Maps to |
|---|---|---|
| Ordinary expense | positive amount, "expense" in the expense/income column | direction debit, type expense |
| Income (salary, interest) | positive amount, "income" in the expense/income column | direction credit, type income, category of kind income |
| Refund/credit of an expense | an "income" row (positive amount) whose category is expense-side or "unclassified"; there is no separate refund marker (D-129) | direction credit, category expense-side, type expense with refund indicator (never income) |
| Internal transfer | a row in category "internal transfer" (set by a fixed keyword list in the legacy script), ma'aser flag empty, in either direction: "expense" or "income" in the expense/income column, amount positive | its direction as shown; category kind `transfer`; excluded from totals |
| Card-bill debit at the bank | a bank row in "internal transfer" with "expense" (same data tab) | as above |
| Legacy row of the dropped American Express provider | any row whose provider label is American Express | migrated as history under the `history_only` provider `amex` (data model, D-083): no template, no future import |
| Zero amount | amount 0 in any column | stored like any other row (D-088): direction as shown in the sheet (a zero without a sign takes the direction of a positive amount, ADR 0017 stage 3), counted, no effect on totals; listed in the report as an informational "zero amount" line |
| Unclassified | category "unclassified" (the legacy value when no rule matched) or empty | `unclassified`, unapproved |
| Installment | one ordinary row per monthly installment with the MONTHLY charge as the amount; the sheet shows NO "n of N" anywhere (not in the description, not in a column). The date is the one the scraping library returns, which for card installments is the purchase date moved forward by (n-1) months, so it falls in the month of that installment, not on the billing date (legacy code and library reading) | ordinary rows; no installment fields (the sheet lacks them); handled later by adoption (ADR 0013, 0019) |
Checks about the sheet, answered from the legacy code where it can: (1) refunds are "income" rows, never negative expenses (D-129); (2) internal transfers are rows in category "internal transfer", in both directions; (3) whether the sheet's own monthly totals include internal transfers and unclassified rows is not in the code, so the report shows both views (section 8); (4) card purchases use the purchase date, installments the shifted purchase date above; (5) the script writes the description exactly as the library returns it (no prefix, trimming or case change; rows with an empty description were skipped), so any other change is a hand edit; (6) the identifier ends with the last four digits (section 3); (7) rows outside 2026 exist in the owner's sample and are reported (D-011).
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
Before acceptance, for each provider with a real export: the owner uploads a small export for a period the sheet also covers; the dry run (ADR 0021 section 6) reports counts matched by ID, class A, class B, ambiguous, new in the export, missing from the export. Pass means ambiguous = 0 and missing = 0; "pass, adoption needed" is allowed. Only pass/fail and counts are recorded. Providers without samples are skipped and listed (Q-007).

Acceptance gate (M8-07): the owner accepts the migration in the app (`POST /api/migration/accept`). It is refused (409 `compat_check_failed`) while any active account whose provider has a template carries a failed LATEST check; a later passing check replaces a failed one. An account that was never checked has no sample yet: it does not block, and its key is stored in the acceptance record as skipped (TC-MIG-027). Accepting again changes nothing. Installments are checked explicitly with one month containing an installment deal.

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
Owner input still needed: none for the structure. The four former [ASSUMED] items are confirmed (D-130): columns A to I with I the hand-typed notes, no percentage setting in the sheet, the unique id is not kept, amounts without agorot are hand-typed rows (label only). The Q-041 questions are answered (D-084). Decided (no owner question needed): rows dated outside 2026 are reported and not imported (D-011); the migration batch appears in the import history and can be undone as a whole (FR-IMP-10, FR-IMP-13); the legacy "bit"/"paybox" rules are replaced by the whole-word system rule (D-081, D-082); legacy rows of the dropped provider are migrated as history (D-083). Q-058 is answered by sections 2, 10 and these decisions.

## Changelog
- 2026-12-21: Acceptance gate of the compatibility check (M8-07).
- 2026-12-21: The four [ASSUMED] items confirmed by the owner (D-130): data tab columns A to I with I the hand-typed notes, no stored percentage, unique id not kept, amounts without agorot are a hand-typed label only.
- 2026-12-16: Initial skeleton (architect), from QA finding QR-26 and the coordinator's request.
- 2026-12-17: Zero-amount legacy rows are stored like any row (D-088).
- 2026-12-17: Section 12 updated: Q-041, Q-074 and Q-077 are answered or decided (D-084, D-081, D-082, D-011); only the owner blanks remain.
- 2026-12-20: Section 2.1 added: the data sheet's columns and formats from the owner's description; the remaining [OWNER] blanks are unchanged.
- 2026-12-20: Section 2.1: the owner confirmed the direction column and gave the form of a filled unique id.
- 2026-12-20: Section 2.1: mandatory direction rule (only the expense/income column); refunds are "income" rows with no separate marker; D-129 supersedes the refund wording of D-084 (owner answers).
- 2026-12-20: M8-00: the [OWNER] blanks filled from the legacy code (structure only): one data tab with labels in row 1, the Settings tab's content, the unique id's use, card and installment dates, numeric amounts, row types; the remaining defaults are marked [ASSUMED, owner to confirm].
- 2026-12-21: M8-04: the reconciliation compares the sheet with the rows stored under the same ids (section 8 points 1 to 4 and the re-run count of section 10); amounts are exact minor-unit strings; a sheet row with no stored counterpart is reported as a difference.
- 2026-12-23: Section 3: the server makes the account key and the account keeps the label (review of M10-08).
