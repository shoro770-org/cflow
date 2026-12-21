# QA fixtures: synthetic data and expected outcomes

Status: draft
Date: 2026-12-15
Owner: QA lead

All data here is invented. No file reproduces a real export. Provider-style files use **invented column layouts** that only imitate the structure the PRD describes (preamble rows, debit/credit split, date formats). They must be replaced or supplemented by structure-only synthetic copies of the real layouts when the owner supplies trimmed samples (Q-007, Q-012); values in those copies must be replaced by invented ones before they enter the repo. Descriptions use invented names (Alpha Market, Beta Fuel, ...) and a few Hebrew refund/credit words that the PRD itself quotes. Card labels (CARD-A, ...) and account labels (disc-main, ...) are invented placeholders, never numbers.

Each section below gives the expected outcome next to the fixture. Expected values were computed by hand and cross-checked with an independent throwaway script (decimal arithmetic, not shipped). A builder who finds a difference between a fixture and its expected values reports it to QA (the fixture is wrong until proven otherwise).

## 1 Ledger seed format (`ds-*.csv`)

A ledger seed describes already-stored transactions, in the unified format of FR-IMP-08. Loading a seed is a test-setup step (a direct, privileged load that bypasses import, not the import feature).

| Column | Meaning |
|---|---|
| key | Fixture-local label (C01, H05 ...). NOT the transaction ID, which the algorithm of FR-IMP-12 produces. |
| date | Original date, YYYY-MM-DD |
| provider, account | Provider name and invented account/card label |
| description | As it would appear in the file |
| type | `income` or `expense` |
| refund | `1` = refund indicator set (type is `expense`; effect is negative) |
| amount | Positive decimal with 2 places |
| parent, sub | Category pair (see taxonomy below) |
| flag | ma'aser flag, `1` or `0` |
| source | classification source: `rule`, `manual` or `migrated` |
| approved | `1` approved, `0` unapproved |
| effective, effective_reason | Effective date override and optional reason, empty when none |
| notes | Free text |

Seed taxonomy (sub -> parent, kind): Salary, Freelance -> Work (income); Rent income -> Rental (income); Groceries, Eating out -> Food; Utilities and Maintenance -> Home; Fuel, Parking -> Transport; Pharmacy -> Health; Courses -> Education; Tools -> Work costs; Donations -> Charity (the charity category); Internal transfer -> Transfers; Unclassified -> Unclassified. Flag defaults by rule: Salary, Freelance, Courses, Tools = 1; everything else 0 (rent income and parking are deliberately unflagged, D-004).

## 2 DS-CORE (`ds-core-ledger.csv`, 33 rows, 2026-01-03 to 2026-04-15, all unapproved)

Purpose: dashboard totals, period, filter, sort, group, matrix, refunds, internal transfers, charity base, effective date, unclassified indicator, extra-percentage preview.

Row facts: 2 refund rows (C15 card credit in Pharmacy, C20 flagged refund in Tools); 2 internal-transfer rows (C08 card bill 1,185.75, C21 own-savings transfer 1,000.00; together 2,185.75); 2 unclassified rows (C28 77.00, C29 150.00; together 227.00); 1 manual row (C33, 200.00, set from the work queue); 1 effective-date row (C27, original 2026-03-31, effective 2026-04-01). C08 equals the sum of the January Cal rows C02, C03, C04, C07, C09 (420.50 + 250.00 + 85.00 + 310.25 + 120.00 = 1,185.75), which is what FR-CAT-04 needs.

Every non-manual row's description classifies to its stored category and flag under rule set `ds-rules.csv` (verified); C33 is manual on purpose (its description "bit payment Mu" hits the payment-app rule, so a rule run would make it "unclassified").

### 2.1 Income, net expense and net per month (internal transfers excluded, refunds netted, original-date basis)

| Month | Income | Expenses (net) | Net |
|---|---:|---:|---:|
| 2026-01 | 11,000.00 | 2,085.75 | 8,914.25 |
| 2026-02 | 12,500.00 | 1,580.40 | 10,919.60 |
| 2026-03 | 13,000.00 | 1,327.00 | 11,673.00 |
| 2026-04 | 8,000.00 | 650.00 | 7,350.00 |
| Q1 (Jan-Mar) | 36,500.00 | 4,993.15 | 31,506.85 |
| Jan-Apr | 44,500.00 | 5,643.15 | 38,856.85 |

Check of the January expense figure: 420.50 + 250.00 + 85.00 + 600.00 + 300.00 + 310.25 + 120.00 = 2,085.75 (C08 excluded). February: 515.40 + 180.00 + 240.00 - 35.00 + 300.00 + 400.00 - 20.00 = 1,580.40 (C21 excluded). March: 500.00 + 40.00 + 500.00 + 77.00 + 150.00 + 60.00 = 1,327.00. April: 450.00 + 200.00 = 650.00.

### 2.2 Same months on the effective-date basis (only C27 moves, from March to April)

| Month | Income | Expenses (net) | Net |
|---|---:|---:|---:|
| 2026-01 | 11,000.00 | 2,085.75 | 8,914.25 |
| 2026-02 | 12,500.00 | 1,580.40 | 10,919.60 |
| 2026-03 | 11,000.00 | 1,327.00 | 9,673.00 |
| 2026-04 | 10,000.00 | 650.00 | 9,350.00 |

The Jan-Apr totals are identical under both bases (44,500.00 / 5,643.15), because every override stays inside the period (FR-DATE-04 AC).

### 2.3 Category by month matrix (original basis; refunds netted; internal transfers excluded)

