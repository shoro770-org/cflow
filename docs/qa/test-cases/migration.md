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
Pri: P0 | Level: I+E | Req: FR-MIG-02#1, FR-MIG-02#6 | Data: DS-LEGACY  
Expect: the report lists every (category, month) with source total and migrated total and difference 0.00: Groceries 420.50 / 1,107.80 / 500.00; Fuel 250.00 (Jan); Pharmacy 85.00 / -35.00 / 60.00; Donations 300.00 (Jan) and 500.00 (Mar); Courses 400.00 (Feb); Parking 40.00 (Mar); Tools 120.00 (Mar); Unclassified 150.00 (Feb) and 77.00 (Mar); Internal transfer 1,185.75 (Jan) and 1,000.00 (Mar); Salary 8,000.00 / 8,000.00 / 10,000.00; Rent income 3,000.00 (Jan) and 3,000.00 (Mar). Overall verdict "no differences". Internal transfer and Unclassified are included in the comparison because the sheet's totals include them (D-084), although the dashboard excludes internal transfers from its totals; the separate lines of TC-MIG-023 and TC-MIG-035 allow the comparison without them.

**TC-MIG-006** Reconciliation lists planted differences  
Pri: P0 | Level: I | Req: FR-MIG-02#1 | Data: DS-LEGACY with L08 amount changed to 515.41 in the source copy given to the reconciler, and a second variant with one source row missing  
Expect: the report shows exactly one difference: Groceries 2026-02 source 1,107.81 vs migrated 1,107.80, difference 0.01; the second variant shows the missing row's category-month with the difference equal to its amount; every other cell reads 0.00; verdict "differences found" with their count.

**TC-MIG-007** Reconciliation ignores the date basis and effective dates  
Pri: P0 | Level: I+E | Req: FR-MIG-02#5, FR-DATE-05#2 | Data: DS-LEGACY  
Steps: set an effective date 2026-04-01 on L18 (bonus dated 2026-03-31); set the dashboard basis to effective; run the reconciliation again.  
Expect: the report is byte-identical to TC-MIG-005 (Salary March still 10,000.00, no April column); the report states "original date basis".

**TC-MIG-008** Rules migrate in order, with a clean-up report  
Pri: P0 | Level: I | Req: FR-MIG-03#2, FR-MIG-03#1 | Data: legacy-rules.csv  
Expect: 17 source rules -> 13 stored from the sheet (11 expense, 2 income) in the original relative order, behind the 2 seeded whole-word payment-app rules (positions 1 and 2, TC-RUL-038); the clean-up report lists exactly four lines: two removals, expense position 10 (empty keyword) and expense position 11 (exact duplicate of "course" at position 5), and two replacements, expense positions 1 ("bit") and 2 ("paybox") replaced by the seeded whole-word rules (D-082); the second "shop" rule (position 13, Groceries) is kept as is; rules are editable afterwards on the management page.

