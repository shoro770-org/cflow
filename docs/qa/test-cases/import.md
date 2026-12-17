# Test cases: import and dedupe (TC-IMP)

Status: draft
Date: 2026-12-15
Owner: QA lead

Files are in `../fixtures/`; expected parse results are in `../fixtures/README.md` section 6. Rule set `ds-rules.csv` is loaded unless stated. "Import" means upload, preview, confirm. Provider layouts are the invented ones; cases marked [BLOCKED: Q-007] are repeated on structure-only copies of the real layouts when they exist.

## A. Upload, provider, template

**TC-IMP-001** CSV accepted for every provider  
Pri: P1 | Level: E | Req: FR-IMP-01#1 | Data: imp-discount-a, imp-poalei-a, imp-cal-a, imp-isracard-a, imp-max-a, imp-cal-b  
Steps: for each file choose its provider, upload, reach the preview.  
Expect: preview appears with the row counts of fixtures/README 6 (8, 5, 8, 3, 3, 3 rows; 0 unparseable).

**TC-IMP-002** XLSX accepted for every provider  
Pri: P1 | Level: E | Req: FR-IMP-01#1 | Data: .xlsx twins of the six files (DS-GEN item 1), both text-cell and true date/number-cell variants  
Expect: every twin gives the same preview counts, the same parsed dates and amounts and the same transaction IDs as its CSV (compare IDs after import in a throwaway store).

**TC-IMP-003** Unsupported types rejected without side effects  
Pri: P0 | Level: E+I | Req: FR-IMP-01#1, NFR-SEC-03#1 | Data: DS-GEN item 4 (.txt, .pdf, .exe renamed .csv, .xls renamed .xlsx, empty file)  
Steps: upload each.  
Expect: a clear message naming the problem class (not the file contents); the ledger, history and counts unchanged; no residue (TC-IMP-052). The message and any log line do not contain the file name.

**TC-IMP-004** Provider must be confirmed  
Pri: P1 | Level: E | Req: FR-IMP-02#1 | Data: imp-cal-a  
Steps: upload without choosing a provider; try Continue.  
Expect: Continue is disabled or refused with a message; nothing is staged under a default provider.

**TC-IMP-005** Auto-detect only suggests  
Pri: P1 | Level: E | Req: FR-IMP-02#1 | Data: imp-cal-a, imp-discount-a  
Steps: upload imp-cal-a; read the suggestion; choose a different provider (Discount); continue.  
Expect: the suggestion is shown as a suggestion; the user's choice is kept and used (the Discount template is applied and the result is whatever that template yields, see TC-IMP-033); auto-detect never changes the selection silently, including after a page reload of the preview.

**TC-IMP-006** Wrong auto-detect corrected before import  
Pri: P1 | Level: E | Req: FR-IMP-02#1 | Data: imp-poalei-a  
Steps: upload; if the suggestion is not Poalei choose Poalei; continue; import.  
Expect: the 5 rows are stored as Poalei rows with the dates of fixtures/README 6.

**TC-IMP-007** Trimmed sample per provider imports into the unified format  
Pri: P0 | Level: E+I | Req: FR-IMP-03#1, FR-IMP-03#8 | Data: all six provider files  
Expect: per file, after import the stored rows equal the expected rows of fixtures/README 6: date, positive amount, type, refund indicator, description. Discount: 8 rows (income 8,000.00; 1,500.00; 3,000.00 and expenses 300.00; 1,200.00; 250.00; 1,234.50; 600.00). Cal: net expense 1,247.50. second Cal card (imp-cal-b): net Courses 300.00. Isracard row 2 has amount 146.80.

**TC-IMP-008** Discount dates are MM/DD/YYYY  
Pri: P0 | Level: U+E | Req: FR-IMP-03#1, BR-11 | Data: imp-discount-a  
Expect: 03/04/2026 -> 2026-03-04; 03/05/2026 -> 2026-03-05; 03/14/2026 -> 2026-03-14; 04/02/2026 -> 2026-04-02. No Discount row is read as DD/MM (no 3 April, no 4 February) and none is rejected for "month 14".

**TC-IMP-009** Date patterns of the other providers  
Pri: P0 | Level: U+E | Req: FR-IMP-03#1, BR-11 | Data: imp-poalei-a, imp-cal-a, imp-isracard-real, imp-max-real (the PRD's "DD/MM/YYYY for all others" is a simplification: real separators and year lengths differ, import-formats.md)  
Expect: Poalei and Cal (layouts unverified, invented DD/MM/YYYY): 04/03/2026 -> 2026-03-04 (the same text is 2026-04-03 in a Discount file); Isracard `dd.mm.yy`: 12.03.26 -> 2026-03-12; Max `dd-mm-yyyy`: 12-03-2026 -> 2026-03-12; each provider's pattern is part of its template and no provider's dates are tried against another's pattern. See TC-IMP-068 for rejected forms.

**TC-IMP-010** Amount sign and type per provider  
Pri: P0 | Level: U+E | Req: FR-IMP-03#1, FR-IMP-08#1, FR-IMP-15#4 | Data: imp-cal-a, imp-discount-a  
Expect: Cal: positive ChargeAmount = expense; -35.00 = credit stored as amount 35.00, type expense, refund indicator set. Discount/Poalei: Debit column = expense, Credit column = credit; amounts stored positive. No stored amount is negative.

