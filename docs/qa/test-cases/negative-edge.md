# Test cases: negative and edge cases (TC-NEG)

Status: draft
Date: 2026-12-15
Owner: QA lead

**TC-NEG-001** Empty file and header-only file  
Pri: P1 | Level: E | Req: FR-IMP-05, FR-IMP-09 | Data: DS-GEN (0-byte .csv; a .csv with only the header line; a .xlsx with an empty sheet)  
Expect: each rejected or previewed with "0 rows" and a clear message; nothing written; no batch created (or an empty batch only if the design says so); no crash.

**TC-NEG-002** Duplicate and missing header columns  
Pri: P2 | Level: E | Req: FR-IMP-09 | Data: a Cal-style file with a repeated column name; with the amount column missing  
Expect: file-level error naming the missing/duplicated mapped column (never the file name); no partial parse.

**TC-NEG-003** Very long description and special characters  
Pri: P2 | Level: E+I | Req: FR-IMP-08#1, FR-SET-04#1 | Data: a row with a 4,000-character description, emoji, a right-to-left override control character, a zero-width space, a NUL byte, a tab, a newline inside quotes  
Expect: the row is stored (control characters removed per the documented normalization, or the row reported unparseable with a reason); the table layout does not break; the long text is truncated for display with the full text available; the ID is stable across two imports.

**TC-NEG-004** Zero-amount row is stored and noted, not an error (D-088)  
Pri: P2 | Level: U+E | Req: FR-IMP-08#1, FR-IMP-08#7, FR-IMP-15#4, D-088 | Data: imp-cal-a plus one generated Cal-style row "Zero Kiosk Nu" 0.00 (invented)  
Steps: import the file; read the preview and the import summary; open the ledger; read the dashboard and charity totals before and after; re-import the same file.  
Expect: the zero row is stored as an ordinary expense with amount 0.00, shown in the ledger, classified by the usual rules and counted as an added row; the preview and the summary show an informational "zero amount" line naming the number of such rows, not an error or an unparseable row; no total, balance or charity figure changes; the re-import reports it as a duplicate like any other row.

**TC-NEG-005** Negative number in a debit column; sign-only and parenthesized amounts  
Pri: P2 | Level: U | Req: FR-IMP-03#1 [QR-12] | Data: "-50.00" in Debit; "(50.00)"; "50.00-"; "+50.00"; "--5"  
Expect: the documented sign convention applies per provider; ambiguous forms are reported unparseable rather than guessed; none stores a negative amount.

**TC-NEG-006** Very large and very precise amounts  
Pri: P1 | Level: U+I | Req: FR-IMP-03#1, FR-CHR-02 | Data: 9,999,999.99; 0.01; 12.345 (three decimals); 1e3  
Expect: 9,999,999.99 stored exactly and summed exactly; 12.345 is rejected as unparseable or rounded per the documented rule (never silently truncated differently on csv and xlsx); "1e3" is not interpreted as 1000 unless the template says numeric cell.

**TC-NEG-007** Impossible, ambiguous and boundary dates  
Pri: P1 | Level: U | Req: FR-IMP-03#1 | Data: 29/02/2026 (not a leap year), 29/02/2028 (leap), 00/01/2026, 32/01/2026, 1/1/2026 (no zero padding), 2026-03-11 (ISO) in a DD/MM file, 05/03/26 (two-digit year)  
Expect: 29/02/2028 valid; 29/02/2026, 00/01/2026, 32/01/2026 unparseable with reason; non-padded dates accepted per template rules; ISO and two-digit year rejected (strict template) unless documented; no date is "corrected" silently.

**TC-NEG-008** Future-dated and very old rows  
Pri: P2 | Level: E | Req: FR-IMP-08, FR-DASH-02 | Data: a row dated 2027-06-01 and a row dated 1999-01-01  
Expect: stored (or reported per documented limits), included in the correct year views, not in the current period; charity treats them by their original date.

**TC-NEG-009** Mixed providers in one file  
Pri: P2 | Level: E | Req: FR-IMP-02, FR-IMP-09 | Data: a Discount file with a Cal-style block appended  
Expect: the foreign block is reported as unparseable rows with reasons; valid rows import; nothing from the block is stored.

**TC-NEG-010** Double-click and repeated confirm [NON-V1: D-066, exploratory only]  
Pri: P0 | Level: E+I | Req: FR-IMP-06#1, FR-IMP-12#1 | Data: imp-cal-a  
Steps: click Confirm twice quickly; send the confirm request twice.  
Expect: 8 rows added once; the second request is a no-op or reports 8 duplicates; one batch in the history (or one committed and one zero-add as documented); never 16 rows.

**TC-NEG-011** Two users import the same file at the same time [NON-V1: D-066, exploratory only]  
Pri: P0 | Level: I | Req: FR-IMP-12#1 [QR-09] | Data: imp-ident-2  
Steps: `owner` and `spouse` confirm the same file within the same second (repeat 50 times).  
Expect: in every run the ledger holds exactly 3 rows (two coffee rows, one fuel row); the loser reports duplicates; no failed state, no half batch, no row with a duplicated ID.

