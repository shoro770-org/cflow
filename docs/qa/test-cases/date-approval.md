# Test cases: effective date, date basis, approval (TC-DATE, TC-APR)

Status: draft
Date: 2026-12-15
Owner: QA lead

## Effective date and date basis

**TC-DATE-001** Setting an effective date keeps the original  
Pri: P0 | Level: E+I | Req: FR-DATE-01#1, FR-DATE-01#3 | Data: DS-CORE (C27)  
Steps: open C27 (original 2026-03-31); set effective 2026-04-01.  
Expect: original date 2026-03-31 unchanged and shown; effective date 2026-04-01 shown with a text marker; clearing it removes the marker and the effective basis uses 2026-03-31 again.

**TC-DATE-002** Clearing restores the original  
Pri: P0 | Level: E | Req: FR-DATE-01#1 | Data: DS-CORE (C27)  
Expect: after clear, effective-basis March income is 13,000.00 again and April 8,000.00; the effective-date field is empty; the audit shows the clear with the previous value 2026-04-01.

**TC-DATE-003** The original date cannot be edited  
Pri: P0 | Level: E+I | Req: FR-DATE-01#2, FR-IMP-12#3, FR-IMP-08#6 | Data: DS-CORE  
Steps: look for any control to edit the original date; submit an update request for a transaction's original date (and amount, description, direction, ID) directly to the server.  
Expect: no control; the direct request is rejected and nothing changes (original date, amount, description, direction and ID are immutable for users).

**TC-DATE-004** Setting or clearing changes nothing else  
Pri: P0 | Level: I | Req: FR-DATE-01#4, FR-DATE-03#1 | Data: DS-CORE  
Steps: set, change (to 2026-04-02) and clear the effective date of C27.  
Expect: after each step amount 2,000.00, category Work/Salary, flag 1, source, approval and ID are byte-identical to before.

**TC-DATE-005** Reason for an effective-date change is offered, optional, stored  
Pri: P1 | Level: E | Req: FR-DATE-01#5, FR-DATE-07#2, D-042 | Data: DS-CORE  
Steps: set effective 2026-04-01 on C27 with reason "paid at month end"; change it to 2026-04-02 with no reason; open the history.  
Expect: both saves succeed; the reason field is offered each time; history shows both entries with who, when, previous value, new value, and reasons "paid at month end" and empty; the first reason is still visible after the later change.