**TC-IMP-011** Preamble rows skipped; header found  
Pri: P1 | Level: U+E | Req: FR-IMP-03#1, FR-IMP-03#5 | Data: imp-discount-a  
Expect: the 3 preamble lines (title, account label, blank) are skipped by the template; header recognized on line 4; first data row on line 5; parse errors (if any) report physical line numbers (header = line 4).

**TC-IMP-012** Foreign-currency card row stores the local billed amount  
Pri: P0 | Level: U+E | Req: FR-IMP-03#1, FR-SET-03, FR-IMP-15#4 | Data: imp-isracard-a (row 2: 40.00 USD, ChargeAmount 146.80)  
Expect: stored amount 146.80 (currency is local in V1); the original currency amount is not added to totals; description unchanged. [PROPOSED: QR-12; BLOCKED: Q-007 for the real column names; the card date is the purchase date, decided 2026-12-16]

**TC-IMP-013** Provider category column is ignored  
Pri: P2 | Level: E | Req: FR-IMP-03#1, FR-IMP-03#7, FR-IMP-07#3 | Data: imp-max-a  
Expect: categories come only from the rules: "Alpha Market" -> Groceries, "Parking Iota" -> Parking, "Beta Fuel" -> Fuel; the "...-provider" values appear nowhere in the stored rows (also for imp-max-real, TC-IMP-067).

**TC-IMP-014** Number formats  
Pri: P1 | Level: U | Req: FR-IMP-03#1 | Data: imp-discount-a line 10 ("1,234.50"), imp-variants-cal ("420.5")  
Expect: "1,234.50" -> 1234.50; "420.5" -> 420.50; numeric cells 1234.5 -> 1234.50; trailing/leading spaces ignored; "1.234,50" (European) is rejected as unparseable unless the template declares that format [PROPOSED: QR-12].

**TC-IMP-015** CSV encoding is detected by fixed rules (D-073)  
Pri: P1 | Level: U+I | Req: FR-IMP-15#2, FR-IMP-01#1, FR-IMP-03#1 | Data: DS-GEN item 2 (copies of imp-credits-bank: UTF-8 with BOM, UTF-16 LE with BOM, UTF-8 without BOM, Windows-1255 without BOM; plus a pure-ASCII copy, a copy with the first half UTF-8 and the second half Windows-1255, and a copy with the undefined Windows-1255 byte 0xD9 after a lone 0xE9)  
Steps: import each file (provider Discount template, same columns).  
Expect: the decision order is: (1) a byte-order mark is respected (UTF-8 and UTF-16 LE copies decode correctly, the BOM never appears in the first header cell); (2) without a BOM, strict UTF-8 is tried first (the UTF-8 copy and the ASCII copy decode); (3) otherwise Windows-1255 (the Windows-1255 copy decodes). All four valid copies give the same Hebrew descriptions (the Hebrew fee-credit description of the file intact) and the same transaction IDs. A file that fits neither (the mixed copy, the copy with the undefined byte) is rejected as a whole with a clear file-level message, no row is imported, and no garbage text is stored (TC-IMP-052 residue check). A strict-UTF-8 file is never decoded as Windows-1255 (no mojibake).

## B. Dedupe, overlap, identical rows (behavior detail in `../id-algorithm-test-vectors.md`)

**TC-IMP-016** Overlapping files add only the non-overlapping rows  
Pri: P0 | Level: E+I | Req: FR-IMP-06#1, FR-IMP-12#1 | Data: imp-ovl-1, imp-ovl-2  
Steps: import ovl-1 (10 rows); import ovl-2.  
Expect: ovl-1: 10 added, 0 duplicates, total 930.00. ovl-2: 5 added (90.00, 205.00, 40.00, 110.00, 25.00 = 470.00), 5 skipped as duplicates (210.00, 15.00, 80.00, 45.00, 70.00 = 420.00). Ledger: 15 rows, 1,400.00. Reverse import order gives the same 15 rows and total.

**TC-IMP-017** Same file twice  
Pri: P0 | Level: E+I | Req: FR-IMP-06#1 | Data: imp-cal-a  
Expect: first import adds 8; the second reports 0 added, 8 duplicates, 0 unparseable; ledger still 8 rows; totals unchanged.

**TC-IMP-018** Identical rows within one file are both kept  
Pri: P0 | Level: E+I | Req: FR-IMP-06#2, FR-IMP-12#2, FR-IMP-12#4 | Data: imp-ident-2  
Expect: 3 rows added (2 x "Coffee Kiosk Nu" 18.00 on 2026-03-02 plus Beta Fuel 200.00); the ledger lists two separate coffee rows with different IDs and total 36.00 for them. Re-import: 0 added, 3 duplicates.

**TC-IMP-019** Partial export containing one of two identical rows adds none  
Pri: P0 | Level: E+I | Req: FR-IMP-12#5 | Data: imp-ident-2, then imp-ident-1  
Expect: after ident-2 (3 rows) importing ident-1 adds exactly 1 (Alpha Market 55.00) and skips 1 (the coffee row); the ledger still holds 2 coffee rows (not 1, not 3). The report notes the identical-row group (file has 1, ledger has 2).

**TC-IMP-020** Three identical rows after two add exactly one  
Pri: P0 | Level: E+I | Req: FR-IMP-12#6 | Data: imp-ident-2, then imp-ident-3  
Expect: ident-3 reports 1 added and 2 duplicates; the ledger holds 3 coffee rows. Into an empty store ident-3 adds 3. Importing ident-3 then ident-2 leaves 3 coffee rows and adds 0 on the second.

