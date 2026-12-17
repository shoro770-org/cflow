# Test cases: import and dedupe (TC-IMP)

Status: draft
Date: 2026-12-17
Owner: QA lead

Files are in `../fixtures/`; expected parse results are in `../fixtures/README.md` section 6. Rule set `ds-rules.csv` is loaded unless stated. "Import" means upload, preview, confirm. Provider layouts are the invented ones; cases marked [BLOCKED: Q-007] are repeated on structure-only copies of the real layouts when they exist.

**Lean format (D-089 to D-091).** Consolidated from 80 to 25 case IDs. Parsing is proven at unit level; what is stored, skipped or kept at integration level with a real database; the upload screens by the import journeys (D-092). Until those journeys exist, the screen-only behaviors keep their end-to-end cases here (TC-IMP-004, 044). Detailed ID behavior is in `../id-algorithm-test-vectors.md`. Absorbed IDs are listed at the end and are never reused.

## A. Files, providers, parsing

**TC-IMP-001** Every provider file is accepted as CSV and XLSX  
Pri: P1 | Level: I | Req: FR-IMP-01#1 | Data: imp-discount-a, imp-poalei-a, imp-cal-a, imp-isracard-a, imp-max-a, imp-cal-b; their .xlsx twins (DS-GEN item 1), text-cell and true date/number-cell variants  
Anchor: FR-IMP-01#1.  
New failure: one format of one provider does not reach the preview, or the XLSX twin parses differently from the CSV.  
Expect: the previews have the counts of fixtures/README 6 (8, 5, 8, 3, 3, 3 rows; 0 unparseable); every XLSX twin gives the same counts, dates, amounts and transaction IDs as its CSV.

**TC-IMP-003** Rejected uploads leave no trace  
Pri: P1 | Level: I | Req: FR-IMP-01#1, FR-IMP-15#1, NFR-SEC-03#1, D-073 | Data: DS-GEN item 4 (.txt, .pdf, .exe renamed .csv, .xls renamed .xlsx, empty file); generated CSV and XLSX files of exactly 20,000 data rows (about 2 MB) and of 10 MB with fewer rows; the same one byte or one row over the documented limits (not lower than the PRD minimums)  
Anchor: FR-IMP-15#1, NFR-SEC-03#1.  
New failure: a bad or oversized file changes the ledger or history, or its name reaches a message.  
Expect: each unsupported or over-limit file is refused with a clear message naming the problem class or the limit (never the file name or content), within bounded time and memory; ledger, history, audit, held uploads and logs unchanged (residue scan: TC-IMP-050). The 20,000-row file and the 10 MB file are accepted and previewed (import time: TC-PERF-003); a file just under both limits is accepted afterwards.

**TC-IMP-008** Parsing vectors per provider  
Pri: P0 | Level: U | Req: FR-IMP-08#8, FR-IMP-03#1, FR-IMP-03#2, FR-IMP-03#5, FR-IMP-08#1, FR-IMP-09#1, FR-IMP-15#4, BR-11, BR-31 | Data: imp-discount-a, imp-poalei-a, imp-cal-a, imp-isracard-real, imp-max-real, imp-variants-cal, imp-install2-m1; generated rows  
Anchor: FR-IMP-03#1, BR-11, BR-31.  
New failure: a date read in the wrong order or pattern, a sign or type flipped, a preamble line read as data, or a number misread.  
Expect (each row is a parse input and its exact output; a rejection is a row error with line number and reason, never a guess):

