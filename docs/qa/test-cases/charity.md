# Test cases: charity calculation (TC-CHR)

Status: draft
Date: 2026-12-15
Owner: QA lead

Defaults: ma'aser 10% fixed, extra 10 (total 20% of the base), opening charity balance 0, original-date basis. Datasets: `ds-chr-a.csv` (DS-CHR-A, May 2026), `ds-chr-b.csv` (DS-CHR-B), `ds-chr-carry.csv` (DS-CHR-CARRY), `ds-chr-carry-over-addon.csv` (DS-CHR-OVER = CARRY + addon), `ds-chr-round.csv` (DS-CHR-ROUND), `ds-date-boundary.csv` (DS-DATE), DS-CORE. Owner decision 2026-12-16: NO rounding anywhere; every value is an exact decimal (fixtures/README 3.5). Where a case shows a value with more than two decimals, that is the exact value; display follows option A of D-053 (as many decimals as needed, at least 2 and at most 6, no trailing zeros beyond 2).

**TC-CHR-001** Base, ma'aser, extra and total (PRD example)  
Pri: P0 | Level: U+I+E | Req: FR-CHR-02#1, FR-CHR-03#1, BR-02 | Data: DS-CHR-A  
Steps: view May 2026.  
Expect: flagged income 10,000.00; flagged expenses 2,000.00 (Courses 1,500.00 + Tools 500.00); base 8,000.00; ma'aser 800.00; extra 800.00; total required 1,600.00 (20% of the base).

**TC-CHR-002** Unflagged rows never enter the base  
Pri: P0 | Level: U+I | Req: FR-CHR-01#1, BR-04 | Data: DS-CHR-A  
Expect: rent income 3,000.00 (unflagged on purpose) and groceries 800.00 are excluded: the base is 8,000.00, not 10,200.00 (10,000 + 3,000 - 2,000 - 800) and not 11,000.00 (10,000 + 3,000 - 2,000).

**TC-CHR-003** Flag meaning by transaction type  
Pri: P0 | Level: U | Req: FR-CHR-01#1, BR-01, D-001 | Data: DS-CHR-A  
Expect: a flagged income row adds to the base; a flagged expense row subtracts (Courses, an education cost, is deducted like Tools, D-001); the flag is stored per transaction and can be set by a rule or manually; changing a rule's flag later does not change stored rows.

**TC-CHR-004** Internal transfers never count, even when flagged  
Pri: P0 | Level: U+I | Req: FR-CHR-02#1, FR-CAT-04, BR-18 | Data: DS-CHR-A (H07 700.00, H08 900.00, H09 400.00, all flag = 1)  
Expect: base remains 8,000.00. The failure signature is 6,800.00 (flagged income 10,400.00 minus flagged expenses 3,600.00).

**TC-CHR-005** Flagged refund reduces the deducted flagged expenses  
Pri: P0 | Level: U+I | Req: FR-CHR-02#2, BR-19 | Data: DS-CHR-B  
Expect: net flagged expenses 2,000.00 - 500.00 = 1,500.00; base 10,000.00 - 1,500.00 = 8,500.00; ma'aser 850.00; extra 850.00; total 1,700.00. The refund is not income: flagged income stays 10,000.00.