**TC-IMP-021** A duplicate leaves the existing record completely untouched  
Pri: P0 | Level: I+E | Req: FR-IMP-06#3, FR-IMP-06#4, FR-RUL-05#2, FR-IMP-07#2 | Data: imp-cal-a  
Pre: import imp-cal-a. Then change: row "Mystery Kiosk Kappa" -> Food/Groceries flag 0 (manual) with note "checked"; row "bit transfer Lambda" -> Food/Eating out flag 0 (manual); row "Zeta Tools" notes "keep"; approve "Alpha Market"; set effective date 2026-04-01 on "Beta Fuel".  
Steps: re-import imp-cal-a.  
Expect: 0 added, 8 duplicates. Every field of every stored row (category, parent, flag, notes, classification source, approval state, effective date, batch reference, audit history) is byte-for-byte as before; the classification step ran on 0 rows (log a counter or inspect the audit: no classification entries created); no audit entry for the duplicates.

**TC-IMP-022** Payment-app row manually classified stays so after re-import  
Pri: P0 | Level: E+I | Req: FR-RUL-05#3, FR-IMP-06#4, D-015 | Data: imp-payapp  
Steps: import (rows 1 and 2 become unclassified by the early rule); classify "bit transfer Mu" manually as Food/Groceries; re-import the same file.  
Expect: re-import: 0 added, 6 duplicates; "bit transfer Mu" remains Groceries/manual; "PAYBOX Alpha Market" and "Orbit Cafe" remain unclassified; none re-derived by rules.

**TC-IMP-023** Report lists duplicates separately, with the matching existing ID per row  
Pri: P1 | Level: E | Req: FR-IMP-06#5 | Data: imp-ovl-1, imp-ovl-2  
Expect: the ovl-2 preview and the stored report show "5 duplicates skipped" separate from "5 added" and "0 unparseable"; each duplicate row lists its line number and the ID of the existing transaction it matches; clicking an ID opens that transaction.

**TC-IMP-024** A skipped duplicate keeps its effective date and approval  
Pri: P0 | Level: I | Req: FR-IMP-06#6, FR-DATE-03#2, FR-APR-08#1 | Data: imp-cal-a  
Pre: after TC-IMP-021 setup (one row approved, one row with effective date).  
Expect: after re-import the approved row is still approved, the unapproved rows still unapproved, the effective date 2026-04-01 still set; the original date unchanged.

**TC-IMP-025** Classification runs only on newly added rows  
Pri: P0 | Level: I | Req: FR-IMP-07#2, FR-IMP-07#1 | Data: imp-ovl-1, imp-ovl-2, rule set with a changed rule  
Steps: import ovl-1; change rule "market" target to Home/Maintenance (rows are unapproved); import ovl-2.  
Expect: the 2 new Alpha Market rows of ovl-2 (03-11 90.00, 03-14 110.00) are classified with the NEW rule (Maintenance); the 3 old Alpha Market rows of ovl-1 (03-01, 03-05, 03-08) keep Groceries (the import does not re-classify them); the 5 duplicate rows (including the Alpha Market row of 03-08) are untouched.

**TC-IMP-026** Unmatched rows are "unclassified" with no guessing  
Pri: P0 | Level: E+U | Req: FR-IMP-07#3, FR-RUL-02#2, BR-27 | Data: imp-discount-a (Zeta Kiosk), imp-cal-a (Mystery Kiosk Kappa)  
Expect: stored category Unclassified/Unclassified with a flag value (0); no suggestion, similarity hint or "suggested category" field in the preview, the ledger or the API output; classification source shows "default" (no rule), not "manual".

**TC-IMP-027** Every new row ends with a category and a flag  
Pri: P0 | Level: I | Req: FR-IMP-07#1, FR-IMP-08#1 | Data: all provider files  
Expect: after importing all six files, a query for rows with null category, null flag, null type, null refund indicator, null date, null amount, null provider/account, null batch reference returns 0 rows.

## C. Preview, errors, unified row

**TC-IMP-028** Preview shows counts and a sample; nothing written before confirm  
Pri: P0 | Level: E+I | Req: FR-IMP-05#1 | Data: imp-ovl-1 (imported), imp-ovl-2 (previewed)  
Steps: upload ovl-2; read the preview; inspect the ledger before confirming; then Cancel.  
Expect: preview shows new 5, duplicate 5, unparseable 0 and a sample of rows; before confirm the ledger still has 10 rows and the history has 1 batch; after Cancel the ledger is unchanged (10 rows), the history unchanged, and no staged data remains (TC-IMP-051).

**TC-IMP-029** Preview shows identical-row groups  
Pri: P1 | Level: E | Req: FR-IMP-12#4, FR-IMP-05#3, R-007 | Data: imp-ident-2, then imp-ident-3  
Expect: the preview of ident-3 lists the group "Coffee Kiosk Nu 18.00, 2026-03-02": 3 in the file, 2 already in the ledger, 1 to add, so odd counts are visible before the commit.

**TC-IMP-030** Unparseable rows reported with row number and reason  
Pri: P0 | Level: E+I | Req: FR-IMP-09#1, FR-IMP-15#4 | Data: imp-bad  
Expect: preview: 3 valid, 5 unparseable. The list names line 3 (impossible date), 4 (amount not a number), 5 (empty description), 7 (missing columns), 8 (date not in the template format), each with a human-readable reason; no row silently dropped (valid + unparseable = 8 data lines).