| Kind | Parent | Sub | 2026-01 | 2026-02 | 2026-03 | 2026-04 | Total |
|---|---|---|---:|---:|---:|---:|---:|
| income | Rental | Rent income | 3,000.00 | 3,000.00 | 3,000.00 | 0.00 | 9,000.00 |
| income | Work | Freelance | 0.00 | 1,500.00 | 0.00 | 0.00 | 1,500.00 |
| income | Work | Salary | 8,000.00 | 8,000.00 | 10,000.00 | 8,000.00 | 34,000.00 |
| expense | Charity | Donations | 300.00 | 300.00 | 500.00 | 0.00 | 1,100.00 |
| expense | Education | Courses | 600.00 | 400.00 | 0.00 | 0.00 | 1,000.00 |
| expense | Food | Eating out | 0.00 | 180.00 | 0.00 | 0.00 | 180.00 |
| expense | Food | Groceries | 730.75 | 515.40 | 500.00 | 650.00 | 2,396.15 |
| expense | Health | Pharmacy | 85.00 | -35.00 | 60.00 | 0.00 | 110.00 |
| expense | Transport | Fuel | 250.00 | 240.00 | 0.00 | 0.00 | 490.00 |
| expense | Transport | Parking | 0.00 | 0.00 | 40.00 | 0.00 | 40.00 |
| expense | Unclassified | Unclassified | 0.00 | 0.00 | 227.00 | 0.00 | 227.00 |
| expense | Work costs | Tools | 120.00 | -20.00 | 0.00 | 0.00 | 100.00 |

| Kind | Parent | Total 2026-01..04 |
|---|---|---:|
| income | Rental | 9,000.00 |
| income | Work | 35,500.00 |
| expense | Charity | 1,100.00 |
| expense | Education | 1,000.00 |
| expense | Food | 2,576.15 |
| expense | Health | 110.00 |
| expense | Transport | 530.00 |
| expense | Unclassified | 227.00 |
| expense | Work costs | 100.00 |

Negative cells are correct (a month whose only activity in a category is a refund: Pharmacy 2026-02 = -35.00, Tools 2026-02 = -20.00).

On the effective-date basis the only differences are Salary: 2026-03 = 8,000.00 and 2026-04 = 10,000.00.

### 2.4 Group subtotals (Jan-Apr, internal transfers excluded; income counted positive, net expense negative)

| Group by provider | Net contribution |
|---|---:|
| Discount | 33,800.00 |
| Cal | -3,943.15 |
| Poalei | 9,000.00 |
| Sum | 38,856.85 |

### 2.5 Charity per month from DS-CORE (extra = 10, so 20% of the base; original-date basis)

Flagged rows only: income Salary/Freelance, expenses Courses/Tools. Rent income and all unflagged rows never enter.

| Month | Flagged income | Net flagged expenses | Base | Ma'aser 10% | Extra 10% | Total required | Donated |
|---|---:|---:|---:|---:|---:|---:|---:|
| 2026-01 | 8,000.00 | 720.00 (600 + 120) | 7,280.00 | 728.00 | 728.00 | 1,456.00 | 300.00 |
| 2026-02 | 9,500.00 | 380.00 (400 - 20) | 9,120.00 | 912.00 | 912.00 | 1,824.00 | 300.00 |
| 2026-03 | 10,000.00 (bonus C27 counts here: original date) | 0.00 | 10,000.00 | 1,000.00 | 1,000.00 | 2,000.00 | 500.00 |
| 2026-04 | 8,000.00 | 0.00 | 8,000.00 | 800.00 | 800.00 | 1,600.00 | 0.00 |
| Jan-Apr | 35,500.00 | 1,100.00 | 34,400.00 | 3,440.00 | 3,440.00 | 6,880.00 | 1,100.00 |

Cumulative remaining (opening charity balance 0): end Jan 1,156.00; end Feb 2,680.00; end Mar 4,180.00; end Apr 5,780.00. (Jan 1,456 - 300 = 1,156; Feb +1,824 - 300 = 2,680; Mar +2,000 - 500 = 4,180; Apr +1,600 - 0 = 5,780.)

With extra = 5 (15% of base): January 1,092.00; February 1,368.00; March 1,500.00; April 1,200.00; Jan-Apr 5,160.00. Preview "before / after" for the extra change 10 -> 5: Jan 1,456.00 / 1,092.00; Feb 1,824.00 / 1,368.00; Mar 2,000.00 / 1,500.00; Apr 1,600.00 / 1,200.00; every other month of 2026 has 0.00 / 0.00; year 2026 6,880.00 / 5,160.00.

## 3 Charity datasets

### 3.1 `ds-chr-a.csv` (May 2026, PRD example)

Rows: flagged income 10,000.00 (H01); flagged expenses Courses 1,500.00 (H02) + Tools 500.00 (H03) = 2,000.00; unflagged rent income 3,000.00 (H04) and groceries 800.00 (H05); donation 300.00 (H06); three internal-transfer rows deliberately carrying flag = 1 (H07 700.00 expense, H08 900.00 expense, H09 400.00 income).
Expected: base = 10,000.00 - 2,000.00 = 8,000.00; ma'aser 800.00; extra 800.00; total required 1,600.00; donated 300.00; remaining 1,300.00. The internal-transfer rows change nothing.

### 3.2 `ds-chr-b.csv` (A plus two refunds)

Adds H10 (flagged refund of Tools, 500.00) and H11 (refund of 100.00 in the charity category).
Expected: net flagged expenses 2,000.00 - 500.00 = 1,500.00; base 10,000.00 - 1,500.00 = 8,500.00; ma'aser 850.00; extra 850.00; total required 1,700.00; donated 300.00 - 100.00 = 200.00; remaining 1,700.00 - 200.00 = 1,500.00.

### 3.3 `ds-chr-carry.csv` (two years of carry-over)

Year A = 2025: flagged income 8,000.00 in March (required 1,600.00), donations 400.00 (March) and 600.00 (September) = 1,000.00. Year B = 2026: flagged income 5,000.00 in February (required 1,000.00), donation 1,000.00 (February).
Expected monthly closing balance (positive = still owed), opening charity balance 0: 2025-01 0.00, 2025-02 0.00, 2025-03 1,200.00 (1,600 - 400), 2025-04 to 2025-08 1,200.00, 2025-09 600.00 (1,200 - 600), 2025-10 to 2025-12 600.00; 2026-01 600.00, 2026-02 600.00 (+1,000 - 1,000), 2026-03 to 2026-12 600.00.
Year view: balance carried in to 2025 = 0.00, closing 2025 = 600.00; carried in to 2026 = 600.00, closing 2026 = 600.00 (PRD FR-CHR-10 example).
With an opening charity balance of 250.00: every figure above rises by exactly 250.00 (carried in to 2026 = 850.00; closing 2026 = 850.00).

