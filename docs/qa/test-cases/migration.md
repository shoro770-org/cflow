# Test cases: migration and reconciliation (TC-MIG)

Status: draft
Date: 2026-12-17
Owner: QA lead

Datasets: DS-LEGACY (`legacy-sheet-2026.csv`, `legacy-rules.csv`, `legacy-mapping.csv`; expected results in fixtures/README section 7) and `imp-legacy-overlap-cal.csv`. The real legacy sheet is never used in automated tests or by builder sessions: TC-MIG-017 is run by the owner in the private environment (test-data.md section 1 rule 4).

**Lean format (D-089 to D-091).** Consolidated from 36 to 12 case IDs: one oracle case per dataset for the migrated ledger and one for the reconciliation, plus the rules, overlap, re-run, adoption and upload cases. All automated cases run at integration level; the migration screens are proven by the migration journey (D-092). Absorbed IDs are listed at the end and are never reused.

**TC-MIG-001** The migrated ledger equals the sheet (DS-LEGACY oracle)  
Pri: P0 | Level: I | Req: FR-MIG-01#1, FR-MIG-01#2, FR-MIG-01#3, FR-MIG-01#4, FR-MIG-01#5, FR-MIG-03#2, FR-APR-07#1, FR-IMP-08#1, FR-IMP-08#3, FR-IMP-14, D-023, D-034, D-048 | Data: DS-LEGACY; plus a synthetic legacy row "זיכוי עמלה" 15.00 classified Income/Salary in the sheet  
Anchor: FR-MIG-01, D-034, D-048.  
New failure: a row is lost, merged, re-derived or re-typed, or a migrated classified row is left unprotected.  
Expect:

| Row | Check | Expect |
|---|---|---|
| a | count and range | 24 transactions; earliest 2026-01-05, latest 2026-03-31; per month 7 / 7 / 10 (L01-L07; L08-L14; L15-L24); identical L08 and L09 both present, not merged |
| b | classification | every row has its sheet category and flag (Salary 1, Courses 1, Tools 1, others 0); L14 "Mystery Kiosk Kappa" stays Groceries (hand-classified, rules would give Unclassified); source "migrated" on all 24 |
| c | unclassified | L12 ("bit transfer Lambda" 150.00, 2026-02-22) and L21 ("Mystery Kiosk Kappa" 77.00, 2026-03-18) Unclassified, no guess, both in the work queue |
| d | refunds and transfers | L10 (-35.00 Pharmacy) is a refund row (type expense, refund indicator, amount 35.00); L06 and L23 are Internal transfer rows (excluded from dashboard totals, visible in the ledger) |
| e | approval | 22 classified rows approved; L12 and L21 unapproved; a rule edit plus re-apply to all rows changes none of the 22; with "include approved" the preview lists exactly the approved rows that would change |
| f | mapping | 14 sub categories with the stated parents (Groceries -> Food, Tools -> Work costs, Salary -> Work, Rent income -> Rental ...); every row's sub exists; none extra or missing; all editable |
| g | batch | every row carries a migration batch reference; the history lists the batch with kind "migration", count 24, dates 2026-01-05..2026-03-31 [QR-26] |
| h | the credit "זיכוי עמלה" 15.00 | migrated as income exactly as the sheet says; no refund conversion; reconciliation zero difference; a later similar import follows FR-IMP-14 |

**TC-MIG-005** Reconciliation report: the oracle, planted differences, separate lines  
Pri: P0 | Level: I | Req: FR-MIG-02#1, FR-MIG-02#2, FR-MIG-02#3, FR-MIG-02#4, FR-MIG-02#5, FR-MIG-02#6, FR-MIG-06#1, FR-DASH-05#1, FR-DATE-05#2, D-084 | Data: DS-LEGACY; a source copy with L08 changed to 515.41; a copy with one source row missing; a copy with L06 changed to 1,185.76  
Anchor: FR-MIG-02, D-084.  
New failure: a difference is hidden, a false one is reported, or the date basis changes the comparison.  
Expect:

