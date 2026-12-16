# Test cases: migration and reconciliation (TC-MIG)

Status: draft
Date: 2026-12-15
Owner: QA lead

Datasets: DS-LEGACY (`legacy-sheet-2026.csv`, `legacy-rules.csv`, `legacy-mapping.csv`; expected results in fixtures/README section 7) and `imp-legacy-overlap-cal.csv`. The real legacy sheet is never used in automated tests or by builder sessions: TC-MIG-017 is run by the owner in the private environment (test-data.md section 1 rule 4).

**TC-MIG-001** Transaction count and date range match the source  
Pri: P0 | Level: I | Req: FR-MIG-01#1 | Data: DS-LEGACY  
Expect: 24 transactions stored; earliest date 2026-01-05, latest 2026-03-31; count per month 7 / 7 / 10 (Jan L01-L07; Feb L08-L14; Mar L15-L24); the two identical rows L08 and L09 are both present.

**TC-MIG-002** Classifications preserved as they are, not re-derived  
Pri: P0 | Level: I | Req: FR-MIG-01#2, FR-MIG-01#3 | Data: DS-LEGACY  
Expect: every row has the category and flag of its sheet row. L14 ("Mystery Kiosk Kappa", hand-classified Groceries) stays Groceries although the rules would give Unclassified; L10 stays a refund-style negative expense row in Pharmacy; L23 stays Internal transfer; flags as in the sheet (Salary 1, Courses 1, Tools 1, others 0). Classification source "migrated" on all 24.

**TC-MIG-003** Rows unclassified in the sheet stay unclassified  
Pri: P0 | Level: I | Req: FR-MIG-01#2 | Data: DS-LEGACY  
Expect: L12 ("bit transfer Lambda" 150.00, 2026-02-22) and L21 ("Mystery Kiosk Kappa" 77.00, 2026-03-18) are in Unclassified; no guess; both appear in the work queue.

**TC-MIG-004** Approval state after migration  
Pri: P0 | Level: I | Req: FR-MIG-01#4, FR-APR-07#1, D-034 | Data: DS-LEGACY  
Expect: 22 classified rows are approved; L12 and L21 are unapproved. A subsequent rule edit plus re-apply to all rows changes none of the 22; with the explicit "include approved" option the preview lists exactly the approved rows that would change.

**TC-MIG-005** Reconciliation report: zero differences  
Pri: P0 | Level: I+E | Req: FR-MIG-02#1 | Data: DS-LEGACY  
Expect: the report lists every (category, month) with source total and migrated total and difference 0.00: Groceries 420.50 / 1,107.80 / 500.00; Fuel 250.00 (Jan); Pharmacy 85.00 / -35.00 / 60.00; Donations 300.00 (Jan) and 500.00 (Mar); Courses 400.00 (Feb); Parking 40.00 (Mar); Tools 120.00 (Mar); Unclassified 150.00 (Feb) and 77.00 (Mar); Internal transfer 1,185.75 (Jan) and 1,000.00 (Mar); Salary 8,000.00 / 8,000.00 / 10,000.00; Rent income 3,000.00 (Jan) and 3,000.00 (Mar). Overall verdict "no differences". Internal transfer and Unclassified are included in the report although the dashboard excludes internal transfers from its totals. [QR-08]

**TC-MIG-006** Reconciliation lists planted differences  
Pri: P0 | Level: I | Req: FR-MIG-02#1 | Data: DS-LEGACY with L08 amount changed to 515.41 in the source copy given to the reconciler, and a second variant with one source row missing  
Expect: the report shows exactly one difference: Groceries 2026-02 source 1,107.81 vs migrated 1,107.80, difference 0.01; the second variant shows the missing row's category-month with the difference equal to its amount; every other cell reads 0.00; verdict "differences found" with their count.