### 3.4 `ds-chr-carry-over-addon.csv` (overpayment; load together with 3.3)

Adds Y06 (2026-04-10 donation 1,500.00) and Y07 (2026-05-05 flagged income 5,000.00).
Expected 2026 closing balances: Jan 600.00; Feb 600.00; Mar 600.00; Apr -900.00 (overpaid by 900.00: 600 + 0 - 1,500); May 100.00 owed (-900 + 1,000 - 0); Jun to Dec 100.00. Period figures for April alone: required 0.00, donated 1,500.00, period remaining -1,500.00, carried-in balance 600.00, closing balance -900.00. Year 2026: required 2,000.00 (1,000 + 1,000), donated 2,500.00 (1,000 + 1,500), carried in 600.00, closing 100.00 (600 + 2,000 - 2,500).

### 3.5 `ds-chr-round.csv` (exact arithmetic: nothing is ever rounded; owner decision 2026-12-16)

Three flagged salary rows whose 10% has a third decimal: July 100.05, August 100.03, September 100.03 (extra = 10). The owner decided that NO rounding happens anywhere: ma'aser, extra, required, donated, remaining, balances and every sum are exact decimal values, in storage and in every intermediate step. How an exact value is DISPLAYED is an open question (OQ-9).

| Month | Base | Ma'aser (exact 10%) | Extra (exact 10%) | Total required (exact) |
|---|---:|---:|---:|---:|
| 2026-07 | 100.05 | 10.005 | 10.005 | 20.010 |
| 2026-08 | 100.03 | 10.003 | 10.003 | 20.006 |
| 2026-09 | 100.03 | 10.003 | 10.003 | 20.006 |
| July-September (sum of months) | 300.11 | 30.011 | 30.011 | 60.022 |
| August-September | 200.06 | 20.006 | 20.006 | 40.012 |

Because nothing is rounded, a range computed from its own base and the sum of its months are identical (60.022 and 40.012 both ways), the portions always add up to the total, and the running balance is identical in the monthly and yearly views. What this exposes: (a) any step that rounds to 2 decimals (half-up, half-even, truncation) gives a different number; (b) binary floating point turns 10.005 into 10.004999... or drifts when many exact values are summed; (c) a rounded display value must never be fed back into a later calculation.

## 4 Other ledger seeds

- `ds-bound-ledger.csv`: four Alpha Market expenses on 2026-02-28 (100.00), 03-01 (200.00), 03-31 (300.00), 04-01 (400.00). Expected: period 2026-03-01..03-31 = 500.00 (B02 + B03, each exactly once); 2026-02-28..03-01 = 300.00; adjacent ranges 03-01..03-15 and 03-16..03-31 give 200.00 and 300.00 (sum 500.00, no row twice, none lost); whole-year 2026 = 1,000.00.
- `ds-date-boundary.csv` (year boundary and effective date): E01 donation 500.00 on 2025-12-30; E02 salary 6,000.00 dated 2025-12-31 with effective date 2026-01-01; E03 bonus 4,000.00 on 2026-01-01; E04 donation 300.00 on 2026-01-02. Expected charity by original date: 2025 base 6,000.00, required 1,200.00, donated 500.00, closing balance 700.00; January 2026 base 4,000.00, required 800.00, donated 300.00, closing balance 700.00 + 800.00 - 300.00 = 1,200.00. Dashboard income for calendar 2025 on the original basis = 6,000.00; on the effective basis = 0.00; for January 2026 original 4,000.00, effective 10,000.00. The charity figures must be identical whichever date basis is selected (D-041).
- `ds-apr-ledger.csv` (approval matrix, 6 rows): P1 approved/rule (Groceries), P2 approved/manual (Eating out), P3 unapproved/rule (Groceries), P4 unapproved/manual (Eating out), P5 unclassified/unapproved ("bit Alpha Market"), P6 unapproved/rule Fuel. Scenario "rule edit": change the expense rule "market" to target Home/Maintenance, then re-apply all rules to all six rows. Expected: P3 becomes Maintenance (only change); P1 stays Groceries (approved, skipped); P2 and P4 stay Eating out (manual, skipped); P5 stays unclassified (early rule wins); P6 unchanged. Summary: changed 1, unchanged 2 (P5, P6), skipped 3 (P1 approved; P2 manual and approved; P4 manual). The 3 skipped must be attributed so that the three counts add up to 6; the proposed precedence (QR-20) counts a row that is both manual and approved once, as manual. With the option "include approved" and the same edit: P1 also changes (P2 stays: manual wins over the option), preview and result both show 2 changed (P3, P1).

## 5 Rule set and description table

`ds-rules.csv` is the reference rule set (14 expense rules, 4 income rules; positions are the order). `ds-rules-descriptions.csv` lists 22 descriptions with the expected winning rule position, category and flag (all verified with an independent matcher). Notable rows: M01 "SHOP X ltd" -> rule 7 (the PRD order example; after moving rule 8 above rule 7, M01 becomes Tools, flag 1, and "Shop Y" stays Maintenance); M09 "PAYBOX Alpha Market" -> rule 2. The seeded payment-app rules "bit" and "paybox" (column `whole_word` = 1) match WHOLE WORDS only (owner decision OQ-6, 2026-12-16): a word boundary is any character that is not a letter or digit in any script (space, hyphen, asterisk, parentheses, punctuation, start/end of text); case-insensitive. So M10 "Orbit Cafe", M11 "Card bill debit Cal" (now rule 3, Internal transfer), M30 "Bitan Market", M32 "Rabbit Hole Fuel", M26 "תשלוםbit" (Hebrew letter touching) and M27 "bit2go Kiosk" do NOT match the payment-app rule, while M08, M23 "BIT", M24 "Bit-payment Mu", M25 (Hebrew words around), M28, M33 "(bit) Lambda" do. All other rules remain plain case-insensitive substring rules (M31 "Supermarket Beta" still matches "market").

## 6 Provider-style import files (invented layouts)

For cards, the date column of every card-style file is the PURCHASE date (owner decision 2026-12-16 e). Installments are decided (D-059, ADR 0019); the installment fixtures are in section 10.

