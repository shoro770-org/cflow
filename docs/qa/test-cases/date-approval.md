# Test cases: effective date, date basis, approval (TC-DATE, TC-APR)

Status: draft
Date: 2026-12-17
Owner: QA lead

**Lean format (D-089 to D-091).** Consolidated from 30 DATE and 26 APR case IDs to 6 and 7. Protection and date rules are proven at integration level with a real database; the date and approval screens by the journeys (D-092). Until those journeys exist, the screen-only behaviors keep their end-to-end cases here (TC-DATE-006, TC-APR-002). Cases that only pointed to another case were absorbed by it. Absorbed IDs are listed at the end and are never reused.

## Effective date and date basis

**TC-DATE-001** Setting, changing and clearing an effective date changes nothing else  
Pri: P0 | Level: I | Req: FR-DATE-01, FR-DATE-01#1, FR-DATE-01#2, FR-DATE-01#3, FR-DATE-01#4, FR-DATE-01#5, FR-DATE-03#1, FR-DATE-03#2, FR-DATE-07#1, FR-DATE-07#2, FR-IMP-06#6, FR-IMP-08#6, FR-IMP-12#3, NFR-AUD-01#2, D-042 | Data: DS-CORE (C27, original 2026-03-31, Work/Salary 2,000.00, flag 1); imp-cal-a  
Anchor: FR-DATE-01, FR-DATE-03.  
New failure: an override changes the original date, the amount, the ID or the category, or a re-import removes it.  
Expect:

| Row | Action | Expect |
|---|---|---|
| a | set C27 effective 2026-04-01 with reason "paid at month end" | original 2026-03-31 kept; amount 2,000.00, category Work/Salary, flag 1, source, approval and ID byte-identical |
| b | change to 2026-04-02 with no reason; clear | the same fields unchanged after each; after clear the effective basis uses 2026-03-31 again (March income 13,000.00, April 8,000.00 under both bases) |
| c | history after rows a and b | (empty -> 2026-04-01, reason "paid at month end"), (2026-04-01 -> 2026-04-02, reason empty), (2026-04-02 -> empty), each with user and time |
| d | a direct request to change the original date, amount, description, direction or ID | refused; nothing changes |
| e | imp-cal-a: set effective dates on two rows; read the IDs; re-import | IDs identical before, after set, change and clear; re-import 0 added, 8 duplicates, both overrides and original dates unchanged |
| f | set one date each on C01, C11, C22 (1st of the next month, one reason) in a bulk action | each row its own override and audit entry (same reason) plus one summary entry; nothing else changes; an empty selection is refused |

**TC-DATE-014** The date basis drives periods, sorting and grouping; totals agree when both dates are inside  
Pri: P0 | Level: I | Req: FR-DATE-04#1, FR-DATE-04#3, FR-DATE-05#1 | Data: DS-CORE; DS-LV1 with random overrides (property, recorded seed)  
Anchor: FR-DATE-04#3.  
New failure: a row moves between periods under the wrong basis, or totals differ for a period that contains both of its dates.  
Expect: March / April income 13,000.00 / 8,000.00 (original) vs 11,000.00 / 10,000.00 (effective); sorting places C27 at 2026-03-31 or 2026-04-01; grouping puts it in March or April; matrix Salary 2026-03 / 2026-04 = 10,000.00 / 8,000.00 (original) and 8,000.00 / 10,000.00 (effective), all other cells equal; rows without an override have the same date under both bases. 2026-03-01..2026-04-30: 21,000.00 income and 1,977.00 expenses under both bases. Property: for any period containing both dates of every overridden row, totals are equal under both bases.