**TC-IMP-031** Valid rows still importable after confirmation  
Pri: P0 | Level: E | Req: FR-IMP-09#1 | Data: imp-bad  
Steps: confirm the import.  
Expect: 3 rows stored (Alpha Market 50.00 on 05/03, Gamma Pharmacy 30.00 on 09/03, Parking Iota 15.00 on 12/03); the history shows 3 added, 0 duplicates, 5 unparseable; the reasons are in the report and contain no file name or file content beyond the row number and reason code.

**TC-IMP-032** A file with only unparseable rows  
Pri: P1 | Level: E | Req: FR-IMP-09#1 | Data: imp-bad reduced to its 5 bad rows  
Expect: preview shows 0 new, 0 duplicate, 5 unparseable; Confirm is disabled or imports an empty batch only if the product explicitly defines that (then the history shows a batch with 0 added); either way the ledger is unchanged. [QR-31]

**TC-IMP-033** Wrong provider selected: garbage is not silently imported  
Pri: P1 | Level: E | Req: FR-IMP-02#1, FR-IMP-09#1, FR-IMP-15#4 | Data: imp-cal-a uploaded with provider = Discount  
Expect: the preview shows most or all rows unparseable (or a clear warning that the header does not match the template); the user is not led to import 8 mis-parsed rows without a warning. [PROPOSED: QR-12]

**TC-IMP-034** Unified row has every required field  
Pri: P0 | Level: I | Req: FR-IMP-08#1 | Data: imp-discount-a  
Expect: each stored row has ID, date, positive amount, type, refund indicator, description, provider, account/card, category (parent and sub), ma'aser flag, notes (may be empty), batch reference, effective date (empty), approval state (unapproved).

**TC-IMP-035** No negative amounts  
Pri: P0 | Level: I | Req: FR-IMP-08#1 | Data: imp-cal-a (credit row), a file with "-5.00" in a debit column  
Expect: stored amounts all >= 0; the card credit has amount 35.00 with refund indicator; a negative number in a debit column is handled by the documented rule (rejected as unparseable or treated as a credit), never stored as -5.00. [QR-12]

**TC-IMP-036** Every row traces to its batch  
Pri: P0 | Level: I | Req: FR-IMP-08#3, FR-IMP-10#2 | Data: imp-ovl-1, imp-ovl-2  
Expect: each of the 15 rows carries the batch reference of the import that created it (10 + 5); the history opens a batch and lists exactly its rows; no row without a batch reference exists.

**TC-IMP-037** New rows have no effective date and are unapproved  
Pri: P0 | Level: I | Req: FR-IMP-08#4, FR-APR-01#1 | Data: any import  
Expect: every newly imported row is unapproved; its effective date is empty, except an installment row with a billing date (automatic effective date, TC-DATE-022).

**TC-IMP-038** Refund indicator never combined with income  
Pri: P0 | Level: I | Req: FR-IMP-08#2 | Data: imp-cal-a, imp-cal-b, imp-credits-bank  
Expect: no stored row has type income AND refund indicator set; every row with the refund indicator has type expense and contributes negatively to totals (second Cal card: Courses net 300.00; Cal Pharmacy net 50.00).

**TC-IMP-039** Stale preview and concurrent commits [NON-V1: D-066, exploratory only]  
Pri: P0 | Level: I | Req: FR-IMP-06#1, FR-IMP-12#1 | Data: imp-ovl-1, imp-ovl-2  
Steps: user A previews ovl-2 (5 new). Before A confirms, user B imports ovl-2 completely. A confirms.  
Expect: A's commit re-checks IDs: 0 added, 10 duplicates (or A is told the preview is stale and must be refreshed); never 5 duplicate rows; the ledger has 15 rows. Repeat with both users confirming at the same instant: exactly 15 rows. [QR-09]

## D. Credits and refunds

**TC-IMP-040** Card credits: a rule decides; an unmatched card credit is unclassified and provisionally a refund  
Pri: P0 | Level: E+I | Req: FR-IMP-14#2, FR-IMP-14#5, FR-IMP-08#2, BR-19, BR-24 | Data: imp-cal-a (-35.00 Pharmacy), imp-cal-b (-100.00 Courses), plus a generated card credit "Mystery Kiosk Kappa" -20.00  
Expect (D-043, decision table rows 2 and 5): the Pharmacy credit matches expense rule "pharm" -> refund in Health/Pharmacy (type expense, refund indicator set, Pharmacy net 85.00 - 35.00 = 50.00); the second-card credit matches "course" -> refund in Courses (net 300.00); the unmatched credit is stored as Unclassified with the "unclassified" badge and counted provisionally as a refund (-20.00 on expenses, not income). Card credits are no longer refunds by text or by source alone: classified into an income-side category a card credit becomes income (TC-IMP-044).

**TC-IMP-041** Bank credit with the refund wording and no rule: unclassified, provisionally a refund  
Pri: P0 | Level: E+I | Req: FR-IMP-14#3 | Data: imp-credits-bank (C-2 "זיכוי עמלת ניהול" 15.00)  
Expect (row 3): stored in Unclassified with a visible "unclassified" badge, counted provisionally as a refund: the March expense total is lowered by 15.00 and income is unchanged; it appears in the work queue.

**TC-IMP-042** Bank credit without the refund wording and no rule: unclassified, provisionally income  
Pri: P0 | Level: E+I | Req: FR-IMP-14#4 | Data: imp-credits-bank (C-3 "זכות Deposit Mystery" 200.00)  
Expect (row 4): Unclassified with the badge, counted provisionally as income (+200.00 on income); in the work queue.