| Row | Input | Expect |
|---|---|---|
| a | clean sheet | every (category, month) with source, migrated and difference 0.00: Groceries 420.50 / 1,107.80 / 500.00; Fuel 250.00 (Jan); Pharmacy 85.00 / -35.00 / 60.00; Donations 300.00 (Jan), 500.00 (Mar); Courses 400.00 (Feb); Parking 40.00 (Mar); Tools 120.00 (Mar); Unclassified 150.00 (Feb), 77.00 (Mar); Internal transfer 1,185.75 (Jan), 1,000.00 (Mar); Salary 8,000.00 / 8,000.00 / 10,000.00; Rent income 3,000.00 (Jan), 3,000.00 (Mar); verdict "no differences"; Internal transfer and Unclassified are in the comparison because the sheet's totals include them (D-084) |
| b | separate lines | internal transfers per month (Jan count 1, 1,185.75; Mar count 1, 1,000.00); refunds per month (Feb count 1, 35.00, besides their net effect on Pharmacy); unclassified (Feb 150.00, Mar 77.00); the internal-transfer part is marked provisional (D-084) |
| c | L08 = 515.41 | exactly one difference: Groceries 2026-02 source 1,107.81, migrated 1,107.80, difference 0.01; verdict "differences found" with the count |
| d | one source row missing | that category-month differs by the row's amount; every other cell 0.00 |
| e | L06 = 1,185.76 | one difference in Internal transfer January (0.01), the same 0.01 on the separate line; the comparison without the internal-transfer line gives zero differences |
| f | effective date 2026-04-01 on L18 (bonus 2026-03-31), dashboard on the effective basis | the report is byte-identical to row a (Salary March 10,000.00, no April column) and says "original date basis" |
| g | dashboard matrix (original basis) | each category-month equals fixtures/README 7, internal transfers excluded from the matrix; income 11,000.00 / 8,000.00 / 13,000.00; net expenses 1,055.50 / 1,622.80 / 1,297.00 [QR-08] |
| h | report contents | the clean-up report (TC-MIG-008) and the reconciliation only; no refund-versus-income verdict list, no adjustment line |

**TC-MIG-008** Rules migrate in order, with a clean-up report and classification parity  
Pri: P0 | Level: I | Req: FR-MIG-03#1, FR-MIG-03#2, D-082 | Data: legacy-rules.csv; DS-LEGACY descriptions  
Anchor: FR-MIG-03.  
New failure: a rule is lost, reordered or silently dropped, or the migrated rules classify history differently from the sheet.  
Expect: 17 source rules -> 13 stored (11 expense, 2 income) in the original relative order, behind the 2 seeded whole-word payment-app rules (positions 1 and 2, TC-RUL-038); the clean-up report has exactly four lines: removals of expense position 10 (empty keyword) and 11 (exact duplicate of "course" at 5), and replacements of positions 1 ("bit") and 2 ("paybox") by the seeded rules; the second "shop" rule (position 13, Groceries) is kept; rules are editable afterwards. Classifying the 24 legacy descriptions (by direction) with the stored rules equals the sheet's category for 23 rows; L14 (hand-classified, no rule matches) is listed as "manual in source" and excluded; L12 is Unclassified by the seeded "bit" rule, as in the sheet. The screen words it for the person: each rule of the report by its keyword and its row in the file (a duplicate with the rule it repeats), the number of rules per reason; a sub category that both lists use blocks once, with the rules that name it, and those rules are not also reported as of an unknown category; rows that cannot be read share one line per problem with the file, the column, the row ranges and the fix; no reason code reaches the screen, and no keyword the audit entry; a file with a header row only is named as such, and nothing can be migrated from it.