| File | Layout | Expected parse |
|---|---|---|
| `imp-discount-a.csv` | 3 preamble lines (title, account, blank), header on line 4, columns Date (MM/DD/YYYY), Details, Reference, Debit, Credit, Balance (ignored). 8 data rows on lines 5-12. Template: skip 3 rows, debit/credit split, bank. | 8 rows. 03/04/2026 -> 2026-03-04 (not 3 April); 03/14/2026 -> 2026-03-14 (impossible as DD/MM); 04/02/2026 -> 2026-04-02 (not 4 February). Line 10 amount "1,234.50" -> 1234.50. Types: lines 5 and 8 and 12 income (8,000.00; 1,500.00; 3,000.00), the others expense (300.00; 1,200.00; 250.00; 1,234.50; 600.00). Rules: Salary(1), Donations, Internal transfer, Freelance(1), Fuel, Unclassified (no rule), Courses(1), Rent income. Sum of expenses 3,584.50; income 12,500.00. |
| `imp-poalei-a.csv` | Header on line 1; Date (DD/MM/YYYY), Description, Ref, Debit, Credit. 5 rows. | The same text 04/03/2026 means 2026-03-04 here (and 3 April in the Discount file). Rows: income 8,000.00 Salary; expenses 300.00 Donations, 250.00 Fuel, 1,000.00 Internal transfer, 85.00 Pharmacy. |
| `imp-cal-a.csv` | Header line 1; TxnDate (DD/MM/YYYY), Merchant, ChargeAmount (positive = charge, negative = credit), CardLabel. 8 rows. | 7 charges (420.50, 250.00, 85.00, 180.00, 77.00, 150.00, 120.00 = 1,282.50) and 1 credit (-35.00 on 14/03 -> refund of 35.00 in Pharmacy, type expense, refund indicator set). Net expense 1,247.50. Categories: Groceries, Fuel, Pharmacy, Eating out, Pharmacy(refund), Unclassified (no rule), Unclassified (bit rule), Tools(1). |
| `imp-isracard-a.csv` (generic invented layout; the real structure is `imp-isracard-real.csv`, section 11) | Invented: Date, Business, OriginalAmount, OriginalCurrency, ChargeAmount, Notes, CardLabel. 3 rows. | The stored amount is the local-currency ChargeAmount: row 2 = 146.80 (not 40.00 USD). Categories: Groceries, Unclassified (no rule), Pharmacy. Requires the foreign-currency rule of QR-12. |
| `imp-max-a.csv` (generic invented layout; the real structure is `imp-max-real.csv`, section 11) | Invented: Date, Merchant, Amount, ProviderCategory, CardLabel. 3 rows. | ProviderCategory is ignored; categories come from the rules only: Groceries, Parking, Fuel. |
| `imp-cal-b.csv` | Cal-style second card (replaces the former Amex-style file; Amex is not a provider, D-071): TxnDate, Merchant, ChargeAmount, CardLabel. 3 rows. | 400.00 charge Courses(1); -100.00 credit -> refund of 100.00 in Courses(1); 95.00 Eating out. Net Courses 300.00. |
| `imp-ident-2.csv` | Cal-style. Two identical "Coffee Kiosk Nu 18.00" rows on 02/03/2026 plus one Beta Fuel 200.00. | 3 rows added (two distinct transactions with identical attributes). Re-import adds 0 and reports 3 duplicates. |
| `imp-ident-1.csv` | One Coffee Kiosk Nu 18.00 (same day) plus a new Alpha Market 55.00. | After `imp-ident-2.csv`: adds 1 (Alpha Market), skips 1 (the coffee row). |
| `imp-ident-3.csv` | Three identical Coffee Kiosk Nu rows. | After `imp-ident-2.csv`: adds exactly 1; total coffee rows = 3. Fresh: adds 3. |
| `imp-ovl-1.csv`, `imp-ovl-2.csv` | Cal-style, 10 rows each, 2026-03-01..10 and 2026-03-06..15. Rows 06..10 are identical in both. | ovl-1: 10 rows, total 930.00. Then ovl-2 adds 5 new rows (90.00 + 205.00 + 40.00 + 110.00 + 25.00 = 470.00) and skips 5 duplicates (210.00 + 15.00 + 80.00 + 45.00 + 70.00 = 420.00); ledger total 1,400.00; either import order gives the same 15 transactions. |
| `imp-ovl-1-shuffled.csv` | The 10 rows of ovl-1 in a different order. | Same 10 IDs as ovl-1 (order independence). |
| `imp-bad.csv` | Cal-style, header line 1, 8 data lines (2-9). | Valid: lines 2, 6, 9 (3 rows). Unparseable (5): line 3 impossible date 31/02/2026; line 4 amount "abc"; line 5 empty description; line 7 missing columns; line 8 date in ISO format (template says DD/MM/YYYY). Each reported with its line number and a reason; the 3 valid rows are importable after confirmation. |
| `imp-credits-bank.csv` | Poalei-style (DD/MM), 6 rows. | Row C-1 expense (bank fee, unclassified). C-2 credit "זיכוי עמלת ניהול" 15.00 -> refund (type expense, refund indicator), no rule: expense side, category "unclassified" (QR-03). C-3 credit "זכות Deposit Mystery" 200.00 -> income. C-4 "זיכוי Employer Payroll Alpha correction" 100.00 is the CONFLICT row (a refund wording and an income rule match): expected value blocked on QR-03. C-5 credit "Gamma Pharmacy" 40.00 matches the expense rule "pharm" -> refund in Pharmacy. C-6 credit "Employer Payroll Alpha" 8,000.00 -> income Salary (flag 1). |
| `imp-payapp.csv` | Cal-style, 6 rows. | "bit transfer Mu" -> Unclassified; "PAYBOX Alpha Market" -> Unclassified (paybox rule precedes market); "Alpha Market" -> Groceries; "Orbit Cafe" -> Unclassified by default (not the payment-app rule: whole-word matching); "Bitan Market" 44.00 -> Groceries; "paybox2 Market" 22.00 -> Groceries (not the word paybox, but "market" matches). |
| `imp-year-boundary.csv` | Cal-style, 4 rows on 30/12/2025, 31/12/2025, 01/01/2026, 02/01/2026 (100.00, 200.00, 300.00, 400.00). | Calendar 2025 = 300.00, 2026 = 700.00; period 2025-12-31..2026-01-01 contains 2 rows (200.00 + 300.00). |
| `imp-install-m1.csv`, `imp-install-m2.csv` | Invented installment case: same purchase date 10/01/2026, same merchant and charge amount 100.00, differing only in the Notes column ("payment 1 of 3" / "payment 2 of 3"), arriving in two different monthly files. | Both are genuine, different charges: importing m1 then m2 must add 1 + 1 rows (2 transactions). If m2 is skipped as a duplicate, money has been silently lost (QR-06). Behavior test only; which provider fields carry the payment number is an architecture decision (Q-007, Q-012). |
| `imp-legacy-overlap-cal.csv` | Cal-style, 6 rows: the Cal rows L01, L02, L03, L08, L09 of the legacy sheet (note the two identical 04/02/2026 rows) plus one new row (12/01/2026 Alpha Market 99.00), card label CARD-A mapped to account cal-1. | After migration of `legacy-sheet-2026.csv`: 5 duplicates skipped, 1 added (99.00); the ledger holds 25 rows. |
| `imp-legacy-overlap-discount.csv`, `imp-legacy-overlap-cal-refund.csv` | A Discount-style file (3 preamble lines, MM/DD/YYYY, account disc-main) with the bank rows L06 (card bill 1,185.75 on 01/28/2026) and L23 (own-savings transfer 1,000.00 on 03/28/2026), and a Cal-style file with the refund row L10 (-35.00 on 14/02/2026, CARD-A mapped to cal-1). | After migration of `legacy-sheet-2026.csv`: both files report only duplicates (3 duplicates, 0 added): refunds and internal transfers are rows in the legacy sheet and are recognized like any other row (owner decision 2026-12-16 f). |
| `imp-variants-cal.csv` | One row: description "  ALPHA   market " (leading/trailing/repeated spaces, upper case) and amount "420.5". | Under the normalization contract proposed in QR-13 this is the same transaction as line 2 of `imp-cal-a.csv` (Alpha Market 420.50 on 05/03/2026) and gets the same ID. If the owner rules that case or spacing matters, the expected result flips; the test is parameterized on the contract. |
| `bidi-descriptions.txt` | 5 mixed Hebrew / Latin / digit descriptions. | Display tests (TC-I18N): stored text is unchanged; rendered order is checked by golden screenshot per description. |

