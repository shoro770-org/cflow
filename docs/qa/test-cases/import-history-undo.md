# Test cases: import history and undo (TC-HIST)

Status: draft
Date: 2026-12-17
Owner: QA lead

Common scenario "U1": import `imp-cal-a.csv` as batch B1 (8 rows, file name `cal-march.csv`, Cal, 2026-03-05..2026-03-25). Then, as `owner`: classify "Mystery Kiosk Kappa" manually (Food/Groceries, with reason empty); write note "keep" on "Zeta Tools"; change the flag of "Gamma Pharmacy 85.00" to 1; approve "Alpha Market 420.50" and "Beta Fuel 250.00"; set effective date 2026-04-01 on "Eta Restaurant 180.00". Import `imp-ovl-1.csv` as batch B2 (10 rows).

**Lean format (D-089 to D-091).** Consolidated from 23 to 8 case IDs, all at integration level (server plus real database): the undo rules are about persistence. The undo screen (warning, confirm, history list) is proven by the undo journey (D-092). Absorbed IDs are listed at the end and are never reused.

**TC-HIST-001** The history record: fields, snapshots, reason, who and when  
Pri: P1 | Level: I | Req: FR-IMP-10#1, FR-IMP-10#2, FR-IMP-10#3, FR-IMP-10#4, FR-IMP-10#5, FR-IMP-10#8, FR-IMP-10#9, FR-IMP-13#7, FR-IMP-13#8, FR-IMP-13#9, NFR-AUD-01#2, NFR-BAK-01#1, D-042, D-073 | Data: U1; imp-discount-a; a synthetic file with a preamble export timestamp written 2026-03-06 14:30 (invented)  
Anchor: FR-IMP-10, FR-IMP-13#8, D-073.  
New failure: a history field is missing, converted or changed later, or the undo loses the metadata.  
Expect:

| Row | Check | Expect | AC |
|---|---|---|---|
| a | list after U1 | two entries, newest first: B2 (10 added, 0 duplicates, 0 unparseable, 2026-03-01..2026-03-10) and B1 (8 added, 2026-03-05..2026-03-25); each has batch reference, time, provider, file name, counts, earliest/latest date, export date/time (empty when the file has none) | FR-IMP-10#1, FR-IMP-10#4 |
| b | rows of a batch | B1 lists exactly its 8 rows, B2 its 10; a row a later import skipped as duplicate stays under the batch that created it | FR-IMP-10#2 |
| c | first/last snapshot (file order, D-073) | B1 first 2026-03-05 Alpha Market 420.50 CARD-A, last 2026-03-25 Zeta Tools 120.00 CARD-A; Discount first 2026-03-04 Employer Payroll Alpha 8,000.00 R1001, last 2026-04-02 Rent received Flat B 3,000.00 R1008 (with reference); unchanged after reclassification | FR-IMP-10#5, FR-IMP-10#8 |
| d | export time | 2026-03-06 14:30 exactly as written with server and browser in UTC-8, UTC+3 and on a DST change day (no conversion); imp-cal-a empty | FR-IMP-10#9 |
| e | undo B1 by `spouse` with reason "wrong file"; undo another batch with an empty reason | both succeed; the undone entry keeps file name `cal-march.csv`, dates, export time, snapshots, counts (8, 0, 0), reason, undo time and user (spouse); the empty reason shows empty; the reason is searchable; status filter committed/undone works; an audit entry lists the removed modified and approved rows (ids and values only) | FR-IMP-13#7, FR-IMP-13#8, FR-IMP-13#9, FR-IMP-10#3 |
| f | backup and restore into a clean store | B1 still undone with its reason; its rows still absent | NFR-BAK-01#1 |

Sorting and filtering every history column is part of the column-registry test (TC-XC).

**TC-HIST-006** The undo warning lists every affected row  
Pri: P0 | Level: I | Req: FR-IMP-13#1, FR-IMP-13#6, FR-IMP-13#11, FR-APR-08#2, FR-RUL-11#3, D-075 | Data: U1; generated batch of 200 rows with 17 random rows modified (category, flag or notes) and 9 approved, with overlaps  
Anchor: FR-IMP-13#1, FR-IMP-13#6, D-075.  
New failure: the warning gives a count instead of the rows, omits a modified or approved row, or lists an unmodified one.  
Expect: the undo preview of B1 states 8 rows; lists the 3 manually modified rows (Mystery Kiosk Kappa 77.00, Zeta Tools 120.00 with a note, Gamma Pharmacy 85.00 with a changed flag) and the 2 approved rows (Alpha Market 420.50, Beta Fuel 250.00), each with date, description, amount; the effective-date row (Eta Restaurant 180.00, effective 2026-04-01) in its own group with both dates. Property on the generated batch: the modified list equals the 17 rows and the approved list the 9 rows; a row in both is in both or marked "modified and approved"; no unmodified row is listed. A row whose manual mark was cleared (Mystery Kiosk Kappa back to the rule result) is not listed as modified; its history stays in the audit trail.

**TC-HIST-007** No removal without the explicit confirmation, and never twice  
Pri: P0 | Level: I | Req: FR-IMP-13#2, FR-IMP-13#3, FR-IMP-13#6, FR-IMP-13#12, FR-APR-08#2 | Data: U1  
Anchor: FR-IMP-13#2, FR-IMP-13#12.  
New failure: a direct request removes rows without the confirmation, or an undone batch is undone again.  
Expect: cancel or close leaves B1 and its 8 rows intact; a direct undo request without the explicit confirmation of the full warning (including one that confirms only the modified rows, not the approved ones) is refused by the server; with the confirmation the approved rows are removed too; a second undo of B1 (stale tab, double click, direct request) is refused with a clear message, changes nothing and writes one audit entry only.