**TC-MIG-011** Later provider exports recognize migrated rows by ID  
Pri: P0 | Level: I | Req: FR-MIG-04#1, FR-MIG-04#2, FR-MIG-04#3, FR-IMP-12#1, FR-IMP-12#3, FR-IMP-12#8, FR-IMP-12#9 | Data: DS-LEGACY migrated; imp-legacy-overlap-cal (CARD-A -> cal-1), imp-legacy-overlap-cal-refund, imp-legacy-overlap-discount (disc-main)  
Anchor: FR-MIG-04#1 (owner decisions 2026-12-16 f and g).  
New failure: history is counted twice when the first real export overlaps it.  
Expect: ID(L01) = ID(file row 05/01/2026 Alpha Market 420.50) exactly; the legacy row has no reference and adding one to the file row does not change its ID. imp-legacy-overlap-cal: 5 duplicates (L01, L02, L03, L08, L09, both identical 515.40 rows, occurrences 1 and 2) and 1 added (Alpha Market 99.00 on 2026-01-12); ledger 25 rows. The Cal refund L10 (-35.00, 14/02/2026) and the Discount rows L06 (1,185.75) and L23 (1,000.00) are duplicates. No migrated row changes (category, approval, notes). Failure signature: 6 added. [QR-05: legacy descriptions must equal export descriptions after normalization; verified on the real sheet in M8, ADR 0013 R-013]

**TC-MIG-012** Migration is re-runnable without overwriting later edits  
Pri: P0 | Level: I | Req: FR-MIG-05#1, FR-APR-07#1 | Data: DS-LEGACY  
Anchor: FR-MIG-05#1.  
New failure: a re-run duplicates rows, rules or mapping, or reverts the user's later work.  
Expect: a second run reports 0 added and 24 duplicates; 24 transactions, 15 rules, mapping not doubled. After changing L12 to Food/Groceries (manual), editing a rule, adding notes on L01 and an effective date on L18, a re-run keeps all of them; the reconciliation (original basis) shows zero differences except the planned change of L12 (Unclassified 2026-02 150.00 -> Groceries 2026-02 +150.00), reported with its explanation. [QR-26]

**TC-MIG-019** Source variants: sheet quirks and rows outside 2026  
Pri: P1 | Level: I | Req: FR-MIG-01#1, FR-MIG-01#7, BR-12, R-004, D-011 | Data: a quirky DS-LEGACY variant (amounts as text with thousands separators "1,185.75", trailing spaces, dates as text in one half and true dates in the other, blank rows between months, a header repeated mid-sheet); DS-LEGACY plus rows dated 2025-12-30 and 2027-01-02; the four templates that the wizard offers for download, empty and filled with the example rows it shows  
Anchor: R-004, D-011.  
New failure: a quirk changes the migrated data, or rows outside 2026 are imported or vanish unreported, or the wizard refuses a file laid out as it tells people to.  
Expect: the quirky variant gives the same 24 rows and the same reconciliation as TC-MIG-005 row a; blank and repeated-header lines are reported as skipped lines; an unreadable row is listed with line number and reason. The two out-of-year rows are not imported, are counted and listed by month in the report, and the count check states the 2 skipped rows. The templates, in Hebrew and in English: empty, 0 rules and 0 transactions are read with no error; filled with the example rows, 4 rules, 2 parent and 4 sub categories are to be added with no issue and nothing to clean up, and the 3 transactions are read, 1 of them unclassified.

**TC-MIG-029** Adoption of legacy rows by differently-worded export rows  
Pri: P0 | Level: I | Req: FR-MIG-07#5, FR-MIG-07#6, FR-MIG-07#7, FR-MIG-07#8, FR-IMP-05#2, FR-IMP-12#10, FR-APR-07#1 | Data: DS-LEGACY migrated, imp-adoption-cal; legacy-sheet-install.csv migrated, imp-install2-m1  
Anchor: FR-MIG-07.  
New failure: a proposed pair is merged without the user's confirmation, or a confirmed adoption loses the legacy row's classification.  
Expect:

| Row | Action | Expect |
|---|---|---|
| a | preview imp-adoption-cal | confirmed duplicates by ID 0, proposed adoptions 2, new 1: "Alpha Market Branch 3" vs L16 "Alpha Market" (500.00, 2026-03-05); "GAMMA PHARMACY LTD" vs L24 "Gamma Pharmacy" (60.00, 2026-03-29), differing fields shown; "Parking Iota" 41.00 has no candidate (L20 is 40.00) |
| b | confirm all | the two incoming rows are not inserted; L16 and L24 take the incoming IDs (audited re-key: old ID, new ID, batch, user), keep category, approval and notes, and are no longer marked legacy; 1 new row; ledger 25; re-import adds 0 (3 duplicates by ID) |
| c | reject all | all 3 inserted as new (ledger 27); L16 and L24 unchanged and still legacy |
| d | confirm one, reject one | applied per group |
| e | legacy L90 (Gamma Appliances 100.00, 2026-01-10, no installment number), then m1 | proposed for adoption by installment 1 of 3 (installments always go through adoption); confirm: L90 re-keyed with the installment fields, ledger 3 rows; reject: 4 rows; installments 2 and 3 of later files are new rows |

**TC-MIG-027** Compatibility check: a dry run that gates acceptance  
Pri: P1 | Level: I | Req: FR-MIG-07#1, FR-MIG-07#2, FR-MIG-07#3, FR-MIG-07#4, D-085 | Data: imp-legacy-overlap-cal after migration (synthetic stand-in for the owner's real export); a variant with changed descriptions; two providers, one failing  
Anchor: FR-MIG-07#1, D-085.  
New failure: the check writes data, hides unmatched history, or acceptance passes while a provider fails.  
Expect: the dry run writes nothing; it reports rows matched by ID (5), matched only by a looser comparison (0) with the differing fields, and unmatched (1: Alpha Market 99.00); the changed-descriptions variant reports the count of migrated rows that match no export row and creates no duplicates; the stored record holds pass/fail and counts only. Acceptance is refused while any provider with an available sample fails; providers without a sample (Q-007) do not block and are named in the acceptance record.

**TC-MIG-033** The legacy history is loaded through the in-app upload, and only there  
Pri: P1 | Level: I | Req: FR-MIG-01#7, FR-MGT-07#3, NFR-PRIV-02#2, D-080 | Data: DS-LEGACY as a file; signed in as `owner`, and as an identity not on the allow-list  
Anchor: D-080, privacy boundary.  
New failure: legacy rows can be loaded outside the signed-in application, bypassing the pipeline or the allow-list; the digits of the source label end up in an account key or nickname; or one label goes under two accounts and its rows count twice.  
Expect: the upload runs the import pipeline in migration mode (same parsing, ID functions and audit); one batch per run in the import history (kind migration, actor owner), undoable as a whole with the explicit confirmation (TC-HIST-007); re-running adds nothing (TC-MIG-012) and rows outside 2026 are not imported (TC-MIG-019); no endpoint or script loads legacy rows without a signed-in allow-listed user; the non-allow-listed identity gets no screen and no data (TC-AUTH-001). Accounts: the server makes the key of a new account, a body that sends one is refused, and the nickname follows the rules of TC-MGT-012; the wizard proposes no nickname; an account that the user added before with the form gets no row; a later preview names the account of each label, and a load that says "new" for such a label uses it; a label whose rows are in one account is refused for another, or for another company, with its own code and nothing saved.

**TC-MIG-034** Legacy rows of a provider that no longer exists are migrated as history  
Pri: P1 | Level: I | Req: FR-MIG-01#8, FR-MIG-01#2, FR-MIG-02#1, D-071, D-083 | Data: DS-LEGACY plus `legacy-sheet-dropped-provider.csv` (3 invented rows, provider label "Amex", account amex-1)  
Anchor: FR-MIG-01#8, D-083.  
New failure: history of a dropped provider is lost, or the provider can still be imported.  
Expect: the 3 rows are stored like other legacy rows: label "Amex" kept and shown, category and flag kept (Fuel 180.00 and Groceries 95.00 in February, a Pharmacy refund 20.00 in March), approved, source "migrated", IDs from the same algorithm; the provider filter lists "Amex"; no Amex template exists, the import offers no Amex provider and an Amex-style file cannot be imported; the reconciliation includes them (Fuel Feb 180.00; Groceries Feb 1,202.80; Pharmacy Mar 40.00) with zero differences; none of the 24 other rows changes.

