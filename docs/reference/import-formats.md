# Import formats: per-provider structure
Status: draft
Date: 2026-12-16
Owner: software architect

Structure of the provider export files, as observed in the owner's sample files of 2026-12-16 (Isracard and Max). Only structure and column labels are recorded; every example row below is INVENTED. The real sample files stay outside the repository and the documents (sensitive-data rule); no value, name, card number or amount from them is recorded here. Each sample held exactly one data row, so anything that needs several rows (credits, installments, foreign currency, overlap between exports) is marked UNVERIFIED and is checked on the first real import preview and the compatibility check (ADR 0013, 0021).

## Common observations
- Both files are .xlsx with a preamble above the header, one header row, the data rows, and a footer (a totals row and/or legal text). A template therefore needs: the header row number or a header-text marker, a stop rule for the footer (first row whose first cell is empty or equals a marker such as the Hebrew "total"), and ignore rules for preamble and footer lines.
- Dates are TEXT cells, not Excel dates, in a provider-specific pattern; the template holds a date pattern, including two-digit years where the provider uses them (Isracard `dd.mm.yy`, read as 20yy; Max `dd-mm-yyyy`). The PRD wording "DD/MM/YYYY for all other providers" (BR-11, FR-IMP-03) is a simplification: the real separators and year lengths differ.
- Amounts are number cells (floating point in the file, number format with two decimals): parsed exactly to agorot, never rounded (ADR 0015); an amount with more than two decimals is rejected, except floating-point noise (a value within 0.000001 of a two-decimal value is read as that value and reported as `float_noise_normalized`; rule in ADR 0017 stage 3).
- The preamble of the Isracard file contains the card holder's name: the template must never read, store or log it (privacy rule). Card last four digits are used only to map to the household's account.
- CSV exports were not provided; both formats must be accepted (FR-IMP-01) and the same ID results from either (ADR 0013). UNVERIFIED: CSV encoding and delimiter.

## Isracard (card)
Preamble (about 9 rows): statement title with the month and year (for example "Transaction details <month> <year>"); a line with the card product name and the last four digits (`<product name> - 1234`); a line with the holder name (ignored); a total-charge line. Header at row 10; footer: legal-terms text.
Columns (labels in Hebrew as in the file): purchase date, business name, transaction amount, transaction currency, charge amount, charge currency, voucher number, additional details.
| Column | Type in file | Use |
|---|---|---|
| purchase date | text `dd.mm.yy` | `original_date` (the purchase date, D-047; there is no per-row billing date) |
| business name | text | description |
| transaction amount | number | informational (original currency amount) |
| transaction currency | text (shekel sign in the sample) | informational |
| charge amount | number | ledger amount (what is charged in shekels) **[assumption: the charge amount is the ledger amount; foreign-currency rows UNVERIFIED]** |
| charge currency | text | must be the shekel; otherwise the row is reported |
| voucher number | text, 9 digits | `provider_ref` candidate (`reference_mode = check`, see below) |
| additional details | text (for example a discount note with an amount) | notes/diagnostics; may carry installment text **[UNVERIFIED]** |
Account identifier: the last four digits in the preamble (not per row); the template extracts it with a pattern from a named preamble cell. One file = one card. An unknown last four blocks confirmation until mapped (ADR 0017).
Billing date: no per-row billing date. For installment rows the automatic effective date (ADR 0019) would need the statement's charge date; the preamble title only gives month and year **[UNVERIFIED: whether a charge date appears in the total line]**; until confirmed, installment rows without a billing date get no automatic effective date and are listed in the import report.
Invented illustration:
`12.03.26 | SUPER SHOP TLV | 123.50 | ₪ | 123.50 | ₪ | V-0001 | (empty)`

## Max (card)
Preamble (3 rows): the user scope ("all users"), the card scope ("all cards"), the month and year; header at row 4; footer: a total row (label and amount).
Columns: transaction date, business name, category (the provider's own category), card last four digits, transaction type, charge amount, charge currency, original transaction amount, original transaction currency, billing date, notes, tags, discount club, a bank-specific key column, execution mode, exchange rate to shekels.
| Column | Type in file | Use |
|---|---|---|
| transaction date | text `dd-mm-yyyy` | `original_date` (purchase date, D-047) |
| business name | text | description |
| category | text | the provider's own category; ignored by rules in V1; kept out of the ledger (a possible AI input later) |
| card last four digits | text, per row | account mapping; one file may hold several cards ("all cards") |
| transaction type | text (value "regular" in the sample) | installment or credit types **[UNVERIFIED: other values]**; a value other than "regular" is imported as a normal row with the warning `unknown_transaction_type` (ADR 0017) |
| charge amount | number | ledger amount in shekels |
| charge currency | text | must be the shekel |
| original amount, original currency, exchange rate | number, text, number | informational for foreign-currency rows |
| billing date | text `dd-mm-yyyy` | `billing_date` (per row; used for the automatic installment effective date, ADR 0019) |
| notes, tags, discount club, bank key | empty in the sample | ignored; notes may carry installment text **[UNVERIFIED]** |
| execution mode | text (value "by phone" in the sample) | informational |
No per-row reference or voucher number exists in the sample: `reference_mode = none`.
Invented illustration:
`12-03-2026 | SUPER SHOP TLV | Groceries | 1234 | regular | 123.50 | ₪ | 123.50 | ₪ | 02-04-2026 | | | | | in person |`

## Identity profiles decided from the samples (ADR 0013)
| Provider | `reference_mode` | Identity extras | Notes |
|---|---|---|---|
| Isracard | `check` (voucher number stored in `provider_ref`, not in the ID; promote to `identity` only if two overlapping exports prove it unique and stable and the legacy rows can be matched) | none until installment rows are seen | the voucher number is the only candidate reference found |
| Max | `none` | none until installment rows are seen | no per-row reference |
Both profiles take the PURCHASE date as `original_date` (D-047). Amex is not a provider and is not in V1 (D-071).

## Cal
No real Cal sample structure exists yet. The Cal template is built only after a sample arrives; nothing here is known about its columns, dates or installments. This is not an owner action now (Cal is covered by the same checks as the other card providers once a sample exists).

## Still to be verified (checked in the import preview, not by asking the owner now)
1. Credits and refunds: sign convention and wording (negative amount, a type value, a text) in each provider.
2. Installments: how "n of N" and the amount (installment versus deal total) appear, and the Isracard billing date for installment rows.
3. Foreign-currency rows: which amount is the ledger amount (assumed: the shekel charge amount).
4. Overlap between two exports: whether voucher numbers and rows are identical in both (decides Isracard `identity`).
5. CSV encoding and delimiter.
6. Zero amounts: how a zero appears (for example `0.00` in a signed column, or in the debit or credit column) and which direction the file shows for it. A zero row is stored (D-088); the direction rule is in ADR 0017 stage 3.
7. The legacy sheet's rows for the same transactions (ADR 0013 adoption, migration-spec section 9).
Trimmed examples of installment and credit rows can be sent whenever convenient; nothing is blocked on them (the first real import shows the facts and the template can be edited, FR-IMP-04).

## Changelog
- 2026-12-16: Created (architect) from the Isracard and Max sample files; structure only.
- 2026-12-17: Zero amounts added to the items still to be verified (D-088).
