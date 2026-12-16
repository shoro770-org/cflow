# Test cases: import and dedupe (TC-IMP)

Status: draft
Date: 2026-12-15
Owner: QA lead

Files are in `../fixtures/`; expected parse results are in `../fixtures/README.md` section 6. Rule set `ds-rules.csv` is loaded unless stated. "Import" means upload, preview, confirm. Provider layouts are the invented ones; cases marked [BLOCKED: Q-007] are repeated on structure-only copies of the real layouts when they exist.

## A. Upload, provider, template

**TC-IMP-001** CSV accepted for every provider  
Pri: P1 | Level: E | Req: FR-IMP-01#1 | Data: imp-discount-a, imp-poalei-a, imp-cal-a, imp-isracard-a, imp-max-a, imp-amex-a  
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
Pri: P0 | Level: E+I | Req: FR-IMP-03#1 | Data: all six provider files  
Expect: per file, after import the stored rows equal the expected rows of fixtures/README 6: date, positive amount, type, refund indicator, description. Discount: 8 rows (income 8,000.00; 1,500.00; 3,000.00 and expenses 300.00; 1,200.00; 250.00; 1,234.50; 600.00). Cal: net expense 1,247.50. Amex: net Courses 300.00. Isracard row 2 has amount 146.80.

**TC-IMP-008** Discount dates are MM/DD/YYYY  
Pri: P0 | Level: U+E | Req: FR-IMP-03#1, BR-11 | Data: imp-discount-a  
Expect: 03/04/2026 -> 2026-03-04; 03/05/2026 -> 2026-03-05; 03/14/2026 -> 2026-03-14; 04/02/2026 -> 2026-04-02. No Discount row is read as DD/MM (no 3 April, no 4 February) and none is rejected for "month 14".

**TC-IMP-009** All other providers are DD/MM/YYYY  
Pri: P0 | Level: U+E | Req: FR-IMP-03#1, BR-11 | Data: imp-poalei-a, imp-cal-a, imp-isracard-a, imp-max-a, imp-amex-a  
Expect: 04/03/2026 in the Poalei file -> 2026-03-04 (the same text is 2026-04-03 in a Discount file); 14/03/2026 -> 2026-03-14; 31/12/2025 -> 2025-12-31. A date such as 13/05/2026 is valid for these providers and is rejected for Discount (month 13) as unparseable with a reason.

**TC-IMP-010** Amount sign and type per provider  
Pri: P0 | Level: U+E | Req: FR-IMP-03#1, FR-IMP-08#1 | Data: imp-cal-a, imp-discount-a  
Expect: Cal: positive ChargeAmount = expense; -35.00 = credit stored as amount 35.00, type expense, refund indicator set. Discount/Poalei: Debit column = expense, Credit column = credit; amounts stored positive. No stored amount is negative.

**TC-IMP-011** Preamble rows skipped; header found  
Pri: P1 | Level: U+E | Req: FR-IMP-03#1 | Data: imp-discount-a  
Expect: the 3 preamble lines (title, account label, blank) are skipped by the template; header recognized on line 4; first data row on line 5; parse errors (if any) report physical line numbers (header = line 4).

**TC-IMP-012** Foreign-currency card row stores the local billed amount  
Pri: P0 | Level: U+E | Req: FR-IMP-03#1, FR-SET-03 | Data: imp-isracard-a (row 2: 40.00 USD, ChargeAmount 146.80)  
Expect: stored amount 146.80 (currency is local in V1); the original currency amount is not added to totals; description unchanged. [PROPOSED: QR-12; BLOCKED: Q-007 for the real column names; the card date is the purchase date, decided 2026-12-16]

**TC-IMP-013** Provider category column is ignored  
Pri: P2 | Level: E | Req: FR-IMP-03#1, FR-IMP-07#3 | Data: imp-max-a  
Expect: categories come only from the rules: "Alpha Market" -> Groceries, "Parking Iota" -> Parking, "Beta Fuel" -> Fuel; the "...-provider" values appear nowhere in the stored rows.

**TC-IMP-014** Number formats  
Pri: P1 | Level: U | Req: FR-IMP-03#1 | Data: imp-discount-a line 10 ("1,234.50"), imp-variants-cal ("420.5")  
Expect: "1,234.50" -> 1234.50; "420.5" -> 420.50; numeric cells 1234.5 -> 1234.50; trailing/leading spaces ignored; "1.234,50" (European) is rejected as unparseable unless the template declares that format [PROPOSED: QR-12].

