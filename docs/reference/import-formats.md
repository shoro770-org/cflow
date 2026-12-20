# Import formats: per-provider structure
Status: draft
Date: 2026-12-16
Owner: software architect

Structure of the provider export files, as observed in the owner's sample files of 2026-12-16 (Isracard and Max) and 2026-12-20 (Cal, Discount, Poalei Agudat Israel). Only structure and column labels are recorded; every example row below is INVENTED. The real sample files stay outside the repository and the documents (sensitive-data rule); no value, name, card number or amount from them is recorded here. The Isracard and Max samples held exactly one data row each, so anything that needs several rows (credits, installments, foreign currency, overlap between exports) is marked UNVERIFIED and is checked on the first real import preview and the compatibility check (ADR 0013, 0021).

## Common observations
- All five files are .xlsx with a preamble above the header, one header row, the data rows, and a footer (a totals row and/or legal text). A template therefore needs: the header row number or a header-text marker, a stop rule for the footer (first row whose first cell is empty or equals a marker such as the Hebrew "total"), and ignore rules for preamble and footer lines.
- Isracard and Max dates are TEXT cells, not Excel dates, in a provider-specific pattern; Cal, Discount and Poalei dates are TRUE date cells (the template reads the cell value and must not parse the displayed text, whose format can be misleading, for example Discount's month-first display); the template holds a date pattern, including two-digit years where the provider uses them (Isracard `dd.mm.yy`, read as 20yy; Max `dd-mm-yyyy`). The PRD wording "DD/MM/YYYY for all other providers" (BR-11, FR-IMP-03) is a simplification: the real separators and year lengths differ.
- Amounts are number cells (floating point in the file, number format with two decimals): parsed exactly to agorot, never rounded (ADR 0015); an amount with more than two decimals is rejected, except floating-point noise (a value within 0.000001 of a two-decimal value is read as that value and reported as `float_noise_normalized`; rule in ADR 0017 stage 3).
- The preamble of the Isracard, Cal and Discount files contains holder names, and the Cal, Discount and Poalei preambles contain account numbers; the template must never read, store or log those lines. The preamble of the Isracard file contains the card holder's name: the template must never read, store or log it (privacy rule). Card last four digits are used only to map to the household's account.
- CSV exports were not provided by any provider; both formats must be accepted (FR-IMP-01) and the same ID results from either (ADR 0013). UNVERIFIED: CSV encoding and delimiter.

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

## Cal (card)
Sample of 2026-12-20 (about 30 rows, current statement plus older installment and credit rows). One sheet, named "transaction and credit details" in Hebrew.
Preamble (1 row): a title merged over all columns, holding the card holder's name and the linked bank account number (never read, stored or logged). Header at row 2; every label contains a line break between its words. Footer: a blank row, a totals row (label in column B, number in column C, a disclaimer in column D saying the total excludes foreign-currency and pending transactions), then an information line in column A.
Columns: transaction date, business name, amount in shekels, card, billing date, transaction type, digital-wallet card id, notes.
| Column | Type in file | Use |
|---|---|---|
| transaction date | date cell, displayed `d/m/yy` | `original_date` (purchase date, D-047) |
| business name | text | description |
| amount in shekels | number, currency format with two decimals; positive = charge, negative = credit; 0 seen on a card-fee row | ledger amount and direction (one signed column) |
| card | text: card product name and last four digits (for example "Diners Mastercard 1234", "Visa 1234"), per row | account mapping by the last four digits; one file holds several cards |
| billing date | date cell, displayed `d/m/yy`; EMPTY on pending rows and on installment rows | `billing_date` when present |
| transaction type | text; values seen: regular, regular purchase (only on pending rows), installments, credit, stopped installment deal, services | informational; credits are already negative |
| digital-wallet card id | number displayed with an "ApplePay" prefix (a wallet token's four digits), empty when the card was used directly | ignored; never used for the account |
| notes | text; values seen: "transaction being recorded" (pending), "deal in N installments", "deal amount is 10.0 $" (original foreign amount), "deal with immediate charge" | notes; installment count and foreign amount are informational |
Order: the current statement's rows by date ascending, then older rows (installments, credits, fees) by date descending.
Observations [UNVERIFIED until the first real preview]:
- Pending rows: no billing date, type "regular purchase", notes "transaction being recorded". Whether to import them now or wait for the next export is an M7 decision; importing them risks a later duplicate if the amount or text changes when the row is recorded.
- Installments: each installment is its own row with the DEAL date, the installment amount (the first may differ by agorot), no billing date and no "n of N", only "deal in N installments" in the notes. Two installments of one deal can therefore be identical rows (handled by occurrence numbers, ADR 0013). In the sample one deal also had a large "immediate charge" row and a negative "stopped installment deal" row; how they relate is not clear from one sample.
- Foreign currency: the shekel amount is in the amount column; the original amount appears only as note text.
- The totals row does not match a simple sum of the sample's rows (the sample may have been edited); it is informational only and never used.
Invented illustration:
`12/3/26 | SUPER SHOP TLV | 123.50 | Diners Mastercard 1234 | 2/4/26 | regular | (empty) | (empty)`

## Discount (bank)
Sample of 2026-12-20 (5 posted rows and 1 future row). One sheet, named "current account" in Hebrew.
Preamble (7 rows): a title; literal `N/A` lines; an account line with the account number and the holder names (never read, stored or logged); a "previous" account-number line (same rule); the section title "recent transactions". Header at row 8. After the posted rows comes a second section: the title "future transactions", an `N/A` line, its own header (date, value date, description, signed amount, estimated balance, remarks) and the future rows. The template stops at that title: future rows are not posted transactions and are never imported (they reappear as posted rows later).
Columns: date, value date, description, signed amount in shekels, balance in shekels, reference, fee, channel. Two header labels end with a trailing space.
| Column | Type in file | Use |
|---|---|---|
| date | date cell, displayed `mm-dd-yy` (month first) | `original_date` |
| value date | date cell | informational (it can be later than the date, for example a benefit credit dated the 18th with value date the 20th) |
| description | text | description |
| signed amount | number, displayed `#,##0` (no decimals shown); positive = credit, negative = debit | ledger amount and direction; read the cell value, the display hides agorot **[UNVERIFIED: every sample amount was whole shekels]** |
| balance | number, two decimals | informational; consistent row to row in the sample |
| reference | text, four digits padded with trailing spaces | `provider_ref` candidate after trimming |
| fee, channel | text | ignored; in the sample the values under "fee" were a channel name and under "channel" an initiation mode, so the labels do not match the content |
Order: newest first. One file = one account (the account comes from the template's mapping, never from the preamble).
Invented illustration:
`03-15-26 | 03-15-26 | SUPER SHOP TLV | -250 | 9,750.00 | 1234 (padded) | direct channel | computer initiated`

## Poalei Agudat Israel (bank)
Sample of 2026-12-20 (17 rows over seven weeks). One sheet ("Sheet1"). Identified as Poalei Agudat Israel by the owner's message and by the First International group layout (account type line, numeric action-type codes).
Preamble: row 1 empty; rows 2 to 5: the title "account transactions", an account line with the branch and account number and the export date and time (never read, stored or logged), an account-type line, a period line "from date dd/mm/yyyy to date dd/mm/yyyy". Header at row 6, starting in column B (column A is empty on every row). No footer.
Columns (B to I): balance, value date, credit, debit, description (label padded with many spaces), reference, action-type code, date.
| Column | Type in file | Use |
|---|---|---|
| balance | number, two decimals | informational; in the sample it is the day's closing balance on the last row of each date and 0 on the other rows **[UNVERIFIED: the sample looked hand-edited]** |
| value date | date cell, displayed `dd/mm/yyyy` | informational |
| credit | number, two decimals; empty when the row is a debit | ledger amount, direction credit |
| debit | number, two decimals; empty when the row is a credit | ledger amount, direction debit |
| description | text | description; card-bill debits read "by authorization" plus the card company name, a candidate for the internal-transfer rule |
| reference | text of digits (3 to 6 in the sample) | NOT unique: all card-bill debits share one reference and monthly salary rows share another; at most `provider_ref` for display |
| action-type code | text of digits (for example 162 for debits, 222 for credits, 272 for a transfer out) | informational; a possible classification input later |
| date | date cell, displayed `dd/mm/yyyy` | `original_date` |
Order: oldest first. One file = one account.
Invented illustration:
`(empty) | 13,000.00 | 01/03/2026 | 8,000.00 | (empty) | EMPLOYER ALPHA | 1234 | 222 | 01/03/2026`

## Identity profiles decided from the samples (ADR 0013)
| Provider | `reference_mode` | Identity extras | Notes |
|---|---|---|---|
| Isracard | `check` (voucher number stored in `provider_ref`, not in the ID; promote to `identity` only if two overlapping exports prove it unique and stable and the legacy rows can be matched) | none until installment rows are seen | the voucher number is the only candidate reference found |
| Max | `none` | none until installment rows are seen | no per-row reference |
| Cal | `none` | none; installments are separate identical rows (occurrence numbers) | no per-row reference or voucher |
| Discount | `check` (trimmed reference in `provider_ref`, not in the ID) | none | references looked sequential per row; promote only if overlapping exports prove them unique and stable |
| Poalei | `none` (reference shown in `provider_ref` only) | none | the reference repeats across different rows |
The card profiles take the PURCHASE date as `original_date` (D-047); the bank profiles take the posting date, not the value date. These are proposals for M7 (ADR 0013 D1..D5) until the provider's task confirms them. Amex is not a provider and is not in V1 (D-071).

## Still to be verified (checked in the import preview, not by asking the owner now)
1. Credits and refunds: sign convention and wording in Isracard and Max (Cal: negative amount with type "credit"; Discount: positive signed amount; Poalei: the credit column).
2. Installments: how "n of N" and the amount (installment versus deal total) appear, and the Isracard billing date for installment rows; for Cal, the meaning of the "immediate charge" and "stopped installment deal" rows and whether a later export adds a billing date to installment rows.
3. Foreign-currency rows: which amount is the ledger amount (assumed: the shekel charge amount).
4. Overlap between two exports: whether voucher numbers and rows are identical in both (decides Isracard `identity`).
5. CSV encoding and delimiter.
6. Zero amounts: how a zero appears (for example `0.00` in a signed column, or in the debit or credit column) and which direction the file shows for it (Cal: 0 in the signed column on a card-fee row of type "services"). A zero row is stored (D-088); the direction rule is in ADR 0017 stage 3.
7. The legacy sheet's rows for the same transactions (ADR 0013 adoption, migration-spec section 9).
8. Cal pending rows: whether a pending row keeps the same date, amount and text once it is recorded.
9. Discount amounts with agorot (the sample had whole shekels only) and Poalei's balance column.
Trimmed examples of installment and credit rows can be sent whenever convenient; nothing is blocked on them (the first real import shows the facts and the template can be edited, FR-IMP-04).

## Changelog
- 2026-12-16: Created (architect) from the Isracard and Max sample files; structure only.
- 2026-12-17: Zero amounts added to the items still to be verified (D-088).
- 2026-12-20: Cal, Discount and Poalei Agudat Israel sections added from the owner's samples of 2026-12-20; structure only; proposed identity profiles for the three.