| Row | Provider, input | Expect |
|---|---|---|
| d1 | Discount 03/04/2026, 03/05/2026, 03/14/2026, 04/02/2026 (MM/DD/YYYY) | 2026-03-04, 2026-03-05, 2026-03-14, 2026-04-02; never 3 April or 4 February; no "month 14" rejection |
| d2 | Poalei and Cal (invented DD/MM/YYYY) 04/03/2026 | 2026-03-04 (the same text is 2026-04-03 in a Discount file) |
| d3 | Isracard `dd.mm.yy` 12.03.26; 29.02.28 | 2026-03-12; 2028-02-29 |
| d4 | Isracard 31.02.26, 12.13.26, 12.03.2026, 12/03/26, 2026-03-12 | rejected: invalid date, invalid month, three pattern mismatches |
| d5 | Max `dd-mm-yyyy` 12-03-2026; 29-02-2028 | 2026-03-12; 2028-02-29 |
| d6 | Max 12-03-26, 12.03.2026, 2026-03-12, 29-02-2026 | rejected: pattern mismatch x3, invalid date |
| d7 | two-digit years | 20yy up to the documented pivot; the rule is written in the template |
| d8 | card template, purchase date 2026-01-10 and billing date 02/02/2026 (imp-install2-m1) | original date = purchase date 2026-01-10 (and 2026-01-12 for "Alpha Market"), never the billing date |
| s1 | Cal ChargeAmount positive | type expense |
| s2 | Cal -35.00 | amount 35.00, type expense, refund indicator set |
| s3 | Discount/Poalei Debit / Credit columns | expense / credit; amounts stored positive |
| p1 | Discount preamble (title, account label, blank) | header on line 4, first data row on line 5; errors report physical line numbers |
| n1 | "1,234.50" (Discount line 10); "420.5" (imp-variants-cal); number cell 1234.5; " 12.30 " | 1234.50; 420.50; 1234.50; 12.30 |
| n2 | 9,999,999.99; 99,999,999.99; 100,000,000.00; 0.01; "1e3" in a text cell | stored and summed exactly; accepted; unparseable with reason "amount too large"; 0.01; "1e3" unparseable (not 1000) unless the template declares a numeric cell |
| d9 | DD/MM template: 29/02/2026, 00/01/2026, 32/01/2026; 29/02/2028; 1/1/2026; 2026-03-11 (ISO); 05/03/26 | invalid x3; 2028-02-29; accepted per the template's padding rule; ISO and two-digit year rejected unless documented; no date corrected silently |

**TC-IMP-007** Each provider sample is stored as complete unified rows  
Pri: P0 | Level: I | Req: FR-IMP-03#1, FR-IMP-03#7, FR-IMP-03#8, FR-IMP-07#1, FR-IMP-07#3, FR-IMP-08#1, FR-IMP-08#2, FR-IMP-08#3, FR-IMP-08#4, FR-IMP-10#2, FR-APR-01#1 | Data: all six provider files; imp-max-a; imp-ovl-1, imp-ovl-2; imp-cal-b; imp-credits-bank; a file with "-5.00" in a debit column  
Anchor: FR-IMP-08#1, FR-IMP-03#8.  
New failure: a stored row lacks a field, has a negative amount, has income with a refund indicator, loses its batch, or takes the provider's category.  
Expect: per file, the stored rows equal fixtures/README 6 (date, positive amount, type, refund indicator, description): Discount 8 rows (income 8,000.00; 1,500.00; 3,000.00; expenses 300.00; 1,200.00; 250.00; 1,234.50; 600.00); Cal net expense 1,247.50; imp-cal-b net Courses 300.00; Isracard row 2 amount 146.80. Every row has ID, date, positive amount, type, refund indicator, description, provider, account/card, category (parent and sub), ma'aser flag, notes (may be empty), batch reference, empty effective date (except an installment with a billing date, TC-DATE-022) and state unapproved; a query for null category, flag, type, refund indicator, date, amount, provider/account or batch returns 0 rows. No row has type income with the refund indicator; refunds reduce totals (Cal Pharmacy net 50.00). The 15 rows of ovl-1 + ovl-2 carry the batch that created them (10 + 5). imp-max-a categories come from the rules only ("Alpha Market" -> Groceries, "Parking Iota" -> Parking, "Beta Fuel" -> Fuel); the provider's "...-provider" values are stored nowhere. "-5.00" in a debit column is never stored as -5.00 (rejected or treated as a credit per the documented rule, QR-12).

**TC-IMP-015** CSV encoding is detected by fixed rules  
Pri: P1 | Level: I | Req: FR-IMP-15#2, FR-IMP-01#1, FR-IMP-03#1, D-073 | Data: DS-GEN item 2 (copies of imp-credits-bank: UTF-8 with BOM, UTF-16 LE with BOM, UTF-8 without BOM, Windows-1255 without BOM; a pure-ASCII copy; a copy with the first half UTF-8 and the second half Windows-1255; a copy with the undefined Windows-1255 byte 0xD9 after a lone 0xE9)  
Anchor: FR-IMP-15#2, D-073.  
New failure: mojibake is stored, or a mixed file is half imported.  
Expect: (1) a byte-order mark is respected (the BOM never appears in the first header cell); (2) without a BOM strict UTF-8 is tried first (UTF-8 and ASCII copies decode); (3) otherwise Windows-1255. All four valid copies give the same Hebrew descriptions and the same IDs. The mixed copy and the undefined-byte copy are rejected as a whole with a file-level message, nothing imported, no garbage stored. A strict-UTF-8 file is never decoded as Windows-1255.