**TC-IMP-015** Encodings  
Pri: P1 | Level: I | Req: FR-IMP-01#1, FR-IMP-03#1 | Data: DS-GEN item 2 (UTF-8, UTF-8 with BOM, Windows-1255 copies of imp-credits-bank)  
Expect: all three decode to the same Hebrew descriptions ("זיכוי עמלת ניהול" intact); an undecodable byte sequence is reported as unparseable or as a file-level error, never imported as garbage text. [PROPOSED: QR-12]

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
Expect: re-import: 0 added, 4 duplicates; "bit transfer Mu" remains Groceries/manual; "PAYBOX Alpha Market" and "Orbit Cafe" remain unclassified; none re-derived by rules.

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
Pri: P1 | Level: E | Req: FR-IMP-12#4, R-007 | Data: imp-ident-2, then imp-ident-3  
Expect: the preview of ident-3 lists the group "Coffee Kiosk Nu 18.00, 2026-03-02": 3 in the file, 2 already in the ledger, 1 to add, so odd counts are visible before the commit. [PROPOSED: QR-33, the PRD has no AC for this R-007 mitigation]

**TC-IMP-030** Unparseable rows reported with row number and reason  
Pri: P0 | Level: E+I | Req: FR-IMP-09#1 | Data: imp-bad  
Expect: preview: 3 valid, 5 unparseable. The list names line 3 (impossible date), 4 (amount not a number), 5 (empty description), 7 (missing columns), 8 (date not in the template format), each with a human-readable reason; no row silently dropped (valid + unparseable = 8 data lines).

**TC-IMP-031** Valid rows still importable after confirmation  
Pri: P0 | Level: E | Req: FR-IMP-09#1 | Data: imp-bad  
Steps: confirm the import.  
Expect: 3 rows stored (Alpha Market 50.00 on 05/03, Gamma Pharmacy 30.00 on 09/03, Parking Iota 15.00 on 12/03); the history shows 3 added, 0 duplicates, 5 unparseable; the reasons are in the report and contain no file name or file content beyond the row number and reason code.

**TC-IMP-032** A file with only unparseable rows  
Pri: P1 | Level: E | Req: FR-IMP-09#1 | Data: imp-bad reduced to its 5 bad rows  
Expect: preview shows 0 new, 0 duplicate, 5 unparseable; Confirm is disabled or imports an empty batch only if the product explicitly defines that (then the history shows a batch with 0 added); either way the ledger is unchanged. [QR-31]

**TC-IMP-033** Wrong provider selected: garbage is not silently imported  
Pri: P1 | Level: E | Req: FR-IMP-02#1, FR-IMP-09#1 | Data: imp-cal-a uploaded with provider = Discount  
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
Expect: effective date empty and approval state unapproved on every newly imported row.

**TC-IMP-038** Refund indicator never combined with income  
Pri: P0 | Level: I | Req: FR-IMP-08#2 | Data: imp-cal-a, imp-amex-a, imp-credits-bank  
Expect: no stored row has type income AND refund indicator set; every row with the refund indicator has type expense and contributes negatively to totals (Amex: Courses net 300.00; Cal Pharmacy net 50.00).

**TC-IMP-039** Stale preview and concurrent commits  
Pri: P0 | Level: I | Req: FR-IMP-06#1, FR-IMP-12#1 | Data: imp-ovl-1, imp-ovl-2  
Steps: user A previews ovl-2 (5 new). Before A confirms, user B imports ovl-2 completely. A confirms.  
Expect: A's commit re-checks IDs: 0 added, 10 duplicates (or A is told the preview is stale and must be refreshed); never 5 duplicate rows; the ledger has 15 rows. Repeat with both users confirming at the same instant: exactly 15 rows. [QR-09]

## D. Credits and refunds

**TC-IMP-040** Card credit is a refund  
Pri: P0 | Level: E+I | Req: FR-IMP-14#4, FR-IMP-08#2, BR-19 | Data: imp-cal-a (-35.00 Pharmacy), imp-amex-a (-100.00 Courses)  
Expect: a card credit is always a refund: type expense, refund indicator set, Pharmacy net 85.00 - 35.00 = 50.00; Courses net 400.00 - 100.00 = 300.00; income totals unchanged.