**TC-IMP-043** A matching rule wins; the kind of the matched category decides; credits search income rules first  
Pri: P0 | Level: E+I | Req: FR-IMP-14#1, FR-IMP-14#2, FR-RUL-01#2, FR-IMP-08#2 | Data: imp-credits-bank (C-5, C-6), ds-rules, generated credit "Payroll Market Alpha" 10.00  
Expect: C-6 "Employer Payroll Alpha" 8,000.00 matches income rule "payroll" -> income, Work/Salary, flag 1 (row 1); C-5 "Gamma Pharmacy" 40.00 matches no income rule, then expense rule "pharm" -> refund in Health/Pharmacy, Pharmacy net -40.00 (row 2); "Payroll Market Alpha" matches both lists: the income list is searched first, so it is income Salary. A debit is never matched against income rules (TC-RUL-005).

**TC-IMP-044** Manual classification of a credit: the category kind decides, and the screen shows the type  
Pri: P0 | Level: E | Req: FR-IMP-14#6, FR-IMP-08#5 | Data: imp-credits-bank (C-2, C-3), imp-cal-a credit  
Steps: classify C-3 into Food/Groceries, then into Work/Salary; classify C-2 into Work/Salary; classify the card credit (Pharmacy) into an income-side category and back.  
Expect (row 6): next to the category picker the screen shows the resulting type before saving ("refund" for an expense-side category, "income" for an income-side one); saved type follows: C-3 in Groceries = refund (effect -200.00), in Salary = income (+200.00); C-2 in Salary = income although its wording said refund; the card credit in an income-side category is income. There is no separate income/refund switch.

**TC-IMP-045** Refund wording plus a matching income rule: the rule wins  
Pri: P0 | Level: I | Req: FR-IMP-14#7 | Data: imp-credits-bank (C-4 "זיכוי Employer Payroll Alpha correction" 100.00)  
Expect (row 7): stored as income, Work/Salary, flag 1, no refund indicator; the wording is ignored.

**TC-IMP-046** Provisional treatment ends once classified; the type always follows the category kind  
Pri: P0 | Level: I | Req: FR-IMP-14#8, FR-IMP-08#5 | Data: imp-credits-bank (C-2, C-3)  
Expect: while Unclassified the type is provisional (badge shown, counted per rows 3 and 4); after any classification the badge is gone and the type is final and equals the kind of the category (refund for expense-side, income for income-side); a later re-classification flips the type accordingly and the totals move by the signed amounts; no stored row has type income with an expense-side category or a refund indicator with an income-side category.

**TC-IMP-047** Debits are never refunds  
Pri: P1 | Level: U | Req: FR-IMP-08#2 | Data: imp-credits-bank (C-1 bank fee 15.00 debit)  
Expect: type expense, refund indicator not set, even if the description contains refund wording; a debit is matched only against expense rules.

**TC-IMP-048** Refund effect on the flagged base and on donated  
Pri: P0 | Level: I | Req: FR-IMP-14#2, FR-CHR-02#2, FR-CHR-05#2 | Data: imp-cal-b (Courses flagged 1), a card credit in the charity category  
Expect: the second Cal card's Courses refund (100.00, flag 1) reduces net flagged expenses by 100.00; a card credit that matches a rule into the charity category reduces donated by its amount. (Numbers in TC-CHR-005/007.)

## E. No retention, privacy of uploads (canary procedure: test-data.md section 6)

**TC-IMP-050** After a successful import no file or file content remains  
Pri: P0 | Level: I | Req: FR-IMP-11#1, FR-IMP-11#2, NFR-SEC-03#2 | Data: canary copy of imp-cal-a  
Steps: import; scan application storage, temp directories, database dump, latest backup, logs.  
Expect: the description canary exists only as the description of the imported transactions; the file-name canary exists only in the import-history record; no file, blob or temp copy exists; nothing else derived from the file is kept except the metadata of FR-IMP-10.

**TC-IMP-051** After cancel nothing remains  
Pri: P0 | Level: I | Req: FR-IMP-11#1, FR-IMP-05#1 | Data: canary file  
Steps: upload, preview, Cancel; scan everything.  
Expect: no canary anywhere (not even the file name): storage, memory-backed transient holding area (verified by listing held uploads = 0), logs, backups.

**TC-IMP-052** After a failed upload nothing remains  
Pri: P0 | Level: I | Req: FR-IMP-11#1, NFR-SEC-03#2 | Data: canary file made unparseable (corrupt zip / binary content)  
Expect: error shown without file name or content; scan finds no canary in storage or logs; the staged-uploads list is empty.