**TC-IMP-066** Real structures: Isracard and Max  
Pri: P1 | Level: I | Req: FR-IMP-03#1, FR-IMP-03#3, FR-IMP-03#5, FR-IMP-03#8, FR-IMP-08#1, FR-IMP-09#1, FR-IMP-11#2, FR-DATE-08#2 | Data: imp-isracard-real (as .xlsx with text date cells and number amount cells, and as .csv), imp-max-real  
Anchor: FR-IMP-03#8, reference/import-formats.md.  
New failure: a footer, total or legal line is read as a transaction, or a row of a non-shekel charge is imported.  
Expect: Isracard: header on line 10 (position or marker per the template); lines 11-14 are data; the total line (4), blank lines and the legal footer are neither transactions nor unparseable; the account is the card whose last four digits (0001) are in the preamble; dates 2026-03-12, 2026-03-15, 2026-04-01, 2026-04-20; amounts 123.50, 60.00, 146.80, 70.00; line 14 (charge currency USD) is reported as not importable (charge must be in shekels) with its line number; line 13 (foreign purchase charged in shekels) is imported with the shekel amount [UNVERIFIED for real foreign rows]; the other three rows import. Max: header on line 4; 3 rows; accounts from the per-row last four digits (0001 twice, 0002 once: two accounts); original dates 2026-03-12, 2026-03-13, 2026-03-20; billing date 2026-04-02 stored as a typed field; no automatic effective date (not installments); the provider category values appear in no stored field, log or API output; the "Total" footer is not a transaction; no reference.

**TC-IMP-081** A file in another layout than the template is reported, not mis-parsed  
Pri: P1 | Level: I | Req: FR-IMP-15#4, FR-IMP-09, FR-IMP-09#1, FR-IMP-02, FR-IMP-03#8, FR-IMP-04#1, FR-IMP-03#5, R-001 | Data: imp-cal-a with a semicolon delimiter, with the amount column moved, with a repeated column name, with the amount column missing; a Discount file with a Cal-style block appended; an imp-credits-bank copy with reversed signs; imp-isracard-real with one more preamble line, with the header text changed, with no footer, with text after the data  
Anchor: FR-IMP-15#4, R-001.  
New failure: a changed export layout is silently read as wrong data.  
Expect: a wrong delimiter is reported as not matching the template (no row read as one wide cell); a moved column fails the header check; reversed signs show in the preview as an unusual direction mix and nothing is written before confirmation; an extra preamble line still works when the header is found by marker, and with a fixed header line the import reports "header not found at the expected line" before importing anything; a missing footer is fine; text after the data is reported by line number; a repeated or missing mapped column is a file-level error naming the column (never the file name) with no partial parse; an appended block of another provider is reported as unparseable rows and nothing from it is stored while the valid rows import; each reported row names its line and reason.

**TC-IMP-077** Floating-point noise in a number cell is normalized with a warning; text never is  
Pri: P1 | Level: U | Req: NFR-MONEY-01#2, NFR-MONEY-01#6, FR-IMP-09#2 | Data: .xlsx twin with number cells 123.5, a noisy 19.99 (product), the double sum of 0.1 and 0.2, 12.345, a value 0.0000005 above a two-decimal value; a CSV with the same visible digits as text  
Anchor: Architect decision on number cells (reference/import-formats.md).  
New failure: noise becomes a third decimal and is rejected, or is rounded silently, or text is normalized.  
Expect: 123.5 -> 123.50; noisy 0.30 and 19.99 (within 0.000001 of a two-decimal value) are stored as 0.30 and 19.99 with the warning `float_noise_normalized` (line number in preview and report) and the same ID as the clean value; 12.345 and anything further than 0.000001 from a two-decimal value is `amount_precision`; the same noisy digits as TEXT in a CSV are rejected `amount_precision`; no other rounding.

**TC-IMP-070** The card holder's name is never read, stored or logged  
Pri: P0 | Level: I | Req: FR-IMP-03#6, FR-IMP-11#2, FR-IMP-11#3, FR-IMP-10#6, NFR-SEC-03#3 | Data: imp-isracard-real (preamble line `HOLDER-NAME-CANARY`)  
Anchor: FR-IMP-03#6, privacy boundary (canary procedure, test-data.md section 6).  
New failure: the holder's name, read from the preamble, lands somewhere.  
Steps: import (success), cancel, fail (corrupt copy), time out; scan database, history snapshots, audit, API responses, UI texts, logs, error output, backups and the holding area.  
Expect: `HOLDER-NAME-CANARY` appears nowhere, neither after nor during processing (preview, report, errors); the preamble line is read only for the last four digits, and the stored account reference holds only those digits.

**TC-IMP-071** Account mapping from the last four digits  
Pri: P1 | Level: I | Req: FR-IMP-03#1, FR-SET-06#3, FR-MGT-07#1 | Data: imp-isracard-real, imp-max-real  
Anchor: FR-SET-06#3.  
New failure: a file is imported under a wrong or default account.  
Expect: a known last-four maps to its account; an unknown one is shown in the preview as "unknown card" and confirmation is blocked until it is mapped or created (Architect decision; never a default account); the two cards of one Max file give two accounts; the same last four under another provider is a different account.