**TC-IMP-041** Bank credit with the refund wording and no matching rule: unclassified with a "refund" hint  
Pri: P0 | Level: E+I | Req: FR-IMP-14#1, D-023 | Data: imp-credits-bank (C-2)  
Expect (owner decision 2026-12-16 a): "זיכוי עמלת ניהול" 15.00 matches no rule, so its category is Unclassified; it carries a provisional hint "refund" taken from the wording (shown in the queue and the ledger); it is not final income or refund until classified. When the user classifies it into an expense-side category it becomes a refund (type expense, refund indicator set, effect -15.00). Whether the provisional credit counts in income or expense totals before that is open [BLOCKED: OQ-10]; the case asserts the hint and the final state only.

**TC-IMP-042** Plain "זכות" credit with no matching rule: unclassified with an "income" hint  
Pri: P0 | Level: E+I | Req: FR-IMP-14#2 | Data: imp-credits-bank (C-3)  
Expect: "זכות Deposit Mystery" 200.00 is Unclassified with the provisional hint "income"; classified into an income-side category it becomes income (effect +200.00). Totals before classification: [BLOCKED: OQ-10].

**TC-IMP-043** The kind of the category decides refund versus income  
Pri: P0 | Level: E+I | Req: FR-IMP-14#3, FR-IMP-08#2 | Data: imp-credits-bank (C-5 "Gamma Pharmacy" credit 40.00), then manual cases  
Expect: C-5 matches the expense rule "pharm", an expense-side category, so it is stored as a refund in Health/Pharmacy (Pharmacy net -40.00 for that month, not income). Manual: classify C-3 (200.00) as Food/Groceries -> type expense, refund indicator set, effect -200.00; re-classify it into an income category -> type income again, no refund indicator. The decision never reads the description text once a category is known.

**TC-IMP-044** Unresolved credit goes to unclassified and follows the user's choice  
Pri: P0 | Level: E | Req: FR-IMP-14#5 | Data: imp-credits-bank (C-2, C-3)  
Expect: both credits appear in the work queue with their hints; the user's choice (income-side or expense-side category) decides the type, regardless of the hint (classify C-2 into an income category: it becomes income although its wording said refund); dashboard totals move accordingly.

**TC-IMP-045** Refund wording plus a matching income rule: the rule wins  
Pri: P0 | Level: I | Req: FR-IMP-14#1, FR-RUL-01#1 | Data: imp-credits-bank (C-4 "זיכוי Employer Payroll Alpha correction" 100.00; income rule "payroll")  
Expect (owner decision a): a matching rule wins over the wording: stored as income, Work/Salary, flag 1, no refund indicator (the category kind is income-side). Which rule list is searched first for credits is an implementation detail covered by TC-IMP-043/046: a credit matching only an expense rule becomes a refund, a credit matching only an income rule becomes income; a credit matching both lists follows the list order defined by the design [BLOCKED: QR-03 residual, ask the Architect to state it].

**TC-IMP-046** Salary-type credit  
Pri: P1 | Level: E | Req: FR-IMP-14#2, FR-RUL-01#1 | Data: imp-credits-bank (C-6 8,000.00 "Employer Payroll Alpha")  
Expect: income, Work/Salary, flag 1; income total includes 8,000.00.

**TC-IMP-047** Debits are never refunds  
Pri: P1 | Level: U | Req: FR-IMP-08#2 | Data: imp-credits-bank (C-1 bank fee 15.00 debit)  
Expect: type expense, refund indicator not set, even if the description contains refund wording.

**TC-IMP-048** Refund effect on the flagged base and on donated  
Pri: P0 | Level: I | Req: FR-IMP-14, FR-CHR-02#2, FR-CHR-05#2 | Data: imp-amex-a (Courses flagged 1), a card credit in the charity category  
Expect: the Amex Courses refund (100.00, flag 1) reduces net flagged expenses by 100.00; a card credit classified into the charity category reduces donated by its amount. (Numbers in TC-CHR-005/007.)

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
Pri: P0 | Level: I | Req: FR-IMP-11#4, FR-IMP-05#1 | Data: canary file; controllable clock  
Steps: upload, preview, do nothing; advance the clock beyond the documented transient timeout; scan.  
Expect: staged upload discarded; scan finds no canary; confirming afterwards fails with a clear "expired" message and the ledger is unchanged. [the timeout value is not in the PRD: QR-12; the Architect documents 15 minutes in the overview, QA takes that value]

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
