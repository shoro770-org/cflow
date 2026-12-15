# Test cases: import history and undo (TC-HIST)

Status: draft
Date: 2026-12-15
Owner: QA lead

Common scenario "U1": import `imp-cal-a.csv` as batch B1 (8 rows, file name `cal-march.csv`, Cal, 2026-03-05..2026-03-25). Then, as `owner`: classify "Mystery Kiosk Kappa" manually (Food/Groceries, with reason empty); write note "keep" on "Zeta Tools"; change the flag of "Gamma Pharmacy 85.00" to 1; approve "Alpha Market 420.50" and "Beta Fuel 250.00"; set effective date 2026-04-01 on "Eta Restaurant 180.00". Import `imp-ovl-1.csv` as batch B2 (10 rows).

**TC-HIST-001** History lists every committed import with its fields  
Pri: P1 | Level: E | Req: FR-IMP-10#1, FR-IMP-10#4 | Data: U1  
Expect: two entries, newest first: B2 (10 added, 0 duplicates, 0 unparseable, dates 2026-03-01..2026-03-10) and B1 (8 added, dates 2026-03-05..2026-03-25). Each shows batch reference, time, provider, file name, counts, earliest/latest transaction date, export date/time (empty when the file has none).

**TC-HIST-002** Selecting a batch lists its transactions  
Pri: P1 | Level: E | Req: FR-IMP-10#2 | Data: U1  
Expect: B1 lists exactly its 8 rows; B2 exactly its 10; a row skipped as duplicate by a later import is not listed under that later batch (it belongs to the batch that created it).

**TC-HIST-003** First and last transaction in full  
Pri: P1 | Level: E+I | Req: FR-IMP-10#5 | Data: U1, imp-discount-a  
Expect: B1: first = 2026-03-05, Alpha Market, 420.50, CARD-A (as parsed, before classification); last = 2026-03-25, Zeta Tools, 120.00, CARD-A. For the Discount file (descending dates are not guaranteed) first/last follow FILE ORDER: first = 2026-03-04 Employer Payroll Alpha 8,000.00 R1001; last = 2026-04-02 Rent received Flat B 3,000.00 R1008, including the reference. Snapshots do not change when the rows are later reclassified. [QR-25: "first/last" by file order assumed]

**TC-HIST-004** Export date and time shown only when present  
Pri: P2 | Level: E | Req: FR-IMP-10#4 | Data: a synthetic file with a preamble line carrying an export timestamp, and imp-cal-a (none)  
Expect: the first shows the timestamp as in the file (no time-zone invention); the second shows an empty field.

**TC-HIST-005** History filter and sort on every field  
Pri: P1 | Level: E | Req: FR-IMP-13#9, FR-XC-01#1 | Data: U1 plus one undone batch  
Expect: filter by status (committed/undone), by reason text contains, date ranges; sort by every column both ways; combined filters AND.

**TC-HIST-006** Undo warning lists affected rows individually  
Pri: P0 | Level: E | Req: FR-IMP-13#1, FR-IMP-13#6, FR-APR-08#2 | Data: U1  
Steps: open undo for B1.  
Expect: warning states 8 rows will be removed; lists individually the 3 manually modified rows (Mystery Kiosk Kappa 77.00, Zeta Tools 120.00 with a note, Gamma Pharmacy 85.00 with a changed flag) and the 2 approved rows (Alpha Market 420.50, Beta Fuel 250.00); a count alone is a failure. Each listed row shows date, description, amount. [rows with an effective date (Eta Restaurant): QR-18, proposed: listed too]

**TC-HIST-007** Nothing removed without explicit confirmation; cancel leaves the ledger  
Pri: P0 | Level: E+I | Req: FR-IMP-13#2 | Data: U1  
Steps: open undo and cancel/close; open undo and confirm with the confirm control not activated (direct request without the confirmation).  
Expect: after cancel B1 and its 8 rows are intact; a direct undo request without the explicit confirmation is refused by the server (not only by the UI).

**TC-HIST-008** Undo removes the whole batch and marks it undone  
Pri: P0 | Level: E+I | Req: FR-IMP-13#3, FR-APR-08#2 | Data: U1  
Steps: confirm the undo of B1 with reason "wrong file".  
Expect: none of B1's 8 rows remain (the manually modified and approved ones included); the ledger holds only B2's 10 rows (total 930.00); B1 remains in the history, status "undone".

**TC-HIST-009** Re-import after undo works normally  
Pri: P0 | Level: E+I | Req: FR-IMP-13#4, FR-IMP-12#4 | Data: U1 then undo B1, then import imp-cal-a again  
Expect: 8 added, 0 duplicates (nothing skipped because of the undone batch); the new rows are unapproved with no manual work (a fresh start); the history shows B1 undone and the new batch B3.

**TC-HIST-010** Undo affects only the chosen batch  
Pri: P0 | Level: I | Req: FR-IMP-13#5 | Data: U1 with rows of B2 modified (manual) before the undo of B1  
Expect: B2's rows, their classification, approvals, notes, effective dates and audit history unchanged; dashboards recompute with B2 only.