**TC-HIST-008** Undo removes exactly the chosen batch, at any time  
Pri: P0 | Level: I | Req: FR-IMP-13#3, FR-IMP-13#5, FR-IMP-13#10, FR-IMP-13#12, FR-IMP-10#1, FR-APR-08#2, D-075 | Data: U1 (extra 10); imp-cal-a imported twice; batches B-A (imp-ovl-1), B-B (imp-ovl-2), B-C (imp-cal-a) with a controllable clock  
Anchor: FR-IMP-13#3, FR-IMP-13#5, D-075.  
New failure: rows of another batch change, rows of the chosen batch remain, or a batch is blocked by age or later imports.  
Expect:

| Row | Action | Expect |
|---|---|---|
| a | undo B1 (confirmed) | none of B1's 8 rows remain (modified and approved included); the ledger holds B2's 10 rows (total 930.00); B1 stays in history as "undone" |
| b | same, with B2 rows modified before | B2 rows, classification, approvals, notes, effective dates and audit history unchanged |
| c | totals after row a | March expenses drop by B1's net 1,247.50; net flagged expenses -205.00 removed (Zeta Tools 120.00 + Gamma Pharmacy 85.00), base +205.00 in March; the unclassified count drops by B1's unclassified rows |
| d | undo the second imp-cal-a batch (0 added, 8 duplicates) | 0 rows removed, the preview says 0, the first batch untouched |
| e | clock +400 days; undo the oldest B-A, then B-C; re-import imp-ovl-1 and undo it | each allowed; no batch is blocked by its age, later imports or earlier undos; one undone entry per undo with who and when |

**TC-HIST-009** Re-import after undo starts fresh  
Pri: P0 | Level: I | Req: FR-IMP-13#4, FR-IMP-12#4 | Data: U1, undo B1, import imp-cal-a again  
Anchor: FR-IMP-13#4.  
New failure: undone rows still block their IDs as duplicates, or old manual work comes back.  
Expect: 8 added, 0 duplicates; the rows are unapproved with no manual work; history shows B1 undone and the new batch B3.

**TC-HIST-015** Undo of a batch whose rows a later import skipped  
Pri: P0 | Level: I | Req: FR-IMP-13#5, FR-IMP-13#10, D-075 | Data: imp-ovl-1 as B-A, imp-ovl-2 as B-B  
Anchor: FR-IMP-13#10, D-075.  
New failure: rows silently disappear because the later batch skipped them as duplicates.  
Expect: undoing B-A removes its 10 rows, including the 5 (06..10 March) B-B skipped; B-B keeps its 5 own rows; the warning states that 5 removed rows also appeared in the later file B-B; re-importing imp-ovl-2 adds the 5 missing rows.

**TC-HIST-019** File names never leak into logs or messages  
Pri: P0 | Level: I | Req: FR-IMP-10#7, FR-IMP-11#3 | Data: canary file name  
Anchor: FR-IMP-10#7, privacy boundary (log canary scan, TC-SEC-010).  
New failure: the file name, which can identify the household, appears in a log or an error.  
Expect: after import and undo, logs, error outputs and audit entries contain no file name; it appears only in the history record.

**TC-HIST-020** Concurrent undo and import serialize  
Pri: P1 | Level: I | Req: FR-IMP-13#3 [QR-09] | Data: U1  
Anchor: FR-IMP-13#3, QR-09.  
New failure: a race removes rows that the import counted as duplicates, or leaves a half-removed batch.  
Steps: start the undo of B1 and an import overlapping B1 at the same time.  
Expect: either undo first (the import adds the rows as new) or import first (rows skipped, then removed); never lost rows, never a half-removed batch; afterwards every stored row belongs to a committed batch.

## Absorbed IDs (D-091)

Retired IDs are never reused. A reference to an old ID means the row named here.

| Old | Absorbed into | Note |
|---|---|---|
| TC-HIST-002 | TC-HIST-001 | row b |
| TC-HIST-003 | TC-HIST-001 | row c |
| TC-HIST-004 | TC-HIST-001 | row d |
| TC-HIST-005 | TC-HIST-001 | status filter; columns in the registry test |
| TC-HIST-010 | TC-HIST-008 | row b |
| TC-HIST-011 | TC-HIST-001 | row e |
| TC-HIST-012 | TC-HIST-001 | row e |
| TC-HIST-013 | TC-HIST-008 | row c |
| TC-HIST-014 | TC-HIST-007 | undo twice |
| TC-HIST-016 | TC-HIST-008 | row d |
| TC-HIST-017 | TC-HIST-006 | property |
| TC-HIST-018 | TC-HIST-006 | cleared manual mark |
| TC-HIST-021 | TC-HIST-007 | partial confirmation |
| TC-HIST-022 | TC-HIST-001 | row f |
| TC-HIST-023 | TC-HIST-008, TC-HIST-007 | row e; refused again |

## Changelog

- 2026-12-15: Initial draft (QA lead).
- 2026-12-17: Round 4: TC-HIST-023 (D-075).
- 2026-12-17: Consolidation pass (D-089 to D-091): 23 case IDs to 8, all integration; absorbed IDs listed above.