**TC-MIG-007** Reconciliation ignores the date basis and effective dates  
Pri: P0 | Level: I+E | Req: FR-MIG-02#2, FR-DATE-05#2 | Data: DS-LEGACY  
Steps: set an effective date 2026-04-01 on L18 (bonus dated 2026-03-31); set the dashboard basis to effective; run the reconciliation again.  
Expect: the report is byte-identical to TC-MIG-005 (Salary March still 10,000.00, no April column); the report states "original date basis".

**TC-MIG-008** Rules migrate in order, with a clean-up report  
Pri: P0 | Level: I | Req: FR-MIG-03#2, FR-MIG-03#1 | Data: legacy-rules.csv  
Expect: 17 source rules -> 15 stored (13 expense, 2 income) in the original relative order; the clean-up report lists exactly two removals: expense position 10 (empty keyword) and expense position 11 (exact duplicate of "course" at position 5); the second "shop" rule (position 13, Groceries) is kept as is; rules are editable afterwards on the management page. [duplicate definition: QR-26]

**TC-MIG-009** Classification parity of the migrated rules  
Pri: P0 | Level: I | Req: FR-MIG-03#1 | Data: DS-LEGACY descriptions, migrated rules  
Steps: classify every description of the 24 legacy rows (expense or income list as the row's direction) with the migrated rules.  
Expect: the result equals the sheet's category for 23 rows; the only difference is L14 (hand-classified in the sheet, no rule matches), which the test lists as "manual in source" and excludes.

**TC-MIG-010** Sub-to-parent mapping migrates as it is  
Pri: P1 | Level: I | Req: FR-MIG-03#2 | Data: legacy-mapping.csv  
Expect: 14 sub categories with the stated parents (for example Groceries -> Food, Tools -> Work costs, Salary -> Work, Rent income -> Rental); every legacy row's sub category exists; no extra and no missing mapping; all editable.

**TC-MIG-011** Later provider file overlapping migrated rows adds only new rows  
Pri: P0 | Level: I+E | Req: FR-MIG-04#1, FR-IMP-12#1 | Data: DS-LEGACY migrated, then `imp-legacy-overlap-cal.csv` (card CARD-A mapped to account cal-1)  
Expect: 5 duplicates (L01, L02, L03, L08, L09: including BOTH identical 515.40 rows) and 1 added (Alpha Market 99.00 on 2026-01-12); ledger 25 rows; the migrated rows keep category, approval and notes. A failing implementation adds 6 (duplicating history). [QR-05: depends on legacy descriptions equal to export descriptions after normalization]

**TC-MIG-012** Migration is re-runnable  
Pri: P0 | Level: I | Req: FR-MIG-05#1 | Data: DS-LEGACY  
Expect: running the same migration twice leaves 24 transactions; the second run reports 0 added and 24 duplicates; rules are not doubled (15), mapping not doubled.

**TC-MIG-013** Re-run does not overwrite later edits  
Pri: P0 | Level: I | Req: FR-MIG-05#1, FR-APR-07#1 | Data: DS-LEGACY  
Steps: after migration change L12 to Food/Groceries (manual), edit a rule, add notes on L01, set an effective date on L18; run the migration again.  
Expect: all those edits intact; 0 added; rule edits not reverted; reconciliation (original basis) still shows zero differences except the planned manual change of L12 (Unclassified 2026-02 150.00 -> Groceries 2026-02 +150.00), reported as a difference with explanation. [QR-26]

**TC-MIG-014** Month-by-category matrix equals the legacy sheet  
Pri: P0 | Level: I+E | Req: FR-DASH-05#1, FR-MIG-02#1 | Data: DS-LEGACY  
Expect: the dashboard matrix (basis original) shows for each category and month the same value as the sheet table of fixtures/README 7, with internal transfers handled by the documented rule (excluded from the dashboard matrix; present in the reconciliation). Income/expense totals per month: income 11,000.00 / 8,000.00 / 13,000.00; net expenses 1,055.50 / 1,622.80 / 1,297.00. [QR-08]

**TC-MIG-015** Bank-credit refund rule is not applied to history  
Pri: P1 | Level: I | Req: FR-MIG-01#3, FR-IMP-14, D-023 | Data: DS-LEGACY plus a legacy row "זיכוי עמלה" 15.00 classified Income/Salary in the sheet (synthetic addition)  
Expect: it is migrated as income exactly as the sheet says; no refund conversion; the reconciliation shows zero difference; a new import of a similar credit afterwards follows FR-IMP-14.

**TC-MIG-016** No per-rule refund/income review or special report  
Pri: P2 | Level: E | Req: FR-MIG-06#1 | Data: DS-LEGACY  
Expect: the migration output contains the clean-up report (TC-MIG-008) and the reconciliation only; no refund-vs-income verdict list, no adjustment line in the reconciliation.

**TC-MIG-017** Real-data reconciliation (owner, private environment)  
Pri: P0 | Level: M | Req: FR-MIG-02#1, FR-MIG-01#1, BR-12, D-011 | Data: the owner's real sheet  
Steps: follow acceptance-plan.md section "M8 and final acceptance: real migration run".  
Expect: transaction count and date range equal the sheet's; reconciliation shows zero differences, or each difference is listed and explained by a documented legacy quirk and accepted by the owner. Result recorded as pass/fail and number of differences only; no amounts leave the private environment.

**TC-MIG-018** Migrated rows trace to a migration batch  
Pri: P1 | Level: I | Req: FR-IMP-08#1, FR-IMP-08#3 | Data: DS-LEGACY  
Expect: every migrated row has a batch reference (a migration batch); the PRD wording "empty only for migrated rows, which carry a migration-batch reference instead" is implemented consistently (no row without any batch reference). The history lists the migration batch with kind "migration", count 24, dates 2026-01-05..2026-03-31. [QR-26]

**TC-MIG-019** Legacy-sheet quirks do not change the result  
Pri: P1 | Level: I | Req: FR-MIG-01#1, R-004 | Data: DS-LEGACY converted into a quirky variant: amounts as text with thousands separators ("1,185.75"), trailing spaces in descriptions, dates as text in one half and true dates in the other, blank rows between months, a header repeated mid-sheet  
Expect: the same 24 rows and the same reconciliation as TC-MIG-005; blank and repeated-header lines reported as skipped lines (not as transactions, not silently); any row that cannot be read is listed with line number and reason.

**TC-MIG-020** Rows outside 2026 in the source  
Pri: P2 | Level: I | Req: FR-MIG-01#1, BR-12 | Data: DS-LEGACY plus one row dated 2025-12-30 [BLOCKED: QR-26]  
Expect: the PRD says one year (2026); the owner decides whether out-of-year rows are rejected, migrated, or flagged. The case asserts the decision and that the count/date-range check reports the discrepancy against the source.

**TC-MIG-021** Migrated and imported rows have compatible IDs  
Pri: P0 | Level: U+I | Req: FR-MIG-04#1, FR-IMP-12#3 | Data: DS-LEGACY, imp-legacy-overlap-cal  
Expect: the ID of migrated row L01 equals the ID the same transaction receives from the provider import (see TC-ID-011); L08 and L09 receive occurrences 1 and 2 as an import would.

**TC-MIG-022** A migrated row is recognized as a duplicate of a later export (refunds and transfers included)  
Pri: P0 | Level: I+E | Req: FR-MIG-04#1, FR-IMP-12#1 | Data: DS-LEGACY migrated, then imp-legacy-overlap-cal, imp-legacy-overlap-cal-refund, imp-legacy-overlap-discount  
Steps: after the migration import each of the three files (accounts mapped: CARD-A -> cal-1, disc-main).  
Expect (owner decision 2026-12-16 f): the legacy sheet stored refunds and internal transfers as rows, and migrated rows get IDs from the same algorithm as imports, so: the Cal refund row L10 (-35.00, 14/02/2026) is a duplicate; the Discount rows L06 (1,185.75) and L23 (1,000.00) are duplicates; with imp-legacy-overlap-cal 5 duplicates and 1 added; ledger afterwards 25 rows; no migrated row changes (category, approval, notes). The provider reference of an export row, when present, plays no part in the match (decision g).