**TC-DATE-030** Effective date validity: format and the 12-month range  
Pri: P1 | Level: I | Req: FR-DATE-01, FR-DATE-01#7, FR-DATE-01#8, FR-DATE-01#9, D-078 | Data: DS-CORE (C02); a row with original 2026-03-05 and one with original 2026-01-31  
Anchor: FR-DATE-01#8, D-078.  
New failure: an invalid or out-of-range date is stored, or a valid one is refused.  
Expect (each input through the screen's request and as a direct request; a refused value leaves the stored value unchanged and writes no audit entry):

| Input | Expect |
|---|---|
| C02: the original date itself | stored as an override with its marker, or treated as clear, as the design documents; the case asserts that choice |
| C02: "2026-02-01 10:30"; 2026-02-31; malformed text | refused with a message |
| C02: empty | clears the override |
| 2026-03-05 row: 2025-03-05 and 2027-03-05 | accepted (exactly 12 months) |
| 2026-03-05 row: 2025-03-04 and 2027-03-06 | refused, the message names the 12-month limit |
| 2026-01-31 row: 2027-01-31 / 2027-02-01 | accepted / refused |
| both rows, bulk 2027-02-15 | before confirming, the dialog states 1 row will change (the 2026-03-05 row) and lists the 2026-01-31 row as refused (more than 12 months); after confirming the in-range row changes, the refused row is unchanged and does not block it, and the summary repeats both counts |

**TC-DATE-029** Transaction dates are calendar dates without a time or a time zone  
Pri: P1 | Level: I | Req: FR-DATE-01#7, FR-CHR-08, FR-DASH-02, D-078 | Data: DS-CORE; controllable clock and time zone (UTC-8, UTC+3, UTC+14)  
Anchor: D-078.  
New failure: a time zone moves a transaction to another day or month.  
Expect: C27's original and effective dates read through the API and a full-copy download are "2026-03-31" and "2026-04-01" (date only, no time or offset) in every time zone; a file dated "31/03/2026" imported at server clock 2026-03-31 23:59 UTC and 2026-04-01 00:01 UTC stores 2026-03-31; March totals and period filters do not move; the schema column is a date, not a timestamp; with the clock at 2026-12-31 23:59 and 2027-01-01 00:01 in several time zones the "current year" default switches by the documented time zone and audit timestamps are in one unambiguous zone. The screen showing the same day everywhere is part of the date journey (D-092). The export date and time of FR-IMP-10 is not a transaction date (TC-HIST-001).

**TC-DATE-022** Installments: the automatic effective date  
Pri: P1 | Level: I | Req: FR-DATE-08#1, FR-DATE-08#2, FR-DATE-08#3, FR-DATE-08#4, FR-DATE-08#6, FR-DATE-01#6, FR-DATE-07#2, FR-DATE-07#3, FR-IMP-08#4, FR-DASH-10, NFR-AUD-01#2, D-055, D-059 | Data: imp-install2-m1, imp-install2-m2, imp-install2-m3  
Anchor: FR-DATE-08, D-059.  
New failure: a non-installment row gets a date, a user's edit is undone by a re-import, or an installment lands in the wrong cash-flow month.  
Expect:

| Row | Action | Expect |
|---|---|---|
| a | import m1, m2 | installment 1 of 3: original 2026-01-10, effective 2026-02-02, source "import", reason "installment"; installment 2 of 3: effective 2026-03-02; an audit entry for each automatic date (actor the importing user, import commit, previous empty, source import) |
| b | "Alpha Market" and "Beta Fuel" (card rows with billing dates, not installments) | effective date empty; no setting to date every card row exists in V1 (D-055) |
| c | change installment 1 to 2026-02-10; clear installment 2; re-import both files | source "user" for both; 0 added; nothing restored; history shows each change with the previous value |
| d | import m3 | installment 3 of 3 added with an empty effective date; the report lists "installment without billing date" with its line |
| e | cash-flow data, effective / original basis | installment 1 in February, 2 in March (100.00 each), 3 in January (no billing date) / all three in January |

## Approval

**TC-APR-026** No row is ever both approved and unclassified  
Pri: P0 | Level: I | Req: FR-APR-01, FR-APR-01#3, FR-APR-01#4, FR-APR-02, FR-APR-06#3, D-074 | Data: DS-APR (P5); DS-CORE (C28, C27 with an effective date, C33 manual) with 10 approved rows  
Anchor: FR-APR-01#4, D-074.  
New failure: some route approves an unclassified row or unclassifies an approved one.  
Steps: after each operation check the invariant query over the whole ledger: approve C28 and P5 directly; approve a selection that includes unclassified rows; re-apply with "include approved" after a rule change that would give Unclassified; cancel a category with "unclassified" as replacement; re-parent; bulk category change; undo and re-import; migration (DS-LEGACY); direct requests that set Unclassified on approved rows; restore of a previous value (TC-AUD-011).  
Expect: every operation leaves approved rows out, or refuses with the message to unapprove first, or (preview) lists them as skipped; the invariant returns 0 rows after each step. Approving C33 (manual) and C27 (effective date) keeps the manual mark and the effective date.

**TC-APR-004** Approve and unapprove by scope: counts, skipped rows, confirmation, audit  
Pri: P1 | Level: I | Req: FR-APR-02, FR-APR-02#1, FR-APR-02#2, FR-APR-02#3, FR-APR-05#1, FR-APR-05#2, NFR-AUD-01#2 | Data: DS-CORE (imported as two batches, or seeded); DS-APR  
Anchor: FR-APR-02, FR-APR-05.  
New failure: a scope approves rows outside it, an unclassified row blocks the rest, or the period scope uses the effective date.  
Expect:

| Row | Action | Expect |
|---|---|---|
| a | approve C02 alone; a selection of C03, C04; a whole batch | exactly those rows |
| b | period 2026-03 (original date): request without confirmation, then confirmed | refused without confirmation; the summary says 7 approved, 2 skipped as unclassified (C28, C29); the 7 classified rows approved, C28 and C29 unapproved, no error |
| c | period 2026-04 with the dashboard on the effective basis | C31, C32, C33 only; not C27 (original 2026-03-31) |
| d | unapprove P1 (single), then by selection, period and batch; re-apply with "market" retargeted to Home/Maintenance | P1 becomes Maintenance on the re-apply; each scope works |
| e | every approve and unapprove above | an audit entry per row with user, time, previous state, plus one summary entry per bulk action |

**TC-APR-007** No automatic process changes an approved row  
Pri: P0 | Level: I | Req: FR-APR-03#1, FR-APR-03#3, FR-APR-03#4, FR-APR-04#1, FR-CAT-05#3, BR-26 | Data: DS-APR with rule "market" retargeted to Home/Maintenance; DS-CORE with C03 (Fuel 250.00) approved; DS-LV1 N=5,000 with 30% approved  
Anchor: FR-APR-03#3, BR-26.  
New failure: a bulk or automatic path changes the category, parent, flag or any field of an approved row.  
Expect: re-apply without "include approved" on DS-APR changes only P3; the summary reports approved rows skipped (P2 counted once, as manual); P1 keeps Food/Groceries. Cancelling Fuel with replacement Parking leaves C03 approved with stored category Fuel and no per-row audit entry. On DS-LV1, a before/after comparison of all approved rows after every automatic or bulk process without the explicit option (overlapping imports, re-apply to all, rule add/edit/reorder/delete, category rename/re-parent/cancel, template edits, settings changes, migration re-run, undo of an unrelated batch) finds zero differences in category, parent, flag, amount, dates, ID, notes and effective date (re-parenting moves the parent of approved rows by design, TC-CAT-003, and changes no stored field). A change attempted through a data path that skips the guard is refused by the data layer too.

**TC-APR-010** Explicit application to approved history, with preview  
Pri: P0 | Level: I | Req: FR-APR-04, FR-APR-04#1, FR-APR-04#2, FR-APR-04#3 | Data: DS-APR, rule "market" -> Home/Maintenance, option "include approved"  
Anchor: FR-APR-04.  
New failure: the explicit option changes more or fewer rows than its preview, or a cancel changes something.  
Expect: the preview lists 2 rows with before and after (P3 and P1, Groceries -> Maintenance; P2 and P4 manual not changed; P5 and P6 unchanged); confirm changes exactly those 2, P1 stays approved, the audit holds before and after for both; cancelling at the preview leaves all six rows as seeded.

**TC-APR-015** Explicit edit of a single approved transaction  
Pri: P1 | Level: I | Req: FR-APR-06, FR-APR-06#1, FR-APR-06#2, FR-APR-06#3, FR-APR-01#3, FR-RUL-11#4, FR-DATE-01, D-035, D-074 | Data: DS-APR (P1); DS-CORE with C27 approved  
Anchor: FR-APR-06, D-035.  
New failure: an explicit edit is blocked, unapproves the row, loses the previous values, or makes it unclassified.  
Expect: changing P1's category to Eating out, its flag and notes is accepted without "include approved"; P1 stays approved and becomes manual; the previous values (Groceries, flag 0, empty notes) are recorded. Changing P1 to Unclassified is refused with a message to unapprove first, no audit entry written; after unapproving the same edit succeeds and is audited. Editing the effective date of the approved C27 is allowed, keeps it approved and records the previous value. The edit screen showing "approved" is part of the approval journey (D-092).

**TC-APR-022** Concurrent approval and re-apply [NON-V1: D-066, exploratory only]  
Pri: P2 | Level: I | Req: FR-APR-03#3, FR-RUL-11, NFR-AUD-01 [QR-09] | Data: DS-LV1 N=5,000; DS-CORE  
Anchor: QR-09.  
New failure: a re-apply changes a row approved during the run.  
Steps: run re-apply on all rows while approving a period at the same time.  
Expect: no approved row is changed by the re-apply; each row is changed-then-approved or approved-and-skipped; the summary and the final data agree. Two users saving the same transaction at once: the second save is rejected ("changed by someone else, reload") or last write wins with both changes audited in order; never a lost audit entry or a mixed state.

## Screens (end to end until the journeys of D-092 replace them)

**TC-DATE-006** Both dates and the reason are visible and labelled  
Pri: P1 | Level: E | Req: FR-DATE-02#1, FR-DATE-02#2, FR-DATE-02#3, FR-DATE-02#4 | Data: DS-CORE (C27 effective 2026-04-01, reason "paid at month end; belongs to April cash flow")  
Anchor: FR-DATE-02.  
New failure: the override is shown by color only, without the original date, or a row without override looks overridden.  
Expect: wherever C27 appears (ledger, drill-down, chart text equivalents, cash-flow view, charity drill-down, history, undo warning) the effective date carries the text "effective date" (readable in grayscale and by a screen reader) next to its original date and the reason; a row with an override but no reason shows an empty reason area, not "undefined"; the 32 other rows show one date and no marker.

**TC-APR-002** The approval state is shown as text in every transaction list  
Pri: P1 | Level: E | Req: FR-APR-01#2, FR-XC-01#1 | Data: DS-APR  
Anchor: FR-APR-01#2.  
New failure: a list hides whether a row is approved.  
Expect: every transaction list (ledger, queue, drill-downs, batch list, charity drill-downs) shows the state as text; filter approved / unapproved returns P1, P2 / P3 to P6; sorting groups the approved rows (the column itself is in the column-registry test, TC-XC).

## Absorbed IDs (D-091)

Retired IDs are never reused. A reference to an old ID means the row named here.

| Old | Absorbed into | Note |
|---|---|---|
| TC-DATE-002 | TC-DATE-001 | row b |
| TC-DATE-003 | TC-DATE-001 | row d |
| TC-DATE-004 | TC-DATE-001 | rows a, b |
| TC-DATE-005 | TC-DATE-001 | rows a, c |
| TC-DATE-007 | TC-DATE-006 | rows without override |
| TC-DATE-008 | TC-DATE-006 | reason shown |
| TC-DATE-009 | TC-DATE-001 | row e |
| TC-DATE-010 | TC-DATE-001 | row e |
| TC-DATE-011 | TC-DASH-021 | selector in every dated view |
| TC-DATE-012 | TC-DATE-014 | |
| TC-DATE-013 | TC-DASH-029 | defaults per view |
| TC-DATE-015 | TC-DATE-014 | matrix |
| TC-DATE-016 | TC-MIG-005 | row f |
| TC-DATE-017 | TC-CHR-015 | row b |
| TC-DATE-018 | TC-DATE-001 | row c |
| TC-DATE-019 | TC-DATE-001 | row f |
| TC-DATE-020 | TC-DATE-030 | format rows |
| TC-DATE-021 | TC-APR-015 | approved C27 |
| TC-DATE-023 | TC-DATE-022 | row b |
| TC-DATE-024 | TC-DATE-022 | row c |
| TC-DATE-025 | TC-DATE-022 | row d |
| TC-DATE-026 | TC-CHR-015 | row c |
| TC-DATE-027 | TC-DATE-022 | row e |
| TC-DATE-028 | TC-DATE-022 | row a |
| TC-APR-001 | TC-IMP-007 | new rows unapproved |
| TC-APR-003 | TC-APR-026 | |
| TC-APR-005 | TC-APR-004 | row b |
| TC-APR-006 | TC-APR-004 | row b |
| TC-APR-008 | TC-CAT-003 | re-parenting approved rows |
| TC-APR-009 | TC-APR-007 | all automatic processes |
| TC-APR-011 | TC-APR-010 | cancel |
| TC-APR-012 | TC-APR-007 | without the option |
| TC-APR-013 | TC-APR-004 | row d |
| TC-APR-014 | TC-APR-004 | row e |
| TC-APR-016 | TC-APR-015 | refused unclassify |
| TC-APR-017 | TC-MIG-001 | row e |
| TC-APR-018 | TC-IMP-021 | re-import keeps approval |
| TC-APR-019 | TC-HIST-007 | |
| TC-APR-020 | TC-CHR-012 | |
| TC-APR-021 | TC-APR-007 | cancelled category |
| TC-APR-023 | TC-APR-026 | manual and effective-date rows |
| TC-APR-024 | TC-APR-004 | row c |
| TC-APR-025 | TC-APR-004 | row c |

## Changelog

- 2026-12-15: Initial draft (QA lead).
- 2026-12-16: Installments and effective-date source (D-059, FR-DATE-08).
- 2026-12-17: Round 4: TC-DATE-029, TC-DATE-030, TC-APR-026 (D-074, D-078).
- 2026-12-17: Consolidation pass (D-089 to D-091): DATE 30 to 6, APR 26 to 7; absorbed IDs listed above.