## 7 Legacy-sheet migration fixtures (invented structure of the old sheets)

- `legacy-sheet-2026.csv`: 24 rows (L01..L24), 2026-01-05 to 2026-03-31. Columns: row, date, provider, account, description, direction (income/expense), amount (a refund is a negative amount on an expense row; this convention is an ASSUMPTION flagged in QR-08), sub, flag, notes. Contains: two genuinely identical rows (L08, L09 Alpha Market 515.40 on 2026-02-04), a refund (L10, -35.00 Pharmacy), two unclassified rows (L12 150.00 and L21 77.00), a row the owner classified by hand although the rules would leave it unclassified (L14 "Mystery Kiosk Kappa" -> Groceries), internal transfers (L06 1,185.75; L23 1,000.00), a month-end bonus (L18 2026-03-31).
- `legacy-rules.csv`: 17 rows (15 expense, 2 income). Expense row 10 has an empty keyword (to be removed and reported); row 11 is an exact duplicate of row 5 (remove and report); row 13 repeats keyword "shop" with a different target than row 7 (NOT an exact duplicate: kept as is). Expected after migration (D-082): 13 rules from the sheet (11 expense, 2 income) behind the 2 seeded whole-word payment-app rules; the clean-up report lists 4 lines: removed = {expense position 10, expense position 11}, replaced by the seeded rules = {expense position 1 "bit", expense position 2 "paybox"}; the order of the rest is unchanged. Every legacy-sheet description other than L14 classifies, with these rules, to the category the sheet shows (L14 was classified by hand).
- `legacy-sheet-dropped-provider.csv` (added 2026-12-17, D-083): 3 invented rows L25..L27 of provider "Amex" (a provider that no longer exists, D-071), account amex-1, same columns as `legacy-sheet-2026.csv`: Beta Fuel 180.00 Fuel (2026-02-12), Alpha Market 95.00 Groceries (2026-02-20), Gamma Pharmacy -20.00 Pharmacy (2026-03-02, a refund as a negative expense row). Migrated together with DS-LEGACY the totals become Fuel Feb 180.00, Groceries Feb 1,202.80, Pharmacy Mar 40.00; every other cell is unchanged. Used by TC-MIG-034.
- `legacy-mapping.csv`: 14 sub-to-parent rows.

Expected migration result: 24 transactions, date range 2026-01-05..2026-03-31; 22 classified rows arrive approved, 2 (L12, L21) unapproved and "unclassified"; L14 keeps Groceries; the legacy rows get source "migrated".