**TC-CHR-006** Refund of an unflagged expense does not affect the base  
Pri: P1 | Level: U | Req: FR-CHR-02#2, FR-CHR-01#1 | Data: DS-CHR-A + refund of groceries 100.00 with flag 0  
Expect: base stays 8,000.00; only a refund row with flag 1 reduces the deducted expenses (the refund row's own flag decides, [QR-20]).

**TC-CHR-007** Donated is computed, refunds reduce it  
Pri: P0 | Level: U+I+E | Req: FR-CHR-05#2, BR-03 | Data: DS-CHR-B  
Expect: donated = 300.00 - 100.00 = 200.00 (H06 donation, H11 refund in the charity category).

**TC-CHR-008** Remaining to donate  
Pri: P0 | Level: U+E | Req: FR-CHR-04#1 | Data: DS-CHR-A, DS-CHR-B  
Expect: A: required 1,600.00, donated 300.00, remaining 1,300.00. B: required 1,700.00, donated 200.00, remaining 1,500.00.

**TC-CHR-009** Overpayment shown as negative remaining  
Pri: P0 | Level: U+E | Req: FR-CHR-04#2 | Data: DS-CHR-A + a further donation of 2,000.00 in May  
Expect: donated 2,300.00, remaining -700.00 shown as negative with the wording "overpaid" (and the amount 700.00); not clamped to 0.00 and not hidden.

**TC-CHR-010** Portions sum to the total exactly; donated is never split  
Pri: P0 | Level: U+E | Req: FR-CHR-04#3, D-016 | Data: DS-CHR-A, DS-CHR-ROUND  
Expect: wherever ma'aser and extra portions are displayed or returned they add up to the total required with no difference at all (DS-CHR-A 800.00 + 800.00 = 1,600.00; July of DS-CHR-ROUND 10.005 + 10.005 = 20.010); donated and remaining appear only as single totals.

**TC-CHR-011** No allocation of donations anywhere  
Pri: P1 | Level: E+I | Req: FR-CHR-06#1, D-016 | Data: DS-CHR-A  
Steps: inspect every screen, API output and setting of the charity area.  
Expect: no control, field, calculation or setting allocates donations between ma'aser and extra; no "donated toward ma'aser" figure exists.

**TC-CHR-012** Changing the extra percentage: preview, confirm, recalculation  
Pri: P0 | Level: E+I | Req: FR-CHR-03#2, FR-CHR-03#3, FR-APR-09#1 | Data: DS-CORE (months Jan-Apr), extra 10 -> 5  
Steps: Settings: change extra to 5; read the preview; confirm.  
Expect: preview per affected period (required before -> after): Jan 1,456.00 -> 1,092.00; Feb 1,824.00 -> 1,368.00; Mar 2,000.00 -> 1,500.00; Apr 1,600.00 -> 1,200.00; every other month 0.00 -> 0.00 (either not listed or listed with equal values); year 2026 6,880.00 -> 5,160.00. After confirmation all periods recompute: January ma'aser 728.00 (unchanged), extra 364.00, total 1,092.00; running balance at end of April 5,160.00 - 1,100.00 = 4,060.00 (was 5,780.00). The change applies to all periods, with no per-period setting.

**TC-CHR-013** Cancelling the percentage change  
Pri: P0 | Level: E | Req: FR-APR-09#2, FR-CHR-03#3 | Data: DS-CORE  
Steps: change extra to 5, view the preview, cancel (and separately close the dialog / navigate away).  
Expect: the setting is still 10; all figures unchanged; no audit entry of a change (or only a "cancelled" non-change); no partial recomputation.

**TC-CHR-014** Charity period: month or calendar year, default current year  
Pri: P1 | Level: E | Req: FR-CHR-08, FR-CHR-08#1 | Data: DS-CORE; clock fixed at 2026-12-15  
Expect: the charity view opens on the calendar year 2026 by default (required 6,880.00, donated 1,100.00); a monthly view is available (March: 2,000.00 / 500.00); required and donated always use the same period (switching to March changes both).

**TC-CHR-015** The charity year runs 1 January to 31 December  
Pri: P0 | Level: I+E | Req: FR-CHR-08#2 | Data: DS-DATE  
Expect: donation 2025-12-30 (500.00) is in 2025; donation 2026-01-02 (300.00) is in 2026; a row dated 2025-12-31 is in 2025 and 2026-01-01 in 2026; year 2025 donated 500.00, year 2026 donated 300.00.

**TC-CHR-016** Charity uses the original date, never the effective date  
Pri: P0 | Level: I+E | Req: FR-CHR-08#3, FR-DATE-06#1, D-041 | Data: DS-DATE (E02: salary 6,000.00 dated 2025-12-31, effective 2026-01-01)  
Expect: 2025: base 6,000.00, required 1,200.00 (ma'aser 600.00 + extra 600.00), donated 500.00, closing balance 700.00. January 2026: base 4,000.00, required 800.00, donated 300.00, balance carried in 700.00, closing 1,200.00. Identical whichever date basis is selected in the dashboard. The failure signature is 2025 required 0.00 and January 2026 required 2,000.00.

**TC-CHR-017** Drill-down totals equal displayed figures  
Pri: P1 | Level: E | Req: FR-CHR-09#1 | Data: DS-CHR-A, DS-CHR-B  
Expect: A: base income list = H01 10,000.00; base expenses list = H02 1,500.00 + H03 500.00 = 2,000.00; donated list = H06 300.00. B: base expenses list shows H02, H03 and the refund H10 (-500.00) = 1,500.00; donated list shows H06 300.00 and refund H11 -100.00 = 200.00. Each list total equals the displayed figure; internal-transfer rows (H07-H09) appear in none of them.

**TC-CHR-018** Carry-over across years (PRD example)  
Pri: P0 | Level: U+I+E | Req: FR-CHR-10#1 | Data: DS-CHR-CARRY  
Expect: year 2025: required 1,600.00 (base 8,000.00), donated 1,000.00 (400.00 + 600.00), carried in 0.00, closing 600.00. Year 2026: required 1,000.00, donated 1,000.00, carried in 600.00, closing 600.00. Monthly closing balances as fixtures/README 3.3 (2025-03 1,200.00; 2025-09 600.00; 2026-02 600.00).

**TC-CHR-019** Overpayment reduces the remaining of following months and years  
Pri: P0 | Level: U+I+E | Req: FR-CHR-10#2 | Data: DS-CHR-OVER  
Expect: April 2026: carried in 600.00, required 0.00, donated 1,500.00, closing -900.00 (overpaid by 900.00); May 2026: carried in -900.00, required 1,000.00, donated 0.00, closing 100.00; year 2026: required 2,000.00, donated 2,500.00, carried in 600.00, closing 100.00. A later year starts at carried in 100.00.

**TC-CHR-020** The dashboard shows period figures and the carried-in balance  
Pri: P0 | Level: E | Req: FR-CHR-10#3, FR-DASH-07 | Data: DS-CHR-OVER  
Expect: view of April 2026 shows required 0.00, donated 1,500.00, period remaining -1,500.00, carried in 600.00, running balance -900.00, each labelled. The year view shows carried in 600.00 and closing 100.00.

**TC-CHR-021** The balance is derived; only the opening balance can be edited  
Pri: P0 | Level: E+I | Req: FR-CHR-10#4 | Data: DS-CHR-CARRY  
Steps: look for any control or endpoint that sets a period's or the running balance; edit a donation transaction and a flagged income transaction and re-read.  
Expect: no direct edit of a balance exists (UI and API); balances move only through ledger changes and the opening charity balance.

**TC-CHR-022** Opening charity balance shifts every later period by exactly that amount  
Pri: P0 | Level: U+I+E | Req: FR-CHR-10#5, FR-SET-06#1 | Data: DS-CHR-CARRY, opening 250.00  
Expect: every running balance rises by exactly 250.00: carried in to 2025 = 250.00; closing 2025 = 850.00; carried in to 2026 = 850.00; closing 2026 = 850.00; period figures (required, donated) unchanged. Setting it back to 0 restores the original numbers. Changing it with data present takes effect immediately without a restart.

**TC-CHR-023** Opening charity balance defaults to zero and is changeable any time  
Pri: P1 | Level: E | Req: FR-CHR-10#4, FR-SET-06#1 | Data: fresh store  
Expect: default 0.00; value persists across sessions; the change is audited (who, when, previous value) [QR-15].

**TC-CHR-024** Nothing is rounded: exact values at every step  
Pri: P0 | Level: U | Req: FR-CHR-02, FR-CHR-03, FR-CHR-04#3 | Data: DS-CHR-ROUND  
Expect: July: base 100.05, ma'aser 10.005, extra 10.005, total 20.010. August: base 100.03, ma'aser 10.003, extra 10.003, total 20.006. September same as August. No intermediate value is rounded, truncated or converted through binary floating point (checked by an exact-decimal oracle and by a search of the calculation code path for rounding calls: none, apart from a display formatter that is never read back).

**TC-CHR-025** A period equals the sum of its months, exactly  
Pri: P0 | Level: U+I | Req: FR-CHR-10#1, FR-CHR-08 | Data: DS-CHR-ROUND  
Expect: July-September required 60.022 both as the sum of months (20.010 + 20.006 + 20.006) and from the combined base 300.11; August-September 40.012 both ways; the yearly view of 2026 equals the sum of its months with zero difference.

**TC-CHR-026** Monthly and yearly running balances agree  
Pri: P0 | Level: I | Req: FR-CHR-10 | Data: DS-LV1 N=5,000 with 40% flagged income rows and a donation every month  
Expect: for every month, the closing balance in the monthly view equals the running balance computed through the yearly view at that month (and equals an exact-decimal oracle: opening + sum over earlier months of required - donated) with zero difference, no drift; the end-of-December balance equals the year-view closing.

**TC-CHR-027** Negative base is allowed, exactly, with no floor  
Pri: P0 | Level: U+I | Req: FR-CHR-02#3, BR-34, D-058 | Data: DS-CHR-NEG (`ds-chr-neg.csv`, August 2026)  
Expect: flagged income 1,000.00, flagged expenses 1,600.00 -> base -600.00; ma'aser -60.00; extra -60.00; total required -120.00; running balance at the end of August (opening 0) -120.00 (overpaid side, shown negative); a following month with base 500.00 and no donation adds required 100.00, so the balance becomes -20.00.

**TC-CHR-028** Month with only a flagged refund  
Pri: P2 | Level: U | Req: FR-CHR-02#2, FR-CHR-02#3 | Data: month with a flagged refund 20.00 and no flagged expense or income  
Expect: net flagged expenses -20.00, base +20.00 under the linear rule; consistent between month and year views.

**TC-CHR-029** No manual donation entry  
Pri: P1 | Level: E+I | Req: FR-CHR-05, BR-03 | Data: -  
Expect: no screen or endpoint creates a donation outside the ledger; the only ways donated changes are importing/classifying/reclassifying transactions in the charity category.

**TC-CHR-030** Reclassifying into and out of the charity category  
Pri: P0 | Level: E+I | Req: FR-CHR-05#1 | Data: DS-CHR-A  
Steps: reclassify H05 (groceries 800.00) into Donations; then reclassify H06 (300.00) out of Donations to Groceries.  
Expect: after step 1 donated 1,100.00 and remaining 500.00 (1,600.00 - 1,100.00); after step 2 donated 800.00 and remaining 800.00.

**TC-CHR-031** Charity category rows carry no flag  
Pri: P1 | Level: E+I | Req: FR-CHR-05, BR-03 | Data: DS-CHR-A [PROPOSED: QR-11]  
Steps: create a rule targeting the charity category with flag = 1; manually set flag = 1 on a donation row.  
Expect: either refused with a message, or the flag is stored and has no effect on the base (the base stays 8,000.00); the owner decides which and the case asserts that decision.

**TC-CHR-032** Extra percentage values: at most two decimals  
Pri: P1 | Level: E | Req: FR-CHR-03#6, FR-CHR-03#2 | Data: DS-CHR-A  
Steps: set extra to 0, 10, 100, 12.5, 12.34, 12.345, -5, 101, "abc", empty.  
Expect: 0 gives total 800.00; 12.5 gives extra 1,000.00 and total 1,800.00; 12.34 is accepted (extra 987.20, total 1,787.20); 12.345 is rejected with a message (more than two decimals, D-054) and the stored value is unchanged; negative, above the documented maximum, non-numeric and empty values are refused the same way. [maximum: QR-31]

**TC-CHR-033** Cumulative figures from DS-CORE  
Pri: P0 | Level: I | Req: FR-CHR-10#1, FR-CHR-04#1 | Data: DS-CORE  
Expect: closing balance end of Jan 1,156.00; Feb 2,680.00; Mar 4,180.00; Apr 5,780.00 (required 1,456.00 / 1,824.00 / 2,000.00 / 1,600.00 minus donated 300.00 / 300.00 / 500.00 / 0.00); year 2026 required 6,880.00, donated 1,100.00, remaining 5,780.00. The March bonus (original 2026-03-31, effective 2026-04-01) counts in March.

**TC-CHR-034** Exact arithmetic with large, tiny and many amounts  
Pri: P0 | Level: U | Req: FR-CHR-02 | Data: generated  
Expect: base 1,234,567.89 -> ma'aser 123,456.789, extra 123,456.789, total 246,913.578; base 0.30 (flagged income 0.10 + 0.20) -> ma'aser 0.03, extra 0.03, total 0.06 exactly; one thousand flagged income rows of 0.01 -> base 10.00, ma'aser 1.00, extra 1.00, total 2.00 exactly; base 0.01 -> ma'aser 0.001 (not 0.00).

**TC-CHR-035** Charity widget on a custom dashboard range shows the whole month or year containing it, labelled (owner decision OQ-8)  
Pri: P1 | Level: E | Req: FR-DASH-07#1, FR-DASH-07#2, FR-DASH-07#3, FR-CHR-08 | Data: DS-CORE; dashboard ranges 2026-03-05..2026-03-20, 2026-01-15..2026-02-15, 2026-02-01..2026-03-31 [a range spanning several calendar years is open: Q-043; the label rule is firm]  
Expect: a custom range inside one month shows that month (March: required 2,000.00, donated 500.00, remaining 1,500.00, carried in 2,680.00); a range spanning several months of one calendar year shows the calendar year 2026 (required 6,880.00, donated 1,100.00, carried in 0.00, closing 5,780.00); a range spanning two years shows the later year [PROPOSED] or each year the range touches (the design states which); the widget always labels the period actually used ("March 2026" / "year 2026") so no figure appears for an unlabelled period; the dashboard's own totals still follow the custom range.

**TC-CHR-036** Charity figures ignore dashboard filters  
Pri: P1 | Level: E | Req: FR-CHR-02, FR-DASH-07 | Data: DS-CORE, filter provider = Cal, custom range [PROPOSED: QR-10]  
Expect: required/donated/remaining are computed from the whole ledger of the period (March: 2,000.00 / 500.00), not from the filtered rows, and the widget states that filters do not apply; otherwise the figures would be silently wrong.

**TC-CHR-037** Sum of months for a year equals the year figure on DS-CORE  
Pri: P0 | Level: I | Req: FR-CHR-10#1 | Data: DS-CORE  
Expect: year 2026 required 6,880.00 = 1,456.00 + 1,824.00 + 2,000.00 + 1,600.00 + 0 for the other eight months; ma'aser portion 3,440.00 and extra portion 3,440.00 add to 6,880.00.

**TC-CHR-038** Reclassifying a flagged row changes the base immediately  
Pri: P1 | Level: E | Req: FR-RUL-08#1, FR-CHR-01#1 | Data: DS-CORE  
Steps: change the flag of C05 (Courses 600.00, January) from 1 to 0.  
Expect: January net flagged expenses 120.00 (Tools only), base 7,880.00, ma'aser 788.00, extra 788.00, total 1,576.00 (was 1,456.00); the row is manual.

**TC-CHR-039** No step rounds, from the ledger to the screen to the balance  
Pri: P0 | Level: I+E | Req: FR-CHR-02, FR-CHR-04, FR-CHR-10 | Data: DS-CHR-ROUND, DS-LV1 N=5,000 with random flagged amounts having 2 decimals  
Expect: for every month the stored/returned ma'aser, extra and required equal the exact decimal oracle digit for digit; required = ma'aser + extra exactly; the running balance equals opening + sum(required - donated) exactly; a displayed (formatted) value is never an input of any later calculation (change the display precision setting or locale: the underlying values and every later total are unchanged); the extra-percentage preview before/after values are exact too (TC-CHR-012: 1,456.00 -> 1,092.00 are exact, and a preview on DS-CHR-ROUND shows 20.010 -> 15.0075 for July with extra 5).

**TC-CHR-040** Architect's exact vectors C1 to C6  
Pri: P0 | Level: U+I | Req: FR-CHR-02#1, FR-CHR-02#2, FR-CHR-02#3, FR-CHR-03#1, NFR-MONEY-01#3, NFR-MONEY-01#4 | Data: DS-CHR-A (C1), DS-CHR-B (C2), DS-CHR-C3 (`ds-chr-c3.csv`), DS-CHR-C45 (`ds-chr-c45.csv`)  
Expect (ADR 0015, owner-accepted): C1 base 8,000.00 -> ma'aser 800.00, extra 800.00, required 1,600.00. C2 base 8,500.00 -> 850.00, 850.00, 1,700.00. C3 base 1,234.56 with extra 12.34 -> ma'aser 123.456000, extra 152.344704, required 275.800704 exactly (ma'aser + extra = required). C4 (October, flagged income 1,000.00, flagged expenses 3,000.00) base -2,000.00 -> -200.00, -200.00, required -400.00. C5 (November) base 500.00 -> 50.00, 50.00, required 100.00. C6 (October and November as one period) base -1,500.00 -> required -300.00 = -400.00 + 100.00 exactly. With the 300.00 donation of October the running balance after October is -700.00 and after November -600.00 (opening 0).

**TC-CHR-041** FR-CHR-03 exact examples (100.03)  
Pri: P0 | Level: U+E | Req: FR-CHR-03#4, FR-CHR-03#5, NFR-MONEY-01#3 | Data: DS-CHR-ROUND  
Expect: base 100.03 (August) with extra 10 -> ma'aser 10.003, extra 10.003, total required 20.006; August and September together: base 200.06, total required 40.012, equal both to the sum of the two months and to 20% of the combined base, exactly; the screens show 20.006 and 40.012 (no hidden fraction).

**TC-CHR-042** Carry-over with a negative month  
Pri: P1 | Level: U+I | Req: FR-CHR-10#1, FR-CHR-10#2, FR-CHR-02#3 | Data: DS-CHR-C45 with opening charity balance 0  
Expect: October required -400.00, donated 300.00: balance after October -700.00 (overpaid 700.00, remaining shown negative); November required 100.00: balance -600.00; year 2026: required -300.00, donated 300.00, closing -600.00; the following year starts with carried-in -600.00.

## Round 4 (D-073)

**TC-CHR-043** The first tracked period is the month of the earliest transaction in the ledger  
Pri: P1 | Level: U+I | Req: FR-CHR-10#6, FR-CHR-10#1, FR-CHR-10#2, D-073 | Data: DS-CHR-A (May 2026) with opening charity balance 250.00 (invented), then one extra unflagged expense of 40.00 on 2026-02-20, then the undo of the batch that holds it  
Steps: read the monthly balance view; import the extra row as its own batch; read the view; undo that batch; read the view; set an effective date of 2026-03-01 on the earliest row.  
Expect: with DS-CHR-A alone the first period is May 2026: required 1,600.00, donated 300.00, balance at the end of May 250.00 + 1,600.00 - 300.00 = 1,550.00, and no month before May appears or accumulates anything; with the February row the first period is February 2026: the balance is 250.00 at the end of February, March and April (nothing required, nothing donated) and 1,550.00 at the end of May; after the undo the view starts in May again with 1,550.00; the effective date changes nothing (charity uses the original date, TC-DATE-017); an internal-transfer or unflagged row counts as a transaction for this purpose.