**TC-MIG-009** Classification parity of the migrated rules  
Pri: P0 | Level: I | Req: FR-MIG-03#1, FR-MIG-03#2 | Data: DS-LEGACY descriptions, migrated rules plus the seeded rules  
Steps: classify every description of the 24 legacy rows (expense or income list as the row's direction) with the migrated rules.  
Expect: the result equals the sheet's category for 23 rows; the only difference is L14 (hand-classified in the sheet, no rule matches), which the test lists as "manual in source" and excludes; L12 "bit transfer Lambda" is matched by the seeded whole-word "bit" rule that replaced the legacy substring rule (D-082) and is Unclassified as in the sheet.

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
Pri: P0 | Level: M | Req: FR-MIG-02#1, FR-MIG-01#1, FR-MIG-01#7, NFR-PRIV-02#2, BR-12, D-011 | Data: the owner's real sheet  
Steps: follow acceptance-plan.md section "M8 and final acceptance: real migration run".  
Expect: transaction count and date range equal the sheet's; reconciliation shows zero differences, or each difference is listed and explained by a documented legacy quirk and accepted by the owner. Result recorded as pass/fail and number of differences only; no amounts leave the private environment.

**TC-MIG-018** Migrated rows trace to a migration batch  
Pri: P1 | Level: I | Req: FR-IMP-08#1, FR-IMP-08#3 | Data: DS-LEGACY  
Expect: every migrated row has a batch reference (a migration batch); the PRD wording "empty only for migrated rows, which carry a migration-batch reference instead" is implemented consistently (no row without any batch reference). The history lists the migration batch with kind "migration", count 24, dates 2026-01-05..2026-03-31. [QR-26]

**TC-MIG-019** Legacy-sheet quirks do not change the result  
Pri: P1 | Level: I | Req: FR-MIG-01#1, R-004 | Data: DS-LEGACY converted into a quirky variant: amounts as text with thousands separators ("1,185.75"), trailing spaces in descriptions, dates as text in one half and true dates in the other, blank rows between months, a header repeated mid-sheet  
Expect: the same 24 rows and the same reconciliation as TC-MIG-005; blank and repeated-header lines reported as skipped lines (not as transactions, not silently); any row that cannot be read is listed with line number and reason.

**TC-MIG-020** Rows outside 2026 in the source  
Pri: P2 | Level: I | Req: FR-MIG-01#1, FR-MIG-01#7, BR-12, D-011 | Data: DS-LEGACY plus one row dated 2025-12-30 and one dated 2027-01-02  
Expect: only 2026 is migrated (D-011, migration specification section 1): the two out-of-year rows are not imported, are counted and listed by month in the report, and the 24 rows of DS-LEGACY are stored; the count and date-range check (TC-MIG-001) states the 2 skipped rows rather than reading as a mismatch.

**TC-MIG-021** Migrated and imported rows have compatible IDs  
Pri: P0 | Level: U+I | Req: FR-MIG-04#1, FR-IMP-12#3 | Data: DS-LEGACY, imp-legacy-overlap-cal  
Expect: the ID of migrated row L01 equals the ID the same transaction receives from the provider import (see TC-ID-011); L08 and L09 receive occurrences 1 and 2 as an import would.

**TC-MIG-022** A migrated row is recognized as a duplicate of a later export (refunds and transfers included)  
Pri: P0 | Level: I+E | Req: FR-MIG-04#1, FR-IMP-12#1 | Data: DS-LEGACY migrated, then imp-legacy-overlap-cal, imp-legacy-overlap-cal-refund, imp-legacy-overlap-discount  
Steps: after the migration import each of the three files (accounts mapped: CARD-A -> cal-1, disc-main).  
Expect (owner decision 2026-12-16 f): the legacy sheet stored refunds and internal transfers as rows, and migrated rows get IDs from the same algorithm as imports, so: the Cal refund row L10 (-35.00, 14/02/2026) is a duplicate; the Discount rows L06 (1,185.75) and L23 (1,000.00) are duplicates; with imp-legacy-overlap-cal 5 duplicates and 1 added; ledger afterwards 25 rows; no migrated row changes (category, approval, notes). The provider reference of an export row, when present, plays no part in the match (decision g).

## Round 2 (D-048, D-049, D-057, FR-MIG-07)

**TC-MIG-023** The reconciliation report lists internal transfers, refunds and unclassified rows separately  
Pri: P0 | Level: I+E | Req: FR-MIG-02#2, FR-MIG-02#3, FR-MIG-02#4, FR-MIG-02#1 | Data: DS-LEGACY  
Expect: besides the per sub-category per-month table of TC-MIG-005 (zero differences) the report lists: internal transfers per month outside the category totals (January count 1, total 1,185.75; March count 1, total 1,000.00); refunds per month with count and total (February count 1, total 35.00, in addition to their net effect on Pharmacy); unclassified rows as their own line (February 150.00, March 77.00). The sheet can be compared with and without transfers.

**TC-MIG-024** Legacy refunds and internal transfers migrate as rows, not dropped, merged or reclassified  
Pri: P0 | Level: I | Req: FR-MIG-01#5, D-048 | Data: DS-LEGACY  
Expect: L10 (-35.00 Pharmacy) is a refund row (type expense, refund indicator set, amount 35.00) in Pharmacy; L06 and L23 are rows in Internal transfer (excluded from dashboard totals, visible in the ledger); all 24 rows exist; no merge of L08 and L09.

**TC-MIG-025** The sign/column mapping is written down before migration  
Pri: P1 | Level: M | Req: FR-MIG-01#6 | Data: migration specification  
Expect: a migration specification document exists before the run and states how the sheet's signs and columns map to (type, refund indicator); the case checks each DS-LEGACY row type against it (L10 negative expense -> refund).

**TC-MIG-026** A legacy row and the matching provider row get identical IDs; no reference needed  
Pri: P0 | Level: U | Req: FR-MIG-04#2, FR-MIG-04#3, FR-IMP-12#9, FR-IMP-12#8 | Data: fixed inputs (L01 and imp-legacy-overlap-cal line 2)  
Expect: ID(L01) = ID(file row 05/01/2026 Alpha Market 420.50) exactly; the legacy row has no reference and none is stored; adding a reference to the file row does not change its ID.

**TC-MIG-027** Compatibility check, dry run  
Pri: P0 | Level: I+M | Req: FR-MIG-07#1, FR-MIG-07#2, FR-MIG-07#4, D-085 | Data: imp-legacy-overlap-cal after migration (synthetic stand-in for the owner's real export, which the owner uploads in the application and no session ever sees)  
Expect: the dry run writes nothing; it reports rows matched by ID (5), rows matched only by a looser comparison (0 here) with the differing fields on screen, and unmatched rows (1: Alpha Market 99.00); a variant file with changed descriptions reports the count of migrated rows that match no export row and produces no silent duplicates; the stored record contains only pass/fail and counts.

**TC-MIG-028** The migration is not accepted while a provider's check fails  
Pri: P1 | Level: I | Req: FR-MIG-07#3, D-085 | Data: two providers, one failing check  
Expect: acceptance is refused while the check fails for any provider with an available sample; providers without a sample (Q-007) do not block and are named in the acceptance record.

**TC-MIG-029** Adoption step: preview proposals  
Pri: P0 | Level: I+E | Req: FR-MIG-07#5, FR-IMP-05#2 | Data: DS-LEGACY migrated, imp-adoption-cal  
Expect: the preview shows "confirmed duplicates by ID 0, proposed adoptions 2, new 1": pairs shown side by side with differing fields: "Alpha Market Branch 3" vs L16 "Alpha Market" (500.00, 2026-03-05) and "GAMMA PHARMACY LTD" vs L24 "Gamma Pharmacy" (60.00, 2026-03-29); "Parking Iota" 41.00 has no candidate (amount differs from L20 40.00).

**TC-MIG-030** Adoption: confirm re-keys the legacy row; later re-import dedupes by ID alone  
Pri: P0 | Level: I | Req: FR-MIG-07#6, FR-MIG-07#8, FR-APR-07#1 | Data: as TC-MIG-029, confirm all  
Expect: the two incoming rows are not inserted; L16 and L24 take the IDs the incoming rows compute (audited re-key: old ID, new ID, batch, user); one new row inserted: ledger 25 rows; L16 and L24 keep category, approval, notes; they are no longer marked legacy; re-importing imp-adoption-cal adds 0 (3 duplicates by ID alone).

**TC-MIG-031** Adoption: reject inserts the rows as new; nothing merged silently  
Pri: P0 | Level: I | Req: FR-MIG-07#7 | Data: as TC-MIG-029, reject all  
Expect: all 3 incoming rows inserted as new (ledger 27 rows); L16 and L24 remain, still marked legacy; no row changed; a mixed decision (confirm one, reject one) works per group.

**TC-MIG-032** Installment rows are always handled by adoption  
Pri: P0 | Level: I | Req: FR-MIG-07#8, FR-IMP-12#10 | Data: legacy-sheet-install.csv migrated, then imp-install2-m1  
Expect: the legacy row L90 (Gamma Appliances 100.00, 2026-01-10, no installment number) is proposed for adoption by the installment 1 of 3 row (always adoption); confirm: L90 is re-keyed and takes the installment fields; ledger 3 rows (L90 + Alpha Market + Beta Fuel); reject: 4 rows. Installments 2 and 3 of later files are new rows.

## Round 4 (D-080, D-082 to D-085)

**TC-MIG-033** The legacy history is loaded through the in-app upload, and only there  
Pri: P0 | Level: I+E | Req: FR-MIG-01#7, NFR-PRIV-02#2, D-080 | Data: DS-LEGACY as a file, signed in as `owner`, and as an identity not on the allow-list  
Steps: open the migration upload screen and upload the DS-LEGACY sheet; read the import history; look for any other way to load rows (command line, seed script, API endpoint without sign-in); repeat the upload (TC-MIG-012); try to upload as the non-allow-listed identity.  
Expect: the upload runs the import pipeline in migration mode with the same parsing, ID functions and audit as a normal import; one batch per run appears in the import history (kind migration) with the owner as actor and can be undone as a whole with the explicit confirmation of TC-HIST-021; the details the migration specification defines hold (duplicate rule, re-run adds nothing, rows outside 2026 not imported: TC-MIG-020, TC-MIG-012); no endpoint or script loads legacy rows without a signed-in allow-listed user; the non-allow-listed identity gets no screen and no data (TC-AUTH-001).

**TC-MIG-034** Legacy rows of a provider that is no longer a provider are migrated as history  
Pri: P0 | Level: I | Req: FR-MIG-01#8, FR-MIG-01#2, FR-MIG-02#1, D-083, D-071 | Data: DS-LEGACY plus `legacy-sheet-dropped-provider.csv` (3 invented rows, provider label "Amex", account amex-1)  
Steps: migrate both files; list the rows with provider "Amex"; open the import screen and the template list; try to import an Amex-style provider file; read the reconciliation report.  
Expect: the 3 rows are stored like every other legacy row: provider label "Amex" kept and shown, the sheet's category and flag kept (Fuel 180.00 and Groceries 95.00 in February, a refund of Pharmacy 20.00 in March), approved, source "migrated", IDs from the same algorithm; the provider filter lists "Amex" as a value; there is no Amex template, the import screen offers no Amex provider and a file claiming to be Amex cannot be imported (no future import for it); the reconciliation includes the three rows (Fuel Feb 180.00; Groceries Feb 1,202.80; Pharmacy Mar 40.00) with zero differences; none of the 24 other rows changes.

**TC-MIG-035** The sheet's totals include unclassified and internal-transfer rows, and the report can be read without the transfers  
Pri: P0 | Level: I+E | Req: FR-MIG-02#6, FR-MIG-02#2, FR-MIG-02#4, D-084 | Data: DS-LEGACY; a copy whose source row L06 (internal transfer, 1,185.75) is changed to 1,185.76 in the source given to the reconciler  
Steps: run the reconciliation on the clean sheet and on the changed copy; read the main table and the separate lines.  
Expect: clean sheet: the main table compares the sheet's monthly category totals including the Unclassified rows (February 150.00, March 77.00) and the Internal transfer rows (January 1,185.75, March 1,000.00) with zero differences, and the separate internal-transfer line (count and total per month) is present; the report says the internal-transfer part is provisional (D-084). Changed copy: the main table shows one difference in Internal transfer January (0.01) and the separate internal-transfer line shows the same 0.01; recomputing the comparison without the internal-transfer line gives zero differences, so the owner can repeat the comparison without transfers without changing the report layout; every other cell reads 0.00.

**TC-MIG-036** The compatibility check needs no real data outside the application  
Pri: P0 | Level: M+I | Req: FR-MIG-07#1, FR-MIG-07#4, NFR-PRIV-02#1, NFR-PRIV-02#2, D-085, D-072 | Data: repository, documents, acceptance plan, check screen  
Expect: the check runs on the owner's upload inside the application (the dry run of TC-MIG-027); no document or acceptance step asks the owner to send, paste or commit real legacy or provider rows to any session or to the repository; the automated tests use only the synthetic stand-in `imp-legacy-overlap-cal`; the stored record holds pass/fail and counts only; the migration acceptance (TC-MIG-028) waits for the owner's recorded result, not for any session's access to rows.