Expected per-category per-month totals (the reconciliation target; signed, refund netted; this is the sheet's own arithmetic, original-date basis):

| Sub | 2026-01 | 2026-02 | 2026-03 |
|---|---:|---:|---:|
| Groceries | 420.50 | 1,107.80 (515.40 + 515.40 + 77.00) | 500.00 |
| Fuel | 250.00 | - | - |
| Pharmacy | 85.00 | -35.00 | 60.00 |
| Donations | 300.00 | - | 500.00 |
| Courses | - | 400.00 | - |
| Parking | - | - | 40.00 |
| Tools | - | - | 120.00 |
| Unclassified | - | 150.00 | 77.00 |
| Internal transfer | 1,185.75 | - | 1,000.00 |
| Salary | 8,000.00 | 8,000.00 | 10,000.00 |
| Rent income | 3,000.00 | - | 3,000.00 |

Dashboard-style totals after migration (internal transfers excluded): income 11,000.00 / 8,000.00 / 13,000.00; net expenses 1,055.50 / 1,622.80 / 1,297.00 (January: 420.50 + 250.00 + 85.00 + 300.00; February: 1,107.80 - 35.00 + 150.00 + 400.00 = 1,622.80; March: 500.00 + 500.00 + 40.00 + 77.00 + 120.00 + 60.00 = 1,297.00).

Because the reconciliation lists internal transfers and unclassified, it must include those categories even though the dashboard excludes internal transfers (QR-08).

## 8 Large-volume specification (generated, not stored)

To avoid committing large files, volume datasets are generated by a documented deterministic generator, so every builder produces the same data. Generator "LV1":

- Linear congruential generator: x(n+1) = (1,103,515,245 * x(n) + 12,345) mod 2^31; seed x(0) = 42. For row i (0-based) draw three successive values a, b, c.
- Date = 2026-01-01 + (a mod 365) days. Card label = "card-" + (a mod 3). Merchant = element (b mod 20) of the list: Alpha Market, Beta Fuel, Gamma Pharmacy, Delta Course Center, Epsilon Fund, Eta Restaurant, Theta Studio, Iota Parking, Kappa Kiosk, Lambda Store, Mu Cafe, Nu Kiosk, Xi Garage, Omicron Books, Pi Pizza, Rho Hardware, Sigma Laundry, Tau Taxi, Upsilon Toys, Phi Florist. Amount in cents = 100 + (c mod 49901) (1.00 to 500.00).
- Every row with i mod 25 = 24 is income: merchant "Employer Payroll Alpha", amount x 10.
- Every row with i mod 50 = 49 is an exact copy of the previous row (forces occurrence numbers); its own draws are still consumed.
- Reference checksums (to validate a builder's generator): N = 2,000: expense total 488,872.33, income total 97,191.20, first row 2026-07-07 card-0 "Epsilon Fund" 121.00, last row 2026-12-29 card-1 "Gamma Pharmacy" 415.58. N = 5,000: expense total 1,236,776.25, income total 247,927.90; rows per month Jan..Dec = 428, 390, 432, 404, 412, 421, 483, 407, 350, 435, 426, 412 (sum 5,000). N = 20,000: expense total 4,885,330.72, income total 986,412.60. (Sums include the copied rows.)
- Use: N = 5,000 as the dashboard/performance year (NFR-PERF-01); N = 2,000 rendered as a Cal-style file for the import timing test; N = 20,000 as a stress/regression load.

**Overlay "LV1+" (D-111).** The seed of M1-02 is LV1 with a classification overlay; amounts, dates and cards are unchanged, so the LV1 checksums above still hold. Walk the expense rows (income rows are skipped, copied rows count) in generation order and number them k = 1, 2, 3, ...; the first rule that matches wins:

| Rule | Row becomes |
|---|---|
| k is a multiple of 80 | unclassified (debit, category "unclassified") |
| k is a multiple of 60 | internal transfer (debit, category "internal transfer", excluded from totals) |
| k is a multiple of 40 | refund (a credit of the same amount in an expense category, reduces that category) |
| otherwise | an ordinary expense in a category chosen by the seed's fixed merchant-to-category table |

Reference checksums (validated by an independent script that follows the LV1 text): N = 5,000: 4,900 expense rows; 41 refunds 10,308.62; 61 internal transfers 18,138.77; 61 unclassified 15,356.19; 4,737 ordinary 1,192,972.67 (the four groups add up to the LV1 expense total 1,236,776.25); income 247,927.90; net expense (ordinary + unclassified - refunds, transfers excluded) 1,198,020.24. N = 2,000: 1,960 expense rows; 17 refunds 3,380.85; 24 transfers 7,947.82; 24 unclassified 7,240.11; 1,895 ordinary 470,303.55; net expense 474,162.81. N = 20,000: 19,600 expense rows; 163 refunds 38,919.61; 245 transfers 61,761.02; 245 unclassified 64,831.16; 18,947 ordinary 4,719,818.93; net expense 4,745,730.48.

## 9 Environment-dependent fixtures (generated by recipe)

These cannot be stored as plain text; the test setup generates them from the CSV sources:

1. `.xlsx` twins: convert any `imp-*.csv` to .xlsx with the same cell text (dates as text) and again with true date cells and numeric amount cells. The pair must import identically (same IDs, same amounts).
2. Windows-1255 encoded and UTF-8-with-BOM copies of `imp-credits-bank.csv` (Hebrew text), to check encoding handling (TC-IMP-015, FR-IMP-15#2): also a UTF-16 LE copy with a byte-order mark, a UTF-8 copy without one, a copy that is UTF-8 in its first half and Windows-1255 in its second, and a copy with an undefined Windows-1255 byte.
3. Renamed copies of `imp-cal-a.csv` with the names `a.csv`, `export (1).csv`, and a name containing a unique canary string (see test-data.md section 6) for the "file name never in logs" tests.
4. Oversized and malformed files: a text file renamed .csv, a .xlsx with a corrupted zip, a file larger than the documented limit, an .xls renamed .xlsx.
5. A "canary content" copy of `imp-cal-a.csv` whose merchant column holds a unique canary string, for the no-retention scans.

## 10 Added 2026-12-16 (owner decisions D-043 to D-059, PRD round 2)

Exact charity vectors (ADR 0015 C1 to C6; extra = 10 unless stated):
- `ds-chr-neg.csv` (August 2026): flagged income 1,000.00, flagged expenses 1,600.00 -> base -600.00, ma'aser -60.00, extra -60.00, total required -120.00 (FR-CHR-02#3, D-058). Running balance end of August (opening 0): -120.00 (negative = overpaid).
- `ds-chr-c3.csv` (September 2026, extra 12.34): base 1,234.56 -> ma'aser 123.456000, extra 152.344704, total 275.800704 (vector C3). Shown with option A as 275.800704.
- `ds-chr-c45.csv` (October and November 2026, extra 10): October flagged income 1,000.00, flagged expenses 3,000.00 -> base -2,000.00, ma'aser -200.00, extra -200.00, required -400.00 (C4); donation 300.00 in October -> running balance -700.00; November base 500.00 -> required 100.00 (C5), balance -600.00; October and November as one period: base -1,500.00, required -300.00 = -400.00 + 100.00 (C6).
- Existing: `ds-chr-round.csv` gives the FR-CHR-03#4/#5 cases (100.03 -> 10.003, 10.003, 20.006; two months 40.012).

Installments (card layout with a billing date and installment columns; PurchaseDate DD/MM/YYYY):
- `imp-install2-m1.csv` (3 rows): installment 1 of 3 of "Gamma Appliances" (purchase 10/01/2026, billing 02/02/2026, 100.00), a non-installment "Alpha Market" 50.00 (purchase 12/01, billing 02/02), a non-installment "Beta Fuel" 200.00 (purchase 05/02, billing 02/03). Expected: 3 added; the installment row has original date 2026-01-10, effective date 2026-02-02, source "import", reason "installment"; the two other rows have NO effective date although they have a billing date.
- `imp-install2-m2.csv` (2 rows): installment 2 of 3 (purchase 10/01/2026, billing 02/03/2026) and an "Alpha Market" 70.00 (06/03). After m1: 2 added; installment 2 has original date 2026-01-10, effective 2026-03-02; the preview says "1 row dated in earlier months" (January, earlier than the latest imported date 2026-02-05 of this card) and counts how many of those fall in months with approved transactions.
- `imp-install2-m3.csv` (1 row): installment 3 of 3 without a billing date: added with an empty effective date and listed in the report as "installment without billing date".
- Re-importing m1 after m2: 0 added (3 duplicates). Two installments of one deal (1 of 3, 2 of 3) never share an ID; the legacy installment `legacy-sheet-install.csv` (one row, no installment number) is handled only by the adoption step.
- The older `imp-install-m1.csv` / `imp-install-m2.csv` (Notes column only) are superseded by these files and kept for history.

Adoption and precision:
- `imp-adoption-cal.csv` (after migrating DS-LEGACY): "Alpha Market Branch 3" 500.00 on 05/03/2026 (candidate for legacy L16), "GAMMA PHARMACY LTD" 60.00 on 29/03/2026 (candidate for legacy L24), "Parking Iota" 41.00 on 12/03/2026 (amount differs from L20 40.00: no candidate). Preview: confirmed duplicates by ID 0, proposed adoptions 2, new 1. Confirm all: the two legacy rows are re-keyed (audited old/new ID), nothing inserted for them, 1 new row, ledger 25 rows. Reject all: 3 rows inserted, ledger 27 rows, legacy rows still marked legacy.
- `imp-sameday-cal.csv` (after `imp-cal-a.csv`): 3 new rows; two fall on dates (05/03, 07/03) that already hold rows of the earlier batch: the preview warns "2 of 3 rows fall on dates that already hold transactions of another batch".
- `imp-precision.csv`: "12.30" and "12.350" (= 12.35 exactly) and "1,234.5" (= 1234.50) are accepted; "12.345" on line 3 is rejected as unparseable with reason `amount_precision`; nothing rounded.
- Reconciliation report extras for DS-LEGACY (section 7): refunds listed per month: February count 1, total 35.00 (L10); internal transfers listed per month outside the category totals: January count 1, total 1,185.75 (L06), March count 1, total 1,000.00 (L23); unclassified own lines: February 150.00 (L12), March 77.00 (L21).

## 11 Real provider structure, invented values (samples of 2026-12-16, `reference/import-formats.md`)

The owner's real Isracard and Max exports are .xlsx files with a preamble, one header, data rows and a footer. The fixtures below copy only that STRUCTURE with invented values. They are written as CSV text for reading and review; the test setup converts them to .xlsx (dates as TEXT cells, amounts as NUMBER cells, one sheet) with the recipe of section 9. Placeholders `{VOUCHER9A}` and `{VOUCHER9B}` are replaced by the setup with 9-digit strings generated at run time (they are not stored here because 9-digit sequences are blocked by the repository scan); `HOLDER-NAME-CANARY` stands for the card holder's name line and is a canary, never a name.

- `imp-isracard-real.csv`: 9 preamble lines (statement title with month and year; card product line ending in the invented last four digits `0001`; the holder line `HOLDER-NAME-CANARY`; a total-charge line; blank lines), header on line 10 (purchase date, business name, transaction amount, transaction currency, charge amount, charge currency, voucher number, additional details), 4 data rows on lines 11 to 14, a blank line, then a legal-text footer. Dates `dd.mm.yy`. Expected: header found by position or marker; 4 rows read; the footer and preamble are not transactions; account = the card whose last four digits are in the preamble (0001), one file = one card; dates 12.03.26 -> 2026-03-12, 15.03.26 -> 2026-03-15, 01.04.26 -> 2026-04-01, 20.04.26 -> 2026-04-20 (two-digit year read as 20yy); amounts exact (123.50; 60.00; 146.80 charged for a 40.00 USD row [foreign currency UNVERIFIED]; 70.00); voucher numbers go to `provider_ref` only and do not change IDs; the row with charge currency USD (line 14) is reported (charge currency must be the shekel); no row has a billing date (so no automatic effective date); the holder line is never read, stored or logged.
- `imp-max-real.csv`: 3 preamble lines (all users, all cards, month and year), header on line 4 (transaction date, business name, category, card last four digits, transaction type, charge amount, charge currency, original amount, original currency, billing date, notes, tags, discount club, bank key, execution mode, exchange rate), 3 data rows on lines 5 to 7 (two cards `0001` and `0002`), footer total row. Dates `dd-mm-yyyy` for the transaction date and the billing date. Expected: 3 rows; accounts mapped per row by last four digits (two accounts from one file); original date = transaction (purchase) date: 2026-03-12, 2026-03-13, 2026-03-20; billing date typed field 2026-04-02 (all three); the provider category column is ignored and never stored; no automatic effective date (no installment); the total row is not a transaction; no voucher or reference (reference mode none).
- `imp-max-real-overlap.csv`: the same 3 rows as `imp-max-real.csv` in a different order plus one new row (21-03-2026 Alpha Market 33.00, card 0001): 3 duplicates by ID, 1 added.
- `imp-isracard-real-variant.csv`: the first two data rows of `imp-isracard-real.csv` with different voucher numbers (placeholders replaced independently in each file, so the values differ from those of the main file): both are duplicates (the voucher is not part of the ID).
- Bad-date variants for the date patterns are described in TC-IMP-008 (generated: `31.02.26`, `12.13.26`, `12.03.2026` in an Isracard file, `12-03-26` in a Max file, `2026-03-12` ISO).

## 12 Real structure of Cal, Discount, Poalei and the legacy sheet, invented values (samples of 2026-12-20)

The owner's Cal, Discount and Poalei Agudat Israel exports are .xlsx files; the layouts are described in `reference/import-formats.md` and the legacy sheet in `architecture/migration-spec.md` section 2.1. The fixtures below copy only the STRUCTURE (preamble lines, header words exactly as in the file, column order, sign conventions, footer) with invented values; the real files stay outside the repository. Canaries stand for every personal line: `HOLDER-NAME-CANARY` and `HOLDER-NAME-CANARY-2` for holder names, `ACCOUNT-CANARY` and `PREVIOUS-ACCOUNT-CANARY` for account numbers; a template must never read, store or log those lines. Card last four digits (`0001`, `0002`) and the wallet token (`0101`) are invented.

Unlike Isracard and Max, these three providers store dates as TRUE date cells, not text. The CSV sources therefore write dates as ISO `yyyy-mm-dd`; the test setup writes them as date cells with the provider's number format (Cal `d/m/yy`, Discount `mm-dd-yy`, Poalei `dd/mm/yyyy`) and amounts as number cells (recipe of section 9). A reader must use the cell value, never the displayed text: the Discount format `mm-dd-yy` shows month first, and its amount format `#,##0` hides decimals.

- `imp-cal-real.csv`: one sheet; "row" below means the spreadsheet row (the header cells are quoted and span several text lines of the CSV); row 1 is a title merged over columns A to H (holder name and the linked bank account, both canaries); header on row 2, each label with an embedded line break (transaction date, business name, amount in shekels, card, billing date, transaction type, digital-wallet card id, notes); 10 data rows on rows 3 to 12; a blank row; a totals row (label in B, number in C, disclaimer in D); an information row in A. Expected: 10 rows; the title, totals and information rows are not transactions; account per row from the last four digits at the end of the card cell (two accounts, `0001` and `0002`, from one file); original date = column A; billing date from column E where present (2026-04-02, 2026-03-02, 2026-02-02), empty on the pending row (row 6) and on both installment rows (rows 8, 9); amount sign: positive = debit, negative = credit (row 7 credit 359.00, type "credit"; row 11 credit 500.00, type "stopped installment deal"); row 12 is a zero-amount row (type "services") and is stored (D-088); rows 8 and 9 are identical (same date, business, amount, card, notes) and get occurrence numbers 1 and 2 (ADR 0013); row 5 keeps the foreign-currency note as text and the shekel amount 34.30 as the ledger amount; the wallet id (row 4) is never used for the account; the totals row (407.80, the three rows billed 2026-04-02) is informational only. UNVERIFIED (for M7, not tested yet): whether pending rows are imported, how installment rows relate to the "immediate charge" and "stopped installment deal" rows (rows 8 to 11 copy the pattern seen in the sample), and the installment number (the sample shows only the total count in the notes, never "n of N").
- `imp-discount-real.csv`: one sheet; 7 preamble lines (title, `N/A` lines, the account line with two holder canaries, the previous-account line, the "recent transactions" section title); header on line 8 (date, value date, description, signed amount, balance, reference, fee, channel; two labels end with a space); 5 data rows on lines 9 to 13, newest first; then a second section ("future transactions": title, `N/A`, its own header on line 16, one row on line 17). Expected: 5 rows; stop at the "future transactions" title, so line 17 is never imported; original date = column A (line 10: date 2026-03-18, value date 2026-03-20); one signed amount column: positive = credit, negative = debit; line 9 amount -643.50 read exactly although the number format shows no decimals; references are text with trailing spaces, trimmed (`5001` to `5005`); the balance column is informational and consistent row to row (newest first); the fee and channel columns are informational (in the sample their header labels do not match their content, so a template must not rely on them). One file = one account (account from the template's mapping, never from the canary line).
- `imp-poalei-real.csv`: one sheet; line 1 empty; 4 preamble lines (title, account line with a canary and the export date-time, account type line, period line); header on line 6 starting in column B (balance, value date, credit, debit, description padded with spaces, reference, action-type code, date); 7 data rows on lines 7 to 13, oldest first; no footer. Column A is empty on every line. Expected: 7 rows; original date = column I; separate credit (D) and debit (E) columns, the other one empty; references and action-type codes are text; the balance column shows the day's closing balance only on the last row of each date and 0 on the other rows (as in the sample; UNVERIFIED because the sample looked hand-edited); two rows on 2026-03-02 share reference `70001` (card-bill debits) and the reference is not unique, so it is never part of the ID. The card-bill rows ("by authorization Cal") and the transfer row (action type 272) are candidates for the internal-transfer rule (classification, not parsing).
- `legacy-sheet-real.csv`: the owner's legacy data sheet as described on 2026-12-20: header on line 1 (unique id, date, amount, description, source, category, expense/income, relevant for ma'aser, notes); 6 rows. Dates `dd/mm/yyyy`; amounts written with a shekel sign and positive for both directions (`₪15000` has no decimals); direction from the expense/income column; the ma'aser flag is "yes" or empty; the source column is a free label (card product with last four digits, a bank short name, or the dropped provider American Express); direction comes only from the expense/income column (owner, 2026-12-20); the unique id is empty on most rows, and a filled one has the form `PROVIDER_yyyy-mm-dd_<reference>` (line 7: `CAL_2026-01-03_12345678`, an invented reference). Expected for line 7: the id is not part of the transaction ID and does not change it. Expected: line 2 is dated 2025 and is reported, not imported (D-011), and its source is the dropped provider (D-083); lines 3 to 7 are read; the 15000 row is income with the ma'aser flag; whether the amount cell in the real sheet is a number with a currency format or text is UNVERIFIED (the owner pasted text).
- `legacy-sheet-mini.csv` (added 2026-12-21, M8-01): 18 invented lines in the structure of `legacy-sheet-real.csv`, for the legacy reader test (TC-MIG-019 vectors): a 2025 row and a 2026 row with the shekel sign and a thousands separator, an income-word refund row, an empty category cell, a zero amount, a blank line, a repeated header line, rows dated 2025-12-30 and 2027-01-02, and four unreadable rows (impossible date, three-decimal amount, unknown direction word, unknown flag word).