**TC-NEG-012** Two users edit the same transaction at the same time [NON-V1: D-066, exploratory only]  
Pri: P1 | Level: I | Req: FR-RUL-11, NFR-AUD-01 [QR-09] | Data: DS-CORE  
Expect: either the second save is rejected with "changed by someone else, reload", or last-write-wins with both changes audited in order; never a silent loss of an audit entry and never a mixed state (category from one edit, flag from the other without either having chosen it).

**TC-NEG-013** Whitespace and Unicode variants in keywords and descriptions  
Pri: P2 | Level: U | Req: FR-RUL-02 [QR-13, QR-20] | Data: keyword "market" vs description "MARKET" with NBSP, with right-to-left mark inside, with doubled spaces, with a combining mark; Hebrew keyword with and without vowel points  
Expect: the documented normalization applies identically to keywords and descriptions (rule matching and ID use the same normalized text); no variant causes a crash; results are consistent between import-time classification and re-apply.

**TC-NEG-014** Very long keyword and many rules  
Pri: P3 | Level: U+E | Req: FR-RUL-03 | Data: a 500-character keyword; 1,000 rules  
Expect: accepted or rejected with a documented limit; with about 300 rules (the migrated volume) classification of 2,000 rows completes within the import bound (TC-PERF-002); reorder of a 1,000-rule list stays correct and atomic.

**TC-NEG-015** Direct requests that bypass the UI  
Pri: P0 | Level: I | Req: FR-APR-01#3, FR-APR-03#3, FR-CAT-03#1, FR-DATE-01#2, FR-IMP-08#6, FR-IMP-13#2 | Data: DS-APR, DS-CORE  
Steps: send directly to the server: approve an unclassified row; change an approved row's category without the explicit option; delete a reserved category; change an original date; confirm an undo without the confirmation; set a negative amount; set a rule with an empty keyword; create a sub category without a parent.  
Expect: every request is refused by the server with a clear error and no data change; the rules live in the server, not only in the UI.

**TC-NEG-016** Notes and reasons: length and markup  
Pri: P3 | Level: E | Req: FR-RUL-05#4, FR-RUL-11 | Data: notes of 10,000 characters; reason with markup  
Expect: stored literally within the documented length (or refused with a message); displayed escaped; never executed.

**TC-NEG-017** Switching language/direction mid-task  
Pri: P3 | Level: E | Req: FR-SET-02#1 | Data: DS-CORE  
Expect: changing direction while a filter, a selection, a dialog or an unsaved edit is open keeps the state (or warns); no data loss; no stuck layout.

**TC-NEG-018** Browser back, reload and expired transient steps  
Pri: P2 | Level: E | Req: FR-IMP-05#1, FR-IMP-11#4 | Data: imp-cal-a  
Steps: reload the preview page; use the browser back button after confirming; open the confirm link of an expired preview.  
Expect: reload of the preview either restores it from the transient store or returns to the upload step with a message; back after confirm does not re-submit the import (no duplicate batch); an expired preview shows "expired" and the ledger is unchanged.

**TC-NEG-019** Deleting or editing data that other records reference  
Pri: P1 | Level: I | Req: FR-CAT-05#9, FR-RUL-03 | Data: DS-CORE, ds-rules  
Expect: deleting a category that has been used (transactions, rules, or as a replacement) is refused and cancellation is offered; deleting a rule that classified existing rows leaves those rows unchanged (their category is data, not a live link) and their classification source still shows the provenance.

**TC-NEG-020** Clock and time-zone edges  
Pri: P2 | Level: I | Req: FR-CHR-08, FR-DASH-02, FR-DATE-01#7 | Data: controllable clock set to 2026-12-31 23:59 and 2027-01-01 00:01 in different time zones  
Expect: dates of transactions are calendar dates and do not shift with the viewer's time zone; "current year" default switches by the documented time zone at the year turn; audit timestamps are in an unambiguous zone and displayed consistently.

**TC-NEG-021** Value limits are enforced by the server  
Pri: P1 | Level: U+I | Req: FR-IMP-08#7, FR-IMP-08#6, FR-SET-06#1, D-054, D-080 | Data: validation rules of the design (limits M for the opening balance and amount maximum as documented there)  
Steps: submit directly to the server: an import row of 0.00 (stored with a note, TC-NEG-004); an opening balance of the documented maximum, one cent above it, and a negative figure; an extra percentage of -1, 0, 10, 10.5, 10.55 and 10.555; an edit of the amount, description, direction, original date and ID of a stored transaction.  
Expect: the opening balance at the maximum is accepted, above it or negative is refused with a message (a direction is chosen separately for the opening charity balance, TC-SET-009); the extra percentage accepts 0, 10, 10.5 and 10.55 (non-negative, at most two decimals) and refuses -1 and 10.555 with a message, leaving the stored value unchanged; the five immutable fields of a stored transaction are refused on every route (TC-DATE-003); each refusal changes nothing and writes no audit entry.