**TC-HIST-011** Reason is optional, stored with the batch, visible  
Pri: P1 | Level: E | Req: FR-IMP-13#7, FR-IMP-13#9, D-042 | Data: U1  
Steps: undo B1 once with a reason "wrong file", and undo another batch with the reason empty.  
Expect: both undos succeed; the first entry shows reason "wrong file", the second shows an empty reason; the reason is searchable in the history filter.

**TC-HIST-012** The undone entry keeps all metadata and records who and when  
Pri: P0 | Level: E+I | Req: FR-IMP-13#8, FR-IMP-10#3, NFR-AUD-01#2 | Data: U1, undo performed by `spouse`  
Expect: the undone entry keeps file name `cal-march.csv`, start/end dates, export time (if any), first and last transaction snapshot, the counts (8 added, 0 duplicates, 0 unparseable), the reason, the undo time and the user (spouse). An audit entry for the undo exists with the lists of removed modified and approved rows (ids and values only).

**TC-HIST-013** Dashboard and charity reflect the removal  
Pri: P0 | Level: E | Req: FR-IMP-13#3 | Data: U1 (extra 10)  
Expect: after the undo of B1 the March expense total drops by B1's net 1,247.50 and the flagged base changes by the flagged B1 rows (Zeta Tools 120.00 and the flagged Gamma Pharmacy 85.00: net flagged expenses -205.00 removed, base +205.00 in March); the unclassified count drops by B1's unclassified rows.

**TC-HIST-014** Undo twice is refused  
Pri: P1 | Level: E+I | Req: FR-IMP-13#3 | Data: U1  
Expect: the second undo attempt on B1 (stale tab, double click, direct request) is refused with a clear message and changes nothing; only one audit entry for the undo.

**TC-HIST-015** Undo of an earlier batch whose rows a later import skipped as duplicates  
Pri: P0 | Level: I | Req: FR-IMP-13#5 [QR-18] | Data: imp-ovl-1 as B-A, imp-ovl-2 as B-B  
Steps: undo B-A.  
Expect: B-A's 10 rows are removed, including the 5 rows (06..10 March) that B-B skipped as duplicates; B-B keeps only its 5 own rows. The warning must tell the user that 5 of the removed rows also appeared in a later file (B-B), so the user can re-import B-B if needed. Re-importing imp-ovl-2 afterwards adds the 5 missing rows. [PROPOSED: QR-18; without this warning data silently disappears]

**TC-HIST-016** Undo of a batch of only duplicates (0 rows added)  
Pri: P2 | Level: E | Req: FR-IMP-10#1, FR-IMP-13#3 | Data: imp-cal-a imported twice  
Expect: the second batch exists in history with 0 added, 8 duplicates (or is not created if the product defines that, documented); undoing it removes 0 rows, warns "0 rows will be removed", and does not touch the first batch's rows.

**TC-HIST-017** Warning rows match the actual modifications exactly  
Pri: P0 | Level: I | Req: FR-IMP-13#1 | Data: generated: batch of 200 rows, 17 random rows modified (category, flag or notes), 9 random rows approved, with overlaps  
Expect: the manually modified list equals the 17 rows; the approved list equals the 9 rows; total 200; a row in both lists is clearly shown in both or marked "modified and approved". Property: no modified row is omitted, no unmodified row is listed.

**TC-HIST-018** A row whose manual change was cleared is not listed as modified  
Pri: P2 | Level: I | Req: FR-IMP-13#1, FR-RUL-11#3 | Data: U1  
Steps: clear the manual mark of Mystery Kiosk Kappa (classification reverts to the rule result: unclassified), then open undo.  
Expect: that row is not in the manually modified list (current state is not modified); the history of the change remains in the audit trail.

**TC-HIST-019** Undo must not leak file name into logs or messages  
Pri: P0 | Level: I | Req: FR-IMP-10#7, FR-IMP-11#3 | Data: canary file name  
Expect: after import and undo, logs, error outputs and audit entries contain no file name; the name appears in the history record only (and in the history screen).

**TC-HIST-020** Concurrent undo and import  
Pri: P1 | Level: I | Req: FR-IMP-13#3 [QR-09] | Data: U1  
Steps: start undo of B1 and, at the same time, import a file overlapping B1's rows.  
Expect: serialized outcomes only: either undo first (then the import treats the rows as new) or import first (rows skipped, then removed by the undo); never rows both removed and counted as duplicates of removed rows and lost, never a half-removed batch. After both complete, the invariant holds: every stored row belongs to a committed batch.

**TC-HIST-021** Approved rows are removed only after the explicit confirmation  
Pri: P0 | Level: I | Req: FR-APR-08#2, FR-IMP-13#6 | Data: U1  
Steps: request undo with a confirmation that covers the modified rows but not the approved ones (if the UI has separate controls), and a request with the explicit confirmation.  
Expect: no removal unless the single explicit confirmation of the full warning is present; after confirmation the approved rows are gone.

**TC-HIST-022** History survives restore  
Pri: P2 | Level: I | Req: FR-IMP-10#3, NFR-BAK-01#1 | Data: U1 with B1 undone  
Expect: after a backup and restore into a clean store, the history still lists B1 as undone with its reason, and the rows of B1 are still absent.