**TC-DATE-006** Both dates visible and distinguished  
Pri: P0 | Level: E | Req: FR-DATE-02#1, FR-DATE-02#3 | Data: DS-CORE (C27)  
Expect: wherever C27 appears (ledger, drill-down, charts' text equivalents, cash-flow view, charity drill-down, history, undo warning, work queue if shown) the effective date is labelled with the text "effective date" (not color alone, readable in grayscale/screen reader) and the original date of the same transaction is shown with it.

**TC-DATE-007** Rows without an override show no marker  
Pri: P1 | Level: E | Req: FR-DATE-02#2 | Data: DS-CORE  
Expect: the 32 other rows show a single date, no override marker, no empty "effective" placeholder text that looks like a marker.

**TC-DATE-008** Reason shown next to the dates  
Pri: P1 | Level: E | Req: FR-DATE-02#4 | Data: DS-CORE (C27 reason "paid at month end; belongs to April cash flow")  
Expect: the reason is visible next to the two dates (row or details); for a row with an effective date but no reason the reason area is empty, not "undefined" or a placeholder claiming a reason.

**TC-DATE-009** ID unchanged by setting, changing, clearing  
Pri: P0 | Level: I | Req: FR-DATE-03#1 | Data: imp-cal-a  
Expect: the transaction ID read before, after setting, after changing and after clearing the effective date is identical; re-importing the file afterwards still recognizes the row as a duplicate.

**TC-DATE-010** Re-import skips an overridden transaction and keeps the override  
Pri: P0 | Level: I | Req: FR-DATE-03#2, FR-IMP-06#6 | Data: imp-cal-a  
Steps: import; set effective dates on two rows; re-import.  
Expect: 0 added, 8 duplicates; both overrides unchanged; both original dates unchanged.

**TC-DATE-011** The selector exists wherever date filter, sort or month grouping exists  
Pri: P1 | Level: E (generated over the registry) | Req: FR-DATE-04#2, FR-DASH-08 | Data: DS-CORE  
Expect: every view with a date filter, a date sort or a month grouping offers the basis selector (original, effective) and shows the active basis; views without such features (for example the rules list) do not need it.

**TC-DATE-012** Period filter, sort and month grouping follow the basis  
Pri: P0 | Level: E+I | Req: FR-DATE-04#1 | Data: DS-CORE  
Expect: see TC-DASH-022: March/April incomes 13,000.00 / 8,000.00 (original) vs 11,000.00 / 10,000.00 (effective); sort by date places C27 at 2026-03-31 (original) or 2026-04-01 (effective); grouping by month puts C27 in March or April accordingly. For rows without an override both bases give the same date.

**TC-DATE-013** Defaults per view and memory during the session  
Pri: P1 | Level: E | Req: FR-DATE-04, D-026 | Data: DS-CORE  
Steps: open the dashboard (default?), the ledger, the cash-flow view; switch each to the other basis; navigate away and back; log out and in.  
Expect: defaults: original in every view except the cash-flow view (effective). A choice made in a view is remembered for that view within the session and does not leak to other views. After a new login the defaults apply again (or the persisted choice is the documented one: [QR-23] what "session" means).

**TC-DATE-014** Totals identical when both dates fall in the period, different otherwise  
Pri: P0 | Level: I | Req: FR-DATE-04#3 | Data: DS-CORE  
Expect: period 2026-03-01..2026-04-30: same totals under both bases (21,000.00 income; 1,977.00 expenses); period March only: differ (13,000.00 vs 11,000.00); a property test over DS-LV1 with random overrides: for any period that contains both dates of every overridden row, totals are equal under both bases.

**TC-DATE-015** Matrix under each basis  
Pri: P1 | Level: E+I | Req: FR-DATE-05#1 | Data: DS-CORE  
Expect: basis effective: Salary 2026-03 = 8,000.00, 2026-04 = 10,000.00; basis original: 10,000.00 and 8,000.00; all other cells unchanged.

**TC-DATE-016** Reconciliation uses the original basis  
Pri: P0 | Level: I | Req: FR-DATE-05#2, FR-MIG-02#5 | Data: DS-LEGACY  
Expect: see TC-MIG-007.

**TC-DATE-017** Charity uses the original date  
Pri: P0 | Level: I+E | Req: FR-DATE-06#1, FR-CHR-08#3, D-041 | Data: DS-DATE (E02 salary 2025-12-31 with effective 2026-01-01)  
Expect: E02 counts in December/2025 for the charity base (2025 base 6,000.00); January 2026 base 4,000.00; unchanged by the basis selector and by changing or clearing E02's effective date.

**TC-DATE-018** Audit shows the previous effective date  
Pri: P1 | Level: E+I | Req: FR-DATE-07#1, FR-DATE-07#2, NFR-AUD-01#2 | Data: DS-CORE  
Steps: set 2026-04-01, change to 2026-04-02, clear.  
Expect: history lines: (empty -> 2026-04-01), (2026-04-01 -> 2026-04-02), (2026-04-02 -> empty), each with user, time and reason when given.

**TC-DATE-019** Bulk set of effective date on a selection  
Pri: P1 | Level: E | Req: FR-DATE-01 | Data: DS-CORE  
Steps: select C01, C11 and C22 (the three salaries of January, February and March) and set one effective date for each as the 1st of the following month (one reason for all).  
Expect: each row gets its own override and its own audit entry (same reason), plus one summary entry; none of amount, category, flag or ID changes; an empty selection is refused.

**TC-DATE-020** Effective date validity: format and value  
Pri: P2 | Level: E+I | Req: FR-DATE-01, FR-DATE-01#7 | Data: DS-CORE  
Steps: set the effective date of C02 to: the same date as the original; a date with a time part ("2026-02-01 10:30"); an impossible date (2026-02-31); malformed text; an empty string.  
Expect: impossible dates, dates with a time part and malformed input are refused with a message and the stored value is unchanged; an effective date equal to the original is stored as an override with its marker or is treated as clear, as the design documents, and the case asserts that; an empty value clears the override (TC-DATE-002); the stored value round-trips unchanged. The range limit is TC-DATE-030.

**TC-DATE-021** Direct edit of the effective date on an approved transaction  
Pri: P1 | Level: E+I | Req: FR-APR-06, FR-DATE-01 | Data: DS-CORE with C27 approved  
Expect: allowed; the editing screen shows the transaction is approved; stays approved; previous value recorded and visible.

## Approval

**TC-APR-001** New rows are unapproved  
Pri: P0 | Level: I | Req: FR-APR-01#1, FR-IMP-08#4 | Data: any import  
Expect: every imported row is unapproved; a duplicate skipped on re-import keeps whatever state it had.

**TC-APR-002** Approval state shown, filterable and sortable everywhere  
Pri: P1 | Level: E | Req: FR-APR-01#2, FR-XC-01#1 | Data: DS-APR  
Expect: every transaction list (ledger, queue, drill-downs, batch list, charity drill-downs) shows the approval state as text; filter approved/unapproved returns P1, P2 / P3-P6 of DS-APR; sort puts all approved rows together.

**TC-APR-003** Approving an unclassified transaction is refused  
Pri: P0 | Level: E+I | Req: FR-APR-01#3, FR-APR-01#4 | Data: DS-APR (P5), DS-CORE (C28)  
Expect: a message states that unclassified rows cannot be approved; the state stays unapproved (UI and direct request).

**TC-APR-004** Approve single, selection, period, batch  
Pri: P1 | Level: E | Req: FR-APR-02 | Data: DS-CORE imported as two batches, or DS-CORE seeded  
Steps: approve C02 alone; approve a selection of C03, C04; approve the period 2026-01 (original date); approve a whole import batch.  
Expect: each sets exactly the intended rows; the period scope uses the original date (C27, dated 2026-03-31, is in the March scope); rows outside the scope unchanged.

**TC-APR-005** Bulk approval states counts and skipped rows, needs confirmation  
Pri: P0 | Level: E | Req: FR-APR-02#1 | Data: DS-CORE, period 2026-03  
Expect: March has 9 rows (C22 to C30): 7 classified and 2 unclassified. The dialog says "7 will be approved, 2 skipped because unclassified" and lists C28 and C29; it requires explicit confirmation; cancelling approves nothing.

**TC-APR-006** Skipped unclassified rows do not block the rest  
Pri: P0 | Level: E | Req: FR-APR-02#2 | Data: as TC-APR-005  
Expect: after confirm, the 7 classified March rows are approved and the 2 unclassified remain unapproved; no error.

**TC-APR-007** Default protection against re-apply  
Pri: P0 | Level: E+I | Req: FR-APR-03#1, FR-APR-03#3 | Data: DS-APR, rule "market" retargeted to Home/Maintenance  
Expect: as TC-RUL-024: only P3 changes; the summary reports the approved rows skipped (P1; P2 counted per the stated precedence); P1 keeps Food/Groceries.

**TC-APR-008** Re-parenting applies to approved rows too  
Pri: P0 | Level: E+I | Req: FR-APR-03#2, D-032 | Data: DS-CORE with C04 approved  
Expect: see TC-CAT-004: after a re-parent the approved C04 groups under the new parent with every other row of the sub category (owner decision 2026-12-16 c). FR-APR-03#2 as written in the PRD ("approved keep the stored parent") is superseded and must be amended; this case follows the owner's decision.

**TC-APR-009** No automatic process changes an approved row  
Pri: P0 | Level: I | Req: FR-APR-03#3, BR-26 | Data: DS-LV1 N=5,000 with 30% approved  
Steps: run every automatic or bulk process without the explicit option: import of overlapping files, re-apply to all, rule add/edit/reorder/delete, category rename/re-parent/delete-with-reassign, template edits, settings changes, migration re-run, undo of an unrelated batch.  
Expect: a before/after comparison over all approved rows finds zero differences in category, parent category and flag (and amount, dates, ID, notes, effective date); an approved row's change attempted through a direct database/API path that skips the guard is rejected by the data layer too.

**TC-APR-010** Explicit application to approved history, with preview  
Pri: P0 | Level: E+I | Req: FR-APR-04#1, FR-APR-04#2 | Data: DS-APR, rule "market" -> Home/Maintenance, option "include approved"  
Expect: preview lists P3 and P1 (count 2: P3 Groceries -> Maintenance, P1 Groceries -> Maintenance; P2 and P4 manual are not changed, P5 and P6 unchanged), each with before and after; on confirm exactly those 2 change; P1 stays approved; the audit holds before/after for both.

**TC-APR-011** Cancelling leaves approved rows unchanged  
Pri: P0 | Level: E | Req: FR-APR-04#3 | Data: as TC-APR-010  
Expect: cancel at the preview: nothing changes (all six rows as in the seed).

**TC-APR-012** Without the explicit option no approved row changes  
Pri: P0 | Level: I | Req: FR-APR-04#1 | Data: as TC-APR-010 without the option  
Expect: P1 unchanged; only P3 changes.

**TC-APR-013** Unapprove makes a row changeable again  
Pri: P1 | Level: E | Req: FR-APR-05#1 | Data: DS-APR  
Steps: unapprove P1 (single); re-apply with the retargeted rule; also unapprove by selection, by period, by batch.  
Expect: P1 becomes Maintenance on the next re-apply; unapprove works for each scope.

**TC-APR-014** Approve and unapprove are audited  
Pri: P1 | Level: I | Req: FR-APR-05#2, NFR-AUD-01#2 | Data: DS-APR  
Expect: each approve/unapprove (single and bulk) creates audit entries with user, time, previous state; a bulk action has one entry per row plus a summary.

**TC-APR-015** Direct edit of a single approved transaction  
Pri: P0 | Level: E+I | Req: FR-APR-06#1, FR-APR-06#2, FR-RUL-11#4, D-035 | Data: DS-APR (P1)  
Steps: open P1 for editing; change category to Eating out, flag, notes; save.  
Expect: the edit screen displays "approved"; the change is accepted without the "include approved" option (an explicit edit); the row stays approved; the previous values (Groceries, flag 0, notes empty) are recorded and visible afterwards; the row is manual.

**TC-APR-016** Edit that would make an approved row unclassified  
Pri: P1 | Level: E+I | Req: FR-APR-01#3, FR-APR-01#4, FR-APR-06#3, D-074 | Data: DS-APR (P1)  
Steps: change the category of the approved row P1 to Unclassified (UI and direct request); then unapprove P1 and repeat.  
Expect: the first attempt is refused with a message telling the user to unapprove the transaction first; P1 stays approved with its category; no audit entry is written for the refused edit; after unapproving, the same edit succeeds and is audited; no row is ever both approved and unclassified.

**TC-APR-017** Migrated classified rows are protected  
Pri: P0 | Level: I | Req: FR-APR-07#1 | Data: DS-LEGACY  
Expect: see TC-MIG-004.

**TC-APR-018** Re-import never changes approval  
Pri: P0 | Level: I | Req: FR-APR-08#1 | Data: imp-cal-a  
Expect: approved rows stay approved, unapproved stay unapproved after re-import and after an overlapping import.

**TC-APR-019** Undo removes approved rows only after confirmation  
Pri: P0 | Level: E+I | Req: FR-APR-08#2, FR-IMP-13#6 | Data: U1 of import-history-undo.md  
Expect: see TC-HIST-006 and TC-HIST-021.

**TC-APR-020** Extra percentage change preview/confirm  
Pri: P0 | Level: E | Req: FR-APR-09#1, FR-APR-09#2 | Data: DS-CORE  
Expect: see TC-CHR-012 and TC-CHR-013.

**TC-APR-021** Cancelling a category changes no stored category, approved or not  
Pri: P0 | Level: E+I | Req: FR-APR-03#4, FR-CAT-05#3 | Data: DS-CORE with C03 (Fuel 250.00) approved  
Expect: after cancelling Fuel with replacement Parking (TC-CAT-010) C03 is still approved with stored category Fuel (byte-identical row apart from nothing: no field changed), no audit entry per transaction; only reports roll up.

**TC-APR-022** Concurrent approval and re-apply [NON-V1: D-066, exploratory only]  
Pri: P1 | Level: I | Req: FR-APR-03#3 [QR-09] | Data: DS-LV1 N=5,000  
Steps: run re-apply on all rows while approving a period at the same time.  
Expect: no approved row is changed by the re-apply; each row is either changed-then-approved or approved-and-skipped, never approved with a category changed after its approval; the re-apply summary and the final data agree.

**TC-APR-023** Approving a manual row and a row with an effective date  
Pri: P2 | Level: E | Req: FR-APR-01, FR-APR-02 | Data: DS-CORE (C33 manual, C27 effective date)  
Expect: both can be approved; approval does not remove the manual mark or the effective date.

**TC-APR-024** Period approval uses the original date  
Pri: P1 | Level: E | Req: FR-APR-02 | Data: DS-CORE  
Expect: approving period 2026-04 (original date) covers C31, C32, C33 only and not C27 (original 2026-03-31, effective 2026-04-01).

## Installments and effective-date source (D-059, FR-DATE-08)

**TC-DATE-022** An installment row gets its effective date from the billing date at import  
Pri: P0 | Level: I+E | Req: FR-DATE-08#1, FR-DATE-01#6, FR-IMP-08#4 | Data: imp-install2-m1, imp-install2-m2  
Expect: installment 1 of 3: original date 2026-01-10 (purchase), effective date 2026-02-02 (billing), source "import", reason "installment"; installment 2 of 3: effective 2026-03-02. Both dates are shown and labelled (TC-DATE-006).

**TC-DATE-023** A card row that is not an installment gets no automatic effective date  
Pri: P0 | Level: I | Req: FR-DATE-08#2 | Data: imp-install2-m1 ("Alpha Market" and "Beta Fuel" rows have billing dates)  
Expect: both have an empty effective date; the setting that would set it for every card row is off in V1 (D-055) and not offered.

**TC-DATE-024** User edit or clear of an automatic date; re-import never restores it  
Pri: P0 | Level: I | Req: FR-DATE-08#3, FR-DATE-01#6, FR-DATE-07#2 | Data: imp-install2-m1  
Steps: change installment 1's effective date to 2026-02-10; clear installment 2's; re-import both files.  
Expect: after the edit the source is "user"; after the clear the date stays cleared (source "user"); the re-imports are duplicates (0 added) and restore nothing; the history shows each change with previous value.

**TC-DATE-025** Installment without a billing date  
Pri: P1 | Level: I+E | Req: FR-DATE-08#4 | Data: imp-install2-m3  
Expect: installment 3 of 3 is added with an empty effective date and the import report lists "installment without billing date" with its line number.

**TC-DATE-026** Charity period of an installment follows the original date  
Pri: P0 | Level: I | Req: FR-DATE-08#5, FR-CHR-08#3, D-041, D-059 | Data: imp-install2-m1..m3 classified into a flagged category  
Expect: the three installments of the 2026-01-10 purchase count in January for the charity base (or donated if in the charity category) although their effective dates are February to April; a purchase dated 2026-12-20 whose last installment is billed in 2027 counts wholly in 2026; no special case exists.

**TC-DATE-027** Cash-flow view shows each installment in its billing month  
Pri: P1 | Level: E | Req: FR-DATE-08#6, FR-DASH-10 | Data: imp-install2-m1, m2, m3 (all three of m3 billing missing: not shown by billing month)  
Expect: effective basis: installment 1 in February, installment 2 in March (100.00 each); installment 3 (no billing date) stays in its original month January; original basis: all three in January.

**TC-DATE-028** The automatic effective date is audited like a user change  
Pri: P1 | Level: I | Req: FR-DATE-07#3, FR-DATE-01#6, NFR-AUD-01#2 | Data: imp-install2-m1  
Expect: an audit entry exists for the automatic date (actor: the importing user; action import commit; previous empty; new 2026-02-02; source import; reason installment).

**TC-APR-025** Approving a period uses the original date  
Pri: P1 | Level: E | Req: FR-APR-02#3 | Data: DS-CORE, dashboard basis effective  
Expect: with the screen showing the effective-date basis, approving period 2026-04 still selects by original date (C31, C32, C33; not C27 whose effective date is in April) and the dialog states "by original date".

## Round 4 (D-074, D-078)

**TC-DATE-029** Transaction dates are calendar dates without a time or a time zone  
Pri: P1 | Level: U+I+E | Req: FR-DATE-01#7, D-078 | Data: DS-CORE; controllable clock and browser time zone (UTC-8, UTC+3 and UTC+14)  
Steps: read the original and effective dates of C27 (2026-03-31) in the UI, the API and a full-copy download under each time zone; set an effective date of 2026-04-01; import a file whose date text is "31/03/2026" while the server clock is 2026-03-31 23:59 UTC and 2026-04-01 00:01 UTC; assert the stored type.  
Expect: the stored and returned date is "2026-03-31" (a date only, no time part, no offset) in every time zone and at both clock readings; the screen shows the same day everywhere; March totals and period filters do not move with the time zone; the effective date round-trips as "2026-04-01"; the schema column type is a date, not a timestamp (inspection). The export date and time of FR-IMP-10 is not a transaction date and is covered by TC-HIST-004.

**TC-DATE-030** An effective date must lie within 12 months of the original date  
Pri: P1 | Level: U+E+I | Req: FR-DATE-01#8, D-078 | Data: DS-CORE row with original date 2026-03-05, and a row with original date 2026-01-31  
Steps: set the effective date of the first row to 2025-03-05, 2025-03-04, 2027-03-05 and 2027-03-06; of the second to 2027-01-31 and 2027-02-01; repeat each by a direct request; select both rows and set 2027-03-06 in a bulk action.  
Expect: 2025-03-05 and 2027-03-05 are accepted (exactly 12 months before and after); 2025-03-04 and 2027-03-06 are refused with a message naming the 12-month limit and the stored value is unchanged; 2027-01-31 is accepted and 2027-02-01 is refused; a direct request is refused the same way; in the bulk action the out-of-range row is refused with the message and the outcome for the in-range row follows the documented bulk behavior (TC-DATE-019); no audit entry is written for a refused change.

**TC-APR-026** An approved transaction is never unclassified, whatever the route  
Pri: P0 | Level: I | Req: FR-APR-01#4, FR-APR-01#3, FR-APR-06#3, D-074 | Data: DS-APR and DS-CORE with 10 approved rows  
Steps: after each of these operations check the invariant "no row is both approved and unclassified" over the whole ledger: approve a selection that includes unclassified rows; re-apply with the "include approved" option after a rule change that would give Unclassified (a new rule targeting Unclassified); cancel a category with the replacement "unclassified" attempted; re-parent; bulk category change; undo and re-import; migration (DS-LEGACY); direct requests that set category to Unclassified on approved rows; restore of a previous value (TC-AUD-012).  
Expect: every operation either leaves approved rows out, or refuses the change that would unclassify an approved row with the message to unapprove first, or (for the preview) lists it as skipped; the invariant query returns 0 rows after each step.