## B. Templates and installments

**TC-IMP-057** Template changes: next import only, validated  
Pri: P1 | Level: I | Req: FR-IMP-04, FR-IMP-04#1, FR-IMP-04#2, FR-MGT-03 | Data: imp-cal-a; template edits  
Anchor: FR-IMP-04#1, FR-IMP-04#2.  
New failure: a template change rewrites stored rows, or an invalid template (or a card template dated by billing date) is saved.  
Expect: after importing imp-cal-a, swapping the Cal description and amount columns changes the next preview only (visibly wrong, proving it took effect); stored rows and the earlier batch's mapping unchanged; restoring the mapping restores correct parsing. Saving a template with a missing column index, an empty or non-date format, a negative skip count, or (card template) the billing-date column as the date column is refused with a message, also by direct request; the stored template is unchanged; a bank template is unaffected.

**TC-IMP-061** Installments and billing fields  
Pri: P1 | Level: I | Req: FR-IMP-03#3, FR-IMP-03#4, FR-IMP-08, FR-IMP-12#10, D-059 | Data: imp-install2-m1, imp-install2-m2, imp-install2-m3  
Anchor: FR-IMP-03#4, D-059.  
New failure: installments merge into one transaction, or the billing fields can be edited.  
Expect: billing date 2026-02-02, installment number 1, total 3 stored as typed fields on the installment of m1, empty on the others; no screen control or direct request changes them; they are filterable and sortable (column registry). After m1, m2, m3 the ledger holds "Gamma Appliances" 1 of 3, 2 of 3, 3 of 3 (100.00 each, purchase date 2026-01-10) as three transactions with three IDs, plus the 4 other rows; re-importing any of the files adds 0.

**TC-IMP-078** Each provider's file structure is recorded and the template follows it  
Pri: P1 | Level: M | Req: FR-IMP-03#8, FR-IMP-15#4, NFR-PRIV-02#1 | Data: `reference/import-formats.md` and every stored template  
Anchor: FR-IMP-03#8.  
New failure: a template drifts from the documented structure.  
Steps: for each provider compare the template (header row or marker, columns, date pattern, amount and sign convention, delimiter, footer rule, foreign-currency and zero-amount handling, reference column) with its section of the document; run its invented sample.  
Expect: they agree; UNVERIFIED items are named in the preview or acceptance record, not guessed; the document holds invented examples only (sensitive-data script ok, TC-PRIV-004); a template change comes with the same document change (review check).

## C. Dedupe and classification on import

**TC-IMP-016** Dedupe scenarios: added and skipped counts  
Pri: P0 | Level: I | Req: FR-IMP-06#1, FR-IMP-06#2, FR-IMP-12#1, FR-IMP-12#2, FR-IMP-12#3, FR-IMP-12#4, FR-IMP-12#5, FR-IMP-12#6, FR-IMP-12#8 | Data: imp-ovl-1, imp-ovl-2, imp-cal-a, imp-ident-1, imp-ident-2, imp-ident-3, imp-isracard-real, imp-isracard-real-variant, imp-max-real, imp-max-real-overlap  
Anchor: FR-IMP-06, FR-IMP-12.  
New failure: a duplicate is added, or a genuine new row (including an identical twin) is skipped.  
Expect (each row starts from an empty store):

| Row | Imports in order | Expect |
|---|---|---|
| a | ovl-1, ovl-2 | ovl-1 10 added, total 930.00; ovl-2 5 added (90.00, 205.00, 40.00, 110.00, 25.00 = 470.00), 5 duplicates (210.00, 15.00, 80.00, 45.00, 70.00 = 420.00); ledger 15 rows, 1,400.00 |
| b | ovl-2, ovl-1 | the same 15 rows and total |
| c | imp-cal-a twice | second: 0 added, 8 duplicates, 0 unparseable; ledger 8 rows |
| d | ident-2, then ident-2 | 3 added (2 x "Coffee Kiosk Nu" 18.00 on 2026-03-02 with different IDs, 36.00, plus Beta Fuel 200.00); re-import 0 added, 3 duplicates |
| e | ident-2, ident-1 | ident-1 adds 1 (Alpha Market 55.00), skips 1; 2 coffee rows remain; the report notes the group (file 1, ledger 2) |
| f | ident-2, ident-3 | 1 added, 2 duplicates; 3 coffee rows |
| g | ident-3 alone; then ident-2 | 3 added; then 0 added, 3 coffee rows |
| h | isracard-real, isracard-real-variant (other vouchers) | 0 added, 2 duplicates (a "possible changed row" note may appear); voucher stored in the reference field; the same rows without the voucher column give the same IDs |
| i | max-real, max-real-overlap (reordered + 1 new) | 3 duplicates, 1 added (Alpha Market 33.00, 2026-03-21, card 0001); the footer total 466.50 is not a row |