**TC-IMP-053** After a timeout nothing remains  
Pri: P0 | Level: I | Req: FR-IMP-11#4, FR-IMP-15#3, FR-IMP-05#1 | Data: canary file; controllable clock  
Steps: upload, preview, do nothing; advance the clock to 15 minutes and one second after the upload; scan.  
Expect: staged upload discarded; scan finds no canary; confirming afterwards fails with a clear "expired" message and the ledger is unchanged. The hold lasts at most 15 minutes (FR-IMP-15#3, D-073); the boundary is tested in TC-IMP-080.

**TC-IMP-054** Logs and error messages never contain content or file name  
Pri: P0 | Level: I | Req: FR-IMP-11#3, FR-IMP-10#7 | Data: canary file name and content  
Steps: run success, cancel, failure and bad-row imports; collect all logs, API error bodies, UI error texts, audit entries.  
Expect: none contains the file-name canary or any description canary; error outputs contain row numbers and reason codes only. Audit entries hold ids and changed values only.

**TC-IMP-055** History keeps only the allowed metadata  
Pri: P0 | Level: I | Req: FR-IMP-10#6, NFR-SEC-03#3 | Data: canary file with 8 rows  
Expect: the history record has: batch reference, time, provider, file name, counts (added, duplicates, unparseable), earliest and latest transaction date, export date/time (if the file contains it), first and last transaction in full. No other row, no raw content, no copy. Inspect the batch record's complete stored payload (database row) for any additional field carrying row data.

**TC-IMP-056** Backups carry no uploaded file  
Pri: P0 | Level: I | Req: FR-IMP-11#1 | Data: canary file; backup job  
Expect: after import and cancel scenarios, a produced backup artifact contains the canary description only inside transaction data and the file-name canary only inside the history record; no file blob exists.

**TC-IMP-057** Template change affects the next import only  
Pri: P1 | Level: I+E | Req: FR-IMP-04#1, FR-MGT-03 | Data: imp-cal-a  
Steps: import imp-cal-a; change the Cal template (swap the description and amount columns on a copy of the template); preview a second file.  
Expect: previously imported rows unchanged; the next preview uses the new mapping (and is visibly wrong for the swapped mapping, proving it took effect); restoring the mapping restores correct parsing; the earlier batch keeps the mapping it was imported with.

**TC-IMP-058** Template validation  
Pri: P1 | Level: I+E | Req: FR-IMP-04, FR-MGT-03 | Data: invalid template edits  
Steps: save a template with a column index that does not exist, an empty date format, a negative number of rows to skip, a date format that is not a date pattern.  
Expect: each rejected with a message; the stored template unchanged; no import can use an invalid template.

## F. Card dates and installments (D-047, D-059), preview warnings, precision (D-044)

**TC-IMP-059** The card transaction date is the purchase date  
Pri: P0 | Level: U+E | Req: FR-IMP-03#2, BR-31 | Data: imp-install2-m1, imp-install2-m2  
Expect: for the card template the original date is the PurchaseDate column (2026-01-10 for the installment, 2026-01-12 for "Alpha Market"), never the BillingDate (02/02/2026); periods, month grouping (original basis) and charity use the purchase date: the installment is in January in the original-date matrix.

**TC-IMP-060** Billing date and installment fields are typed, optional and not user-editable  
Pri: P1 | Level: I | Req: FR-IMP-03#3, FR-IMP-08 | Data: imp-install2-m1  
Expect: stored per transaction as typed fields: billing date 2026-02-02, installment number 1, installment total 3 for the installment; empty for the others; no screen control and no direct request changes them (rejected); they are filterable and sortable (FR-XC-01).

**TC-IMP-061** Each installment row is its own transaction  
Pri: P0 | Level: I | Req: FR-IMP-03#4, FR-IMP-12#10, D-059 | Data: imp-install2-m1, imp-install2-m2, imp-install2-m3  
Expect: after m1, m2, m3 the ledger holds the three installments of "Gamma Appliances" (1 of 3, 2 of 3, 3 of 3; 100.00 each, purchase date 2026-01-10) as three transactions with three IDs, plus the 4 non-installment rows; re-importing any file adds 0.

**TC-IMP-062** A card template cannot be saved with the billing date as the transaction date  
Pri: P0 | Level: I+E | Req: FR-IMP-04#2, FR-MGT-03 | Data: card template edit  
Steps: map the billing-date column as the date column and save; also via direct request.  
Expect: refused with a clear message; the stored template unchanged; a bank template is unaffected.

**TC-IMP-063** Preview warns about new rows on dates that already hold another batch  
Pri: P1 | Level: E | Req: FR-IMP-05#2, R-013 | Data: imp-cal-a then imp-sameday-cal; also DS-LEGACY then imp-adoption-cal  
Expect: after imp-cal-a, the preview of imp-sameday-cal says 2 of the 3 new rows fall on dates (2026-03-05, 2026-03-07) that already hold transactions of another batch, with a warning that descriptions may differ between exports; the third row (2026-03-20) is not counted; with no such rows no warning is shown; migrated history counts as "another batch".

**TC-IMP-064** Preview counts rows dated in earlier months  
Pri: P1 | Level: E | Req: FR-IMP-05#4 | Data: imp-install2-m1 then imp-install2-m2, with January approved or not  
Expect: m2's preview states "1 row dated in earlier months" (the installment dated January while the latest imported date for the account is 2026-02-05), by month, and "0 of them in months with approved transactions"; after approving the January rows the same preview says "1 of them in months with approved transactions"; the numbers are exact and listed by month.

**TC-IMP-065** Amounts with more than two decimals are rejected, never rounded  
Pri: P0 | Level: U+E | Req: FR-IMP-09#2, NFR-MONEY-01#6, NFR-MONEY-01#2 | Data: imp-precision  
Expect: line 2 (12.30), line 4 (12.350 = 12.35 exactly) and line 5 ("1,234.5" = 1234.50) are accepted exactly as written; line 3 (12.345) is reported unparseable with reason `amount_precision` and its line number; the other three rows can still be imported; no stored amount differs from the file text.

## G. Real provider structure (samples of 2026-12-16; invented values; reference/import-formats.md)

**TC-IMP-066** Isracard structure: preamble, header, footer, one card per file  
Pri: P0 | Level: I+E | Req: FR-IMP-03#1, FR-IMP-03#5, FR-IMP-09#1, FR-IMP-11#2, FR-IMP-03#8 | Data: imp-isracard-real (as .xlsx with text date cells and number amount cells, and as .csv)  
Expect: header found on line 10 (position or marker, per the template); lines 11 to 14 are data rows; the total line (4), blank lines and the legal footer are not transactions and are not reported as unparseable (they are covered by the template's preamble and stop rules; a file whose footer rule does not match is reported with line numbers); the account is the card whose last four digits (0001) appear in the preamble; dates 12.03.26, 15.03.26, 01.04.26, 20.04.26 -> 2026-03-12, 2026-03-15, 2026-04-01, 2026-04-20; amounts 123.50, 60.00, 146.80, 70.00 exactly; line 14 (charge currency USD) is reported as a row that cannot be imported (charge currency must be the shekel) with its line number; line 13 (foreign purchase, charge in shekels) is imported with the shekel charge amount [UNVERIFIED for real foreign-currency rows]; the other three rows are importable after confirmation.

**TC-IMP-067** Max structure: two cards in one file, both dates, own category ignored  
Pri: P0 | Level: I+E | Req: FR-IMP-03#1, FR-IMP-03#3, FR-IMP-08#1, FR-IMP-03#8 | Data: imp-max-real  
Expect: header on line 4; 3 rows; accounts from the per-row last four digits (0001 twice, 0002 once: two accounts, created or mapped as the account rules require, QR-24/Q-0xx); original date = transaction date (2026-03-12, 2026-03-13, 2026-03-20); billing date 2026-04-02 stored as a typed field; no automatic effective date (not installments, FR-DATE-08#2); the provider category values never appear in any stored field, log or API output; the "Total" footer row is not a transaction; no reference.

**TC-IMP-068** Date patterns: accepted and rejected forms  
Pri: P0 | Level: U | Req: FR-IMP-03#1, FR-IMP-09#1 | Data: generated rows  
Expect: Isracard: `12.03.26` valid (20yy), `31.02.26` invalid date, `12.13.26` invalid month, `12.03.2026`, `12/03/26` and `2026-03-12` rejected as not matching the template pattern; Max: `12-03-2026` valid, `12-03-26`, `12.03.2026`, `2026-03-12` rejected; leap day `29-02-2028` valid and `29.02.28` valid, `29-02-2026` invalid; each rejection is a row error with line number and reason, never a guessed date; a year pivot rule for two-digit years is documented (20yy for yy up to the documented limit).

**TC-IMP-069** Preamble and footer rules; a changed layout is reported  
Pri: P1 | Level: I | Req: FR-IMP-04#1, FR-IMP-03#5, FR-IMP-09#1, R-001 | Data: imp-isracard-real with one more preamble line; with the header text changed; with no footer  
Expect: with an extra preamble line and a header located by marker the import still works; with a fixed header line number it reports "header not found at the expected line" before importing anything; a missing footer is fine; an unexpected row after the data (text in the first cell) is reported by line number rather than silently read as a transaction.

**TC-IMP-070** The card holder's name is never read, stored or logged  
Pri: P0 | Level: I | Req: FR-IMP-03#6, FR-IMP-11#2, FR-IMP-11#3, FR-IMP-10#6, NFR-SEC-03#3 | Data: imp-isracard-real (preamble line `HOLDER-NAME-CANARY`)  
Steps: import (success), cancel, fail (corrupt copy), and time out; scan database, history snapshots (first and last transaction), audit entries, API responses, UI texts, logs, error output, backups and the transient holding area (canary procedure, test-data.md section 6).  
Expect: `HOLDER-NAME-CANARY` appears nowhere after the file is processed, nor during processing in any log or response (preview, report, errors); the preamble line that holds the card product and last four digits is read only to extract the four digits for account mapping, and the stored account reference holds only those four digits.

**TC-IMP-071** Account mapping from the last four digits  
Pri: P1 | Level: I+E | Req: FR-IMP-03#1, FR-SET-06#3, FR-MGT-07#1 | Data: imp-isracard-real, imp-max-real  
Expect: a known last-four maps to its account; an unknown last-four is shown in the preview as "unknown card" and confirmation is BLOCKED until the user maps it to an account or creates one (Architect decision; the file is never imported under a default account); two cards of one Max file give two accounts; the same last four under another provider is a different account.

**TC-IMP-072** Voucher number is stored for checking and never changes the ID  
Pri: P0 | Level: I | Req: FR-IMP-12#8, FR-IMP-06#1 | Data: imp-isracard-real then imp-isracard-real-variant (same rows, different vouchers)  
Expect: the voucher is stored in the reference field of each transaction; importing the variant adds 0 and reports 2 duplicates (a "possible changed row" note may appear); the same rows exported without the voucher column also give the same IDs; no setting makes it part of the ID in V1.

**TC-IMP-073** Max overlap: reordered rows and one new row  
Pri: P0 | Level: I | Req: FR-IMP-06#1, FR-IMP-12#3 | Data: imp-max-real then imp-max-real-overlap  
Expect: 3 duplicates and 1 added (Alpha Market 33.00 on 2026-03-21, card 0001); row order does not matter; the footer total (466.50) is not read as a row.

**TC-IMP-074** Number cells with floating-point noise  
Pri: P1 | Level: U | Req: NFR-MONEY-01#2, NFR-MONEY-01#6, FR-IMP-09#2 | Data: .xlsx twin with number cells holding 123.5, 19.99 stored as a binary double (a tail of noise digits after the 15th significant digit) and the double sum of 0.1 and 0.2 (0.30 plus noise) [PROPOSED: the value is the shortest decimal that round-trips the stored double, here 19.99 and 0.30; a value that is still more than two decimals is `amount_precision`]  
Expect: 123.5 -> 123.50; the noisy 19.99 -> 19.99; the noisy 0.30 -> 0.30; 12.345 -> rejected `amount_precision`; the same amounts as text in a CSV give the same stored values and IDs. The rule must be written by the Architect (import-formats.md says only "parsed exactly to agorot, never rounded").

**TC-IMP-075** Max billing date versus installments  
Pri: P1 | Level: I | Req: FR-DATE-08#2, FR-IMP-03#3 | Data: imp-max-real  
Expect: every row has a billing date but none is an installment, so none gets an effective date; `transaction type` values other than "regular" (installment, credit) are UNVERIFIED and are reported in the preview as "unknown transaction type" rather than guessed [PROPOSED].

**TC-IMP-076** Isracard installment rows lack a per-row billing date  
Pri: P2 | Level: I | Req: FR-DATE-08#4, FR-IMP-03#3 | Data: a generated Isracard-structure row with installment text in the additional-details column [UNVERIFIED layout]  
Expect: the row is imported with the purchase date; no automatic effective date; the import report lists "installment without billing date"; the installment number is taken from the verified layout only (until verified the row is a normal row and the report warns that installment handling is unverified).

**TC-IMP-077** Floating-point noise in a number cell is normalized with a warning; text never is  
Pri: P1 | Level: U+I | Req: NFR-MONEY-01#2, NFR-MONEY-01#6, FR-IMP-09#2 | Data: .xlsx twin with number cells whose double value is within 0.000001 of a two-decimal value (the double sum of 0.1 and 0.2 gives 0.30 plus noise; 19.99 computed as a product gives 19.99 plus noise), one cell 12.345, one cell 0.0000005 above a two-decimal value; and a CSV with the same visible digits as text  
Expect (Architect decision): a noisy number cell within 0.000001 of a two-decimal value is stored as that two-decimal value (0.30; 19.99) and the row carries the warning `float_noise_normalized`, listed in the preview and the report with the line number; the same amount gives the same ID as the clean text value; 12.345 is rejected `amount_precision`; a value that differs from every two-decimal value by more than 0.000001 is `amount_precision`; the same noisy digits typed as TEXT in a CSV are never normalized and are rejected `amount_precision`; no stored amount is ever rounded in any other way.

## H. Round 4 (D-073)

**TC-IMP-078** Each provider's file structure is recorded and the template follows it  
Pri: P1 | Level: M+I | Req: FR-IMP-03#8, FR-IMP-15#4, NFR-PRIV-02#1 | Data: `reference/import-formats.md` and the stored template of every provider that has one  
Steps: for each provider, compare the template's header row or marker, columns, date pattern, amount and sign convention, delimiter, footer stop rule, foreign-currency and zero-amount handling and reference column (or its absence) with the provider's section of the document; run the provider's invented sample through the import.  
Expect: every item of the template is recorded in the document and they agree; items the document marks UNVERIFIED are named as such in the preview or acceptance record rather than guessed; the document contains invented examples only (the sensitive-data script prints ok, TC-PRIV-004) and no card number, holder name or real amount; a change to a template is accompanied by the same change to the document (review check).

**TC-IMP-079** File limits: at least 10 MB and 20,000 rows are accepted, a larger file is rejected with no side effect  
Pri: P0 | Level: I | Req: FR-IMP-15#1, NFR-SEC-03#1, D-073 | Data: generated CSV and XLSX files (DS-GEN item 4): exactly 20,000 data rows of about 100 bytes (about 2 MB); a CSV of 10 MB made of fewer rows; the same files one byte or one row over the limits the design documents (not lower than the PRD minimums)  
Steps: upload each file; for the over-limit files compare the ledger, history, staged-upload list and logs before and after.  
Expect: the 20,000-row file and the 10 MB file are accepted and previewed (the import itself is timed in TC-PERF-003); a file above the documented size or row limit is rejected with a clear message that names the limit but not the file name or content, within bounded time and memory, with no side effect (ledger, history, audit, held uploads and logs unchanged, TC-IMP-052); a file just under both limits is accepted again afterwards.

**TC-IMP-080** An upload is held for at most 15 minutes and only for the preview  
Pri: P0 | Level: I | Req: FR-IMP-15#3, FR-IMP-11#4, FR-IMP-05#1, D-073 | Data: canary file; controllable clock  
Steps: upload and preview; confirm at 14 minutes 59 seconds in one run; in another run advance to 15 minutes 1 second and try to confirm; in a third run confirm normally; in a fourth cancel; after each run list the held uploads and scan storage and logs.  
Expect: the confirm at 14:59 succeeds; at 15:01 it fails with a clear "expired" message, the ledger is unchanged and the held upload is gone; after a normal confirm, after cancel and after expiry the list of held uploads is empty and no canary remains (TC-IMP-050 to TC-IMP-053); the file is used for nothing but the preview and the commit of that preview.

**TC-IMP-081** A file in another layout than the template says is reported, not mis-parsed  
Pri: P1 | Level: I | Req: FR-IMP-15#4, FR-IMP-09#1, FR-IMP-03#8 | Data: imp-cal-a re-saved with a semicolon delimiter, with the amount column moved, and with the sign of the amounts reversed in a bank file (`imp-credits-bank` copy)  
Expect: with a wrong delimiter the file is reported as not matching the template (no row is silently read as one wide cell and nothing is imported without a warning); with a moved column the header check reports the mismatch; reversed signs are visible in the preview as an unusual direction mix (credits and debits swapped against the template's documented sign convention) and nothing is written before confirmation; each rejected or reported row names its row number and reason (TC-IMP-030).