**TC-MIG-017** Real-data reconciliation (owner, private environment)  
Pri: P1 | Level: M | Req: FR-MIG-02#1, FR-MIG-01#1, FR-MIG-01#7, NFR-PRIV-02#2, BR-12, D-011 | Data: the owner's real sheet  
Anchor: FR-MIG-02#1, acceptance-plan.md section 5.  
New failure: a difference that only the real sheet shows.  
Steps: follow acceptance-plan.md section "M8 and final acceptance: real migration run".  
Expect: transaction count and date range equal the sheet's; zero differences, or each listed, explained by a documented legacy quirk and accepted by the owner. Recorded as pass/fail and number of differences only; no amounts leave the private environment.

**TC-MIG-025** The migration specification exists, and no step asks for real data  
Pri: P1 | Level: M | Req: FR-MIG-01#6, FR-MIG-07#1, FR-MIG-07#4, NFR-PRIV-02#1, NFR-PRIV-02#2, D-072, D-085 | Data: migration specification, repository, documents, acceptance plan, check screen  
Anchor: FR-MIG-01#6, D-085.  
New failure: the sign mapping is undocumented, or a step leads someone to send real rows to a session or the repository.  
Expect: before the run, the specification states how the sheet's signs and columns map to type and refund indicator, and each DS-LEGACY row type agrees with it (L10 negative expense -> refund). The check runs on the owner's upload inside the application (TC-MIG-027); no document or acceptance step asks the owner to send, paste or commit real legacy or provider rows; automated tests use only the synthetic stand-in; the acceptance waits for the owner's recorded result.

## Absorbed IDs (D-091)

Retired IDs are never reused. A reference to an old ID means the row named here.

| Old | Absorbed into | Note |
|---|---|---|
| TC-MIG-002 | TC-MIG-001 | row b |
| TC-MIG-003 | TC-MIG-001 | row c |
| TC-MIG-004 | TC-MIG-001 | row e |
| TC-MIG-006 | TC-MIG-005 | rows c, d |
| TC-MIG-007 | TC-MIG-005 | row f |
| TC-MIG-009 | TC-MIG-008 | parity |
| TC-MIG-010 | TC-MIG-001 | row f |
| TC-MIG-013 | TC-MIG-012 | later edits |
| TC-MIG-014 | TC-MIG-005 | row g |
| TC-MIG-015 | TC-MIG-001 | row h |
| TC-MIG-016 | TC-MIG-005 | row h |
| TC-MIG-018 | TC-MIG-001 | row g |
| TC-MIG-020 | TC-MIG-019 | rows outside 2026 |
| TC-MIG-021 | TC-MIG-011 | |
| TC-MIG-022 | TC-MIG-011 | |
| TC-MIG-023 | TC-MIG-005 | row b |
| TC-MIG-024 | TC-MIG-001 | row d |
| TC-MIG-026 | TC-MIG-011 | |
| TC-MIG-028 | TC-MIG-027 | acceptance gate |
| TC-MIG-030 | TC-MIG-029 | row b |
| TC-MIG-031 | TC-MIG-029 | rows c, d |
| TC-MIG-032 | TC-MIG-029 | row e |
| TC-MIG-035 | TC-MIG-005 | rows a, b, e |
| TC-MIG-036 | TC-MIG-025 | no real data |

Also absorbed from other areas: TC-ID-011 into TC-MIG-011; TC-DATE-016 into TC-MIG-005 (row f); TC-APR-017 into TC-MIG-001 (row e).

## Changelog

- 2026-12-15: Initial draft (QA lead).
- 2026-12-16: Round 2 (D-048, D-049, D-057, FR-MIG-07).
- 2026-12-17: Round 4: TC-MIG-033 to TC-MIG-036 (D-080, D-082 to D-085).
- 2026-12-23: TC-MIG-033 the account of a label: key, nickname and second run (review of M10-08).
- 2026-12-24: TC-MIG-008: what the screen says about rules that are not migrated and about problems (fixed defect: raw reason codes and bare rule numbers).
- 2026-12-17: Consolidation pass (D-089 to D-091): 36 case IDs to 12; absorbed IDs listed above.
- 2026-12-24: TC-MIG-019 also uploads the templates of the wizard.