**TC-IMP-021** A duplicate leaves the existing record completely untouched  
Pri: P0 | Level: I | Req: FR-IMP-06#3, FR-IMP-06#4, FR-IMP-06#6, FR-IMP-07#2, FR-RUL-05#2, FR-RUL-05#3, FR-DATE-03#2, FR-APR-08#1, D-015 | Data: imp-cal-a, imp-payapp  
Anchor: FR-IMP-06#3, FR-IMP-06#6.  
New failure: a re-import overwrites manual work, approval or an effective date, or re-runs classification on old rows.  
Pre: import imp-cal-a; "Mystery Kiosk Kappa" -> Food/Groceries flag 0 (manual) with note "checked"; "bit transfer Lambda" -> Food/Eating out flag 0 (manual); "Zeta Tools" note "keep"; approve "Alpha Market"; effective date 2026-04-01 on "Beta Fuel". Import imp-payapp; classify "bit transfer Mu" manually as Food/Groceries.  
Steps: re-import imp-cal-a and imp-payapp.  
Expect: 0 added, 8 and 6 duplicates. Every field of every stored row (category, parent, flag, notes, source, approval, effective date, original date, batch, audit history) is unchanged; classification ran on 0 rows (no classification audit entries); no audit entry for the duplicates; "bit transfer Mu" stays Groceries/manual; "PAYBOX Alpha Market" and "Orbit Cafe" stay unclassified.

**TC-IMP-025** Classification runs only on new rows and never guesses  
Pri: P1 | Level: I | Req: FR-IMP-07#1, FR-IMP-07#2, FR-IMP-07#3, FR-RUL-02#2, BR-27 | Data: imp-ovl-1, imp-ovl-2; imp-discount-a (Zeta Kiosk), imp-cal-a (Mystery Kiosk Kappa)  
Anchor: FR-IMP-07#2, BR-27.  
New failure: an import reclassifies existing rows, or an unmatched row gets a guessed category.  
Expect: import ovl-1; change rule "market" to Home/Maintenance (rows unapproved); import ovl-2: its 2 new Alpha Market rows (03-11 90.00, 03-14 110.00) get Maintenance; the 3 old ones (03-01, 03-05, 03-08) keep Groceries; the 5 duplicates are untouched. Unmatched rows are stored Unclassified/Unclassified with flag 0 and source "default" (not "manual"); no suggestion or similarity field exists in the preview, the ledger or the API.

**TC-IMP-039** Stale preview and concurrent commits [NON-V1: D-066, exploratory only]  
Pri: P2 | Level: I | Req: FR-IMP-06#1, FR-IMP-12#1 | Data: imp-ovl-1, imp-ovl-2  
Anchor: QR-09.  
New failure: two commits of one preview add rows twice.  
Steps: user A previews ovl-2 (5 new); user B imports ovl-2; A confirms. Repeat with both confirming at the same instant.  
Expect: A's commit re-checks IDs: 0 added, 10 duplicates (or A is told to refresh the stale preview); never 5 duplicate rows; exactly 15 rows. A double click on Confirm or a repeated confirm request on imp-cal-a adds 8 rows once (one batch); `owner` and `spouse` confirming imp-ident-2 in the same second, 50 times: exactly 3 rows each run, no half batch, no duplicated ID. [QR-09]

## D. Preview and errors

**TC-IMP-028** The preview reports exactly what the commit will do, and writes nothing  
Pri: P1 | Level: I | Req: FR-IMP-05#1, FR-IMP-05#2, FR-IMP-05#3, FR-IMP-05#4, FR-IMP-06#5, FR-IMP-12#4, R-007, R-013 | Data: imp-ovl-1 then imp-ovl-2; imp-ident-2 then imp-ident-3; imp-cal-a then imp-sameday-cal; DS-LEGACY then imp-adoption-cal; imp-install2-m1 then imp-install2-m2  
Anchor: FR-IMP-05.  
New failure: the preview disagrees with the commit, or a preview or cancel writes data.  
Expect:

| Row | Preview | Expect |
|---|---|---|
| a | ovl-2 after ovl-1 | new 5, duplicates 5, unparseable 0, a sample of rows; each duplicate lists its line and the ID of the existing transaction; before confirm the ledger has 10 rows and history 1 batch; after cancel both unchanged and nothing staged |
| b | ident-3 after ident-2 | the group "Coffee Kiosk Nu 18.00, 2026-03-02": 3 in the file, 2 in the ledger, 1 to add |
| c | imp-sameday-cal after imp-cal-a | 2 of 3 new rows fall on dates (2026-03-05, 2026-03-07) holding another batch, with the warning that descriptions may differ between exports; 2026-03-20 not counted; no warning without such rows; migrated history (imp-adoption-cal after DS-LEGACY) counts as another batch |
| d | m2 after m1 | "1 row dated in earlier months" (January, latest imported date 2026-02-05), by month, "0 of them in months with approved transactions"; after approving January: "1 of them" |

**TC-IMP-030** Bad rows are reported by line and reason; good rows still import  
Pri: P0 | Level: I | Req: FR-IMP-05, FR-IMP-08#1, FR-IMP-08#7, FR-IMP-09, FR-IMP-09#1, FR-IMP-09#2, FR-IMP-15#4, FR-SET-04#1, NFR-MONEY-01#2, NFR-MONEY-01#6, D-088 | Data: imp-bad; imp-bad reduced to its 5 bad rows; imp-precision; DS-GEN (0-byte .csv, header-only .csv, .xlsx with an empty sheet); generated rows named below  
Anchor: FR-IMP-09, NFR-MONEY-01#6.  
New failure: a row is dropped silently, or an amount is rounded to fit.  
Expect:

| Row | File | Expect |
|---|---|---|
| a | imp-bad | 3 valid, 5 unparseable: line 3 impossible date, 4 amount not a number, 5 empty description, 7 missing columns, 8 date not in the template format; valid + unparseable = 8 |
| b | confirm imp-bad | 3 stored (Alpha Market 50.00 on 05/03, Gamma Pharmacy 30.00 on 09/03, Parking Iota 15.00 on 12/03); history 3 added, 0 duplicates, 5 unparseable; reasons hold row numbers and reason codes only |
| c | only the 5 bad rows | 0 new, 0 duplicate, 5 unparseable; confirm disabled, or an empty batch only if the product defines it; ledger unchanged [QR-31] |
| d | imp-precision | line 2 12.30, line 4 12.350 = 12.35, line 5 "1,234.5" = 1234.50 accepted exactly; line 3 12.345 unparseable with reason `amount_precision` and its line; the other rows import; no stored amount differs from the file text |
| e | empty file, header-only file, empty sheet | rejected or previewed as "0 rows" with a clear message; nothing written; no batch (or an empty batch only if the design says so) |
| f | a row with a 4,000-character description, emoji, a right-to-left override, a zero-width space, a NUL byte, a tab, a newline inside quotes | stored (control characters removed by the documented normalization) or reported unparseable with a reason; the ID is stable across two imports; the full text stays available |
| g | imp-cal-a plus "Zero Kiosk Nu" 0.00 (invented) | stored as an ordinary expense of 0.00, classified by the rules and counted as added; preview and summary show an informational "zero amount" line with the count, not an error; no total, balance or charity figure changes; a re-import reports it as a duplicate (D-088) |

## E. Credits and refunds

**TC-IMP-040** Credit classification: the decision table (D-043)  
Pri: P0 | Level: I | Req: FR-IMP-14#1, FR-IMP-14#2, FR-IMP-14#3, FR-IMP-14#4, FR-IMP-14#5, FR-IMP-14#7, FR-IMP-14#8, FR-IMP-08#2, FR-IMP-08#5, FR-RUL-01#2, FR-CHR-02#2, FR-CHR-05#2, BR-19, BR-24 | Data: imp-cal-a (-35.00 Pharmacy), imp-cal-b (-100.00 Courses, flag 1), imp-credits-bank (C-1 to C-6), ds-rules; generated card credit "Mystery Kiosk Kappa" -20.00; generated credit "Payroll Market Alpha" 10.00; a card credit matching a rule into the charity category  
Anchor: FR-IMP-14, D-043.  
New failure: a credit becomes income or refund by its wording or source instead of the rule and the category kind.  
Expect:

| Row | Input | Expect |
|---|---|---|
| 1 | C-6 "Employer Payroll Alpha" 8,000.00 | income rule "payroll": income, Work/Salary, flag 1 |
| 2 | C-5 "Gamma Pharmacy" 40.00 | no income rule; expense rule "pharm": refund in Health/Pharmacy, net -40.00 |
| 2 | Cal -35.00 Pharmacy; imp-cal-b -100.00 Courses | refund in Pharmacy (net 85.00 - 35.00 = 50.00); refund in Courses (net 300.00); the Courses refund lowers net flagged expenses by 100.00 |
| 2 | "Payroll Market Alpha" 10.00 | matches both lists; the income list is searched first: income, Salary |
| 3 | C-2 refund wording 15.00, no rule | Unclassified, badge, provisionally a refund: March expenses -15.00, income unchanged; in the work queue |
| 4 | C-3 "Deposit Mystery" 200.00, no refund wording, no rule | Unclassified, badge, provisionally income +200.00; in the work queue |
| 5 | card credit "Mystery Kiosk Kappa" -20.00, no rule | Unclassified, badge, provisionally a refund (-20.00 on expenses) |
| 7 | C-4 refund wording + income rule, 100.00 | income, Work/Salary, flag 1, no refund indicator |
| 8 | classify C-3 into Groceries, then Salary | badge gone; type follows the category kind: refund (-200.00), then income (+200.00); no stored row has income with an expense-side category or a refund indicator with an income-side one |
| - | C-1 bank fee 15.00 debit with refund wording | expense, no refund indicator; matched against expense rules only |
| - | card credit into the charity category | donated reduced by its amount |

**TC-IMP-044** Manual classification of a credit shows the resulting type  
Pri: P1 | Level: E | Req: FR-IMP-14#6, FR-IMP-08#5 | Data: imp-credits-bank (C-2, C-3), the imp-cal-a credit  
Anchor: FR-IMP-14#6.  
New failure: the user cannot see whether the credit becomes income or a refund before saving.  
Steps: classify C-3 into Food/Groceries, then Work/Salary; C-2 into Work/Salary; the card credit into an income-side category and back.  
Expect: next to the category picker the resulting type is shown before saving ("refund" for expense-side, "income" for income-side); the saved type follows (C-3 Groceries refund -200.00, Salary income +200.00; C-2 Salary income despite its wording; the card credit income-side = income); there is no separate income/refund switch.

## F. No retention (canary procedure: test-data.md section 6)

**TC-IMP-050** After every outcome only the allowed data remains  
Pri: P0 | Level: I | Req: FR-IMP-05#1, FR-IMP-10#6, FR-IMP-10#7, FR-IMP-11#1, FR-IMP-11#2, FR-IMP-11#3, FR-IMP-11#4, FR-IMP-15#3, NFR-SEC-03#2, NFR-SEC-03#3, D-073 | Data: canary copy of imp-cal-a (file-name and description canaries); a canary file made unparseable; controllable clock; the backup job  
Anchor: FR-IMP-11, privacy boundary.  
New failure: a file, a copy or a canary survives an import, cancel, failure or timeout, or the history keeps more than its fields.  
Steps: for each outcome below, scan application storage, temp directories, the holding area (list of held uploads), database dump, latest backup, logs, API error bodies, UI error texts and audit entries.  
Expect:

| Outcome | Expect |
|---|---|
| success | the description canary only as the description of the imported rows; the file-name canary only in the history record; no file, blob or temp copy |
| cancel after preview | no canary anywhere, not even the file name; held uploads 0 |
| failed upload (corrupt) | error without file name or content; no canary; held uploads 0 |
| confirm at 14 min 59 s | succeeds |
| confirm at 15 min 1 s | fails "expired"; ledger unchanged; held upload gone; no canary |
| history record | only batch reference, time, provider, file name, counts, earliest and latest date, export date/time (if present), first and last transaction; the stored payload has no other field carrying row data |
| backup after the runs above | canaries only inside transaction data and the history record; no file blob |
| every run | logs, errors and audit hold row numbers, reason codes, ids and changed values only; the file is used for nothing but the preview and its commit |

## G. Screens (until the journeys of D-092) and conditional cases

**TC-IMP-004** Provider is confirmed by the user; auto-detect only suggests  
Pri: P1 | Level: E | Req: FR-IMP-02#1, FR-IMP-05#1, FR-IMP-11#4 | Data: imp-cal-a, imp-discount-a, imp-poalei-a  
Anchor: FR-IMP-02#1.  
New failure: a file is staged under a provider the user did not choose.  
Steps: upload without choosing a provider and try Continue; upload imp-cal-a, read the suggestion, choose Discount, reload the preview; upload imp-poalei-a, correct the suggestion to Poalei if needed and import.  
Expect: Continue is disabled or refused; nothing is staged under a default provider; reloading the preview restores it from the transient store or returns to the upload step with a message; the browser back button after confirming does not re-submit the import; an expired preview link shows "expired" with the ledger unchanged; the suggestion is shown as a suggestion and the user's choice is kept (also after a reload); the Poalei file stores 5 Poalei rows with the dates of fixtures/README 6.

**TC-IMP-012** Rules pending QR-12: foreign currency, European numbers, wrong provider  
Pri: P2 | Level: I | Req: FR-IMP-03#1, FR-IMP-02#1, FR-IMP-09#1, FR-IMP-15#4, FR-SET-03 | Data: imp-isracard-a (row 2: 40.00 USD, ChargeAmount 146.80); "1.234,50"; imp-cal-a uploaded with provider = Discount [PROPOSED: QR-12; BLOCKED: Q-007 for the real column names]  
Anchor: QR-12.  
New failure: a foreign amount enters the totals, a European number is misread, or a wrong-provider file is imported without warning.  
Expect: the card row stores 146.80 (local billed amount) and the currency amount is not added to totals; "1.234,50" is unparseable unless the template declares that format; "-50.00" in a debit column, "(50.00)", "50.00-", "+50.00" and "--5" follow the documented sign convention per provider, ambiguous forms are unparseable, none stores a negative amount; imp-cal-a under the Discount template shows most rows unparseable or a header-mismatch warning, never 8 silently mis-parsed rows.

**TC-IMP-075** Unverified card transaction types and installment details  
Pri: P2 | Level: I | Req: FR-DATE-08#2, FR-DATE-08#4, FR-IMP-03#3 | Data: imp-max-real; a generated Isracard-structure row with installment text in the additional-details column [PROPOSED; UNVERIFIED layout]  
Anchor: FR-DATE-08, R-001.  
New failure: an unknown transaction type or an unverified installment layout is guessed.  
Expect: Max `transaction type` values other than "regular" are reported in the preview as "unknown transaction type"; the Isracard installment-text row is imported with the purchase date, no automatic effective date, the report lists "installment without billing date" and warns that installment handling is unverified.

## Absorbed IDs (D-091)

Retired IDs are never reused. A reference to an old ID means the case named here.

| Old | Absorbed into | Note |
|---|---|---|
| TC-IMP-002 | TC-IMP-001 | XLSX twins |
| TC-IMP-005, TC-IMP-006 | TC-IMP-004 | |
| TC-IMP-009, TC-IMP-010, TC-IMP-011 | TC-IMP-008 | rows d2-d7, s1-s3, p1 |
| TC-IMP-013 | TC-IMP-007 | provider category ignored |
| TC-IMP-014 | TC-IMP-008, TC-IMP-012 | row n1; European format |
| TC-IMP-017, TC-IMP-018, TC-IMP-019, TC-IMP-020 | TC-IMP-016 | rows c to g |
| TC-IMP-022, TC-IMP-024 | TC-IMP-021 | |
| TC-IMP-023 | TC-IMP-028 | row a |
| TC-IMP-026 | TC-IMP-025 | |
| TC-IMP-027 | TC-IMP-007 | no nulls |
| TC-IMP-029 | TC-IMP-028 | row b |
| TC-IMP-031, TC-IMP-032 | TC-IMP-030 | rows b, c |
| TC-IMP-033 | TC-IMP-012 | wrong provider |
| TC-IMP-034, TC-IMP-035, TC-IMP-036, TC-IMP-037, TC-IMP-038 | TC-IMP-007 | |
| TC-IMP-041, TC-IMP-042, TC-IMP-043, TC-IMP-045, TC-IMP-046, TC-IMP-047, TC-IMP-048 | TC-IMP-040 | decision-table rows |
| TC-IMP-051, TC-IMP-052, TC-IMP-053, TC-IMP-054, TC-IMP-055, TC-IMP-056 | TC-IMP-050 | outcome rows |
| TC-IMP-058, TC-IMP-062 | TC-IMP-057 | validation |
| TC-IMP-059 | TC-IMP-008 | row d8 |
| TC-IMP-060 | TC-IMP-061 | billing fields |
| TC-IMP-063, TC-IMP-064 | TC-IMP-028 | rows c, d |
| TC-IMP-065 | TC-IMP-030 | row d (also absorbs TC-MONEY-006) |
| TC-IMP-067 | TC-IMP-066 | Max |
| TC-IMP-068 | TC-IMP-008 | rows d3, d4, d5, d6, d7 |
| TC-IMP-069 | TC-IMP-081 | preamble and footer variants |
| TC-IMP-072, TC-IMP-073 | TC-IMP-016 | rows h, i |
| TC-IMP-074 | TC-IMP-077 | superseded by the Architect's number-cell rule |
| TC-IMP-076 | TC-IMP-075 | |
| TC-IMP-079 | TC-IMP-003 | file limits |
| TC-IMP-080 | TC-IMP-050 | 15-minute rows |

## Changelog

- 2026-12-15: Initial draft (QA lead).
- 2026-12-16: Owner decisions applied (credits by category kind, card purchase date); real provider structures (section G).
- 2026-12-17: Round 4: TC-IMP-078 to TC-IMP-081 (D-073).
- 2026-12-17: Consolidation pass (D-089 to D-091): 80 case IDs to 25; vector tables, one level per case, priorities re-rated; absorbed IDs listed above.
