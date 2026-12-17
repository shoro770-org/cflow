# Test cases: charity calculation (TC-CHR)

Status: draft
Date: 2026-12-17
Owner: QA lead

Defaults: ma'aser 10% fixed, extra 10 (total 20% of the base), opening charity balance 0, original-date basis. Datasets: `ds-chr-a.csv` (DS-CHR-A, May 2026), `ds-chr-b.csv` (DS-CHR-B), `ds-chr-carry.csv` (DS-CHR-CARRY), `ds-chr-carry-over-addon.csv` (DS-CHR-OVER = CARRY + addon), `ds-chr-round.csv` (DS-CHR-ROUND), `ds-chr-neg.csv` (DS-CHR-NEG), `ds-chr-c3.csv` (DS-CHR-C3), `ds-chr-c45.csv` (DS-CHR-C45), `ds-date-boundary.csv` (DS-DATE), DS-CORE. Owner decision 2026-12-16: NO rounding anywhere; every value is an exact decimal (fixtures/README 3.5). Where a value shows more than two decimals, that is the exact value; display follows option A of D-053 (as many decimals as needed, at least 2 and at most 6, no trailing zeros beyond 2).

**Lean format (D-089 to D-091).** This file was consolidated from 43 to 15 case IDs. Each case has one level; vector rows are one parameterised test and each row names the AC it proves. Every expected value is checked against the independent exact-decimal oracle. Numbers on screen are proven by the end-to-end journeys (D-092); until those journeys exist, the screen-only behaviors keep their own end-to-end cases here (TC-CHR-012, 020, 035). Absorbed IDs are listed at the end and are never reused.

## Calculation (unit)

**TC-CHR-001** Which rows enter the charity base  
Pri: P0 | Level: U | Req: FR-CHR-01#1, FR-CHR-02#1, FR-CHR-02#2, FR-CHR-02#3, FR-CHR-03#1, FR-CAT-04, BR-01, BR-02, BR-04, BR-18, BR-19, D-001 | Data: DS-CHR-A, DS-CHR-B  
Anchor: FR-CHR-01, FR-CHR-02, BR-18, BR-19.  
New failure: a row of the wrong kind (unflagged, internal transfer, refund of an unflagged expense) enters the base, or a flagged refund is counted as income.  
Expect (one row per vector; base, ma'aser, extra, required):

| Row | Input | Expect | Failure signature | AC |
|---|---|---|---|---|
| a | DS-CHR-A, May 2026 (PRD example) | flagged income 10,000.00; flagged expenses 2,000.00 (Courses 1,500.00 + Tools 500.00); base 8,000.00; ma'aser 800.00; extra 800.00; required 1,600.00 | - | FR-CHR-02#1, FR-CHR-03#1 |
| b | DS-CHR-A: rent income 3,000.00 (unflagged on purpose), groceries 800.00 (unflagged) | excluded: base 8,000.00 | 10,200.00 or 11,000.00 | FR-CHR-01#1 |
| c | DS-CHR-A: a flagged income row and a flagged expense row (Courses, an education cost, D-001) | income adds, expense subtracts; Courses is deducted like Tools | - | FR-CHR-01#1 |
| d | DS-CHR-A: H07 700.00, H08 900.00, H09 400.00, internal transfers, all flag 1 | base 8,000.00 | 6,800.00 (flagged income 10,400.00 minus flagged expenses 3,600.00) | FR-CHR-02#1 |
| e | DS-CHR-B: flagged refund 500.00 | net flagged expenses 2,000.00 - 500.00 = 1,500.00; base 8,500.00; ma'aser 850.00; extra 850.00; required 1,700.00; flagged income stays 10,000.00 | refund counted as income | FR-CHR-02#2 |
| f | DS-CHR-A + refund of groceries 100.00 with flag 0 | base 8,000.00 (the refund row's own flag decides, QR-20) | 8,100.00 | FR-CHR-02#2 |
| g | a month with only a flagged refund 20.00 | net flagged expenses -20.00; base +20.00 (linear rule) | 0.00 | FR-CHR-02#3 |

**TC-CHR-024** Exact arithmetic: no rounding, negative base allowed  
Pri: P0 | Level: U | Req: FR-CHR-02, FR-CHR-02#1, FR-CHR-02#2, FR-CHR-02#3, FR-CHR-03, FR-CHR-03#1, FR-CHR-03#4, FR-CHR-03#5, FR-CHR-04#3, NFR-MONEY-01#3, NFR-MONEY-01#4, BR-34, D-058 | Data: DS-CHR-ROUND, DS-CHR-A, DS-CHR-B, DS-CHR-C3, DS-CHR-C45, DS-CHR-NEG, generated  
Anchor: ADR 0015 vectors C1 to C6 (owner-accepted), FR-CHR-03 examples, D-058.  
New failure: any rounding, truncation, binary floating point or a floor at zero changes a digit of ma'aser, extra or required.  
Expect (ma'aser + extra = required exactly in every row):

| Row | Input | Ma'aser | Extra | Required | AC |
|---|---|---:|---:|---:|---|
| C1 | DS-CHR-A, base 8,000.00 | 800.00 | 800.00 | 1,600.00 | FR-CHR-02#1 |
| C2 | DS-CHR-B, base 8,500.00 | 850.00 | 850.00 | 1,700.00 | FR-CHR-02#2 |
| C3 | DS-CHR-C3, base 1,234.56, extra 12.34 | 123.456000 | 152.344704 | 275.800704 | NFR-MONEY-01#3 |
| C4 | DS-CHR-C45 October: flagged income 1,000.00, flagged expenses 3,000.00, base -2,000.00 | -200.00 | -200.00 | -400.00 | FR-CHR-02#3 |
| C5 | DS-CHR-C45 November, base 500.00 | 50.00 | 50.00 | 100.00 | FR-CHR-02#1 |
| C6 | DS-CHR-C45 October and November as one period, base -1,500.00 | -150.00 | -150.00 | -300.00 (= -400.00 + 100.00) | NFR-MONEY-01#4 |
| R1 | DS-CHR-ROUND July, base 100.05 | 10.005 | 10.005 | 20.010 | FR-CHR-04#3 |
| R2 | DS-CHR-ROUND August (and September), base 100.03 | 10.003 | 10.003 | 20.006 | FR-CHR-03#4 |
| R3 | DS-CHR-ROUND August + September, base 200.06 | 20.006 | 20.006 | 40.012 (= 20.006 + 20.006 = 20% of 200.06) | FR-CHR-03#5 |
| N1 | DS-CHR-NEG August: flagged income 1,000.00, flagged expenses 1,600.00, base -600.00 | -60.00 | -60.00 | -120.00 | FR-CHR-02#3 |
| G1 | base 1,234,567.89 | 123,456.789 | 123,456.789 | 246,913.578 | FR-CHR-02 |
| G2 | base 0.30 (flagged income 0.10 + 0.20) | 0.03 | 0.03 | 0.06 | FR-CHR-02 |
| G3 | one thousand flagged income rows of 0.01, base 10.00 | 1.00 | 1.00 | 2.00 | FR-CHR-02 |
| G4 | base 0.01 | 0.001 (not 0.00) | 0.001 | 0.002 | FR-CHR-02 |

A search of the calculation code path for rounding calls finds none, apart from a display formatter whose output is never read back.

**TC-CHR-007** Donated and remaining  
Pri: P0 | Level: U | Req: FR-CHR-04#1, FR-CHR-04#2, FR-CHR-05#2, BR-03 | Data: DS-CHR-A, DS-CHR-B  
Anchor: FR-CHR-04, FR-CHR-05, BR-03.  
New failure: donated ignores a refund in the charity category, or an overpayment is clamped to 0.00.  
Expect:

| Row | Input | Required | Donated | Remaining | AC |
|---|---|---:|---:|---:|---|
| a | DS-CHR-A | 1,600.00 | 300.00 | 1,300.00 | FR-CHR-04#1 |
| b | DS-CHR-B (H06 donation 300.00, H11 refund 100.00 in the charity category) | 1,700.00 | 200.00 (300.00 - 100.00) | 1,500.00 | FR-CHR-05#2 |
| c | DS-CHR-A + a further donation of 2,000.00 in May | 1,600.00 | 2,300.00 | -700.00 (overpaid 700.00; not clamped) | FR-CHR-04#2 |

The words "overpaid" and the negative sign on screen are proven by the charity journey (D-092; until then TC-CHR-020).

**TC-CHR-010** Charity invariants (property test)  
Pri: P0 | Level: U | Req: FR-CHR-04#3, FR-CHR-08, FR-CHR-10, FR-CHR-10#1, NFR-MONEY-01#4, D-016 | Data: generated ledgers (fast-check, recorded seed); pinned rows from DS-CHR-ROUND and DS-CORE  
Anchor: FR-CHR-04#3, FR-CHR-10#1, D-016.  
New failure: a period total drifts from the sum of its months, or the portions do not add up to the total.  
Expect, for any generated ledger and any extra percentage with at most two decimals:
1. ma'aser + extra = required exactly, wherever portions are returned; donated and remaining are single totals and are never split between portions (D-016).
2. required of any period = the sum of required of its months, exactly. Pinned: DS-CHR-ROUND July-September 60.022 (20.010 + 20.006 + 20.006, and 20% of the combined base 300.11); August-September 40.012; DS-CORE year 2026 6,880.00 = 1,456.00 + 1,824.00 + 2,000.00 + 1,600.00 + 0 for the other eight months, ma'aser 3,440.00 + extra 3,440.00.
3. the closing balance of any month = opening + sum over the months up to it of (required - donated), exactly; the month view and the year view agree at every month, and the end-of-December balance equals the year closing.

**TC-CHR-018** Carry-over and the first tracked period  
Pri: P0 | Level: U | Req: FR-CHR-10#1, FR-CHR-10#2, FR-CHR-10#5, FR-CHR-10#6, FR-CHR-02#3, FR-SET-06#1, D-073 | Data: DS-CHR-CARRY, DS-CHR-OVER, DS-CHR-C45, DS-CHR-A  
Anchor: FR-CHR-10 (PRD carry-over example), D-073.  
New failure: a balance is not carried, an overpayment does not reduce later periods, the opening balance is not added exactly once, or months before the first transaction accumulate.  
Expect:

| Row | Input | Expect | AC |
|---|---|---|---|
| a | DS-CHR-CARRY | 2025: required 1,600.00 (base 8,000.00), donated 1,000.00 (400.00 + 600.00), carried in 0.00, closing 600.00. 2026: required 1,000.00, donated 1,000.00, carried in 600.00, closing 600.00. Month closings 2025-03 1,200.00; 2025-09 600.00; 2026-02 600.00 (fixtures/README 3.3) | FR-CHR-10#1 |
| b | DS-CHR-OVER | April 2026: carried in 600.00, required 0.00, donated 1,500.00, closing -900.00; May 2026: carried in -900.00, required 1,000.00, donated 0.00, closing 100.00; year 2026: required 2,000.00, donated 2,500.00, carried in 600.00, closing 100.00; the next year starts at 100.00 | FR-CHR-10#2 |
| c | DS-CHR-CARRY with opening balance 250.00 | carried in to 2025 250.00; closing 2025 850.00; carried in to 2026 850.00; closing 2026 850.00; required and donated unchanged; opening back to 0 restores row a | FR-CHR-10#5, FR-SET-06#1 |
| d | DS-CHR-C45, opening 0, with the 300.00 donation of October | October required -400.00, balance -700.00; November required 100.00, balance -600.00; year 2026 required -300.00, donated 300.00, closing -600.00; the next year starts at -600.00 | FR-CHR-10#2, FR-CHR-02#3 |
| e | DS-CHR-NEG, opening 0; then a month with base 500.00 and no donation | end of August -120.00; next month +100.00, balance -20.00 | FR-CHR-02#3 |
| f | DS-CHR-A (May 2026) with opening 250.00 | first period May 2026: required 1,600.00, donated 300.00, balance 1,550.00; no earlier month appears or accumulates | FR-CHR-10#6 |
| g | row f plus one unflagged expense 40.00 dated 2026-02-20 | first period February 2026; balance 250.00 at the end of February, March and April; 1,550.00 at the end of May. Removing that row (undo of its batch) returns to row f. An effective date of 2026-03-01 on the earliest row changes nothing (original date). An internal-transfer or unflagged row counts as a transaction for this rule | FR-CHR-10#6 |

**TC-CHR-015** Charity periods follow the original date and the calendar year  
Pri: P0 | Level: U | Req: FR-CHR-08#2, FR-CHR-08#3, FR-DATE-06#1, FR-DATE-08#5, D-041, D-059 | Data: DS-DATE; imp-install2-m1..m3 classified into a flagged category  
Anchor: FR-CHR-08, D-041.  
New failure: a row lands in the wrong charity year, or the effective date moves it.  
Expect:

| Row | Input | Expect | AC |
|---|---|---|---|
| a | donations 2025-12-30 (500.00) and 2026-01-02 (300.00); rows dated 2025-12-31 and 2026-01-01 | 2025-12-31 is in 2025, 2026-01-01 in 2026; year 2025 donated 500.00, year 2026 donated 300.00 | FR-CHR-08#2 |
| b | E02: salary 6,000.00 dated 2025-12-31, effective 2026-01-01 | 2025: base 6,000.00, required 1,200.00 (600.00 + 600.00), donated 500.00, closing 700.00. January 2026: base 4,000.00, required 800.00, donated 300.00, carried in 700.00, closing 1,200.00. Same result for either date basis and after changing or clearing E02's effective date. Failure signature: 2025 required 0.00 and January 2026 required 2,000.00 | FR-CHR-08#3, FR-DATE-06#1 |
| c | the three installments of the 2026-01-10 purchase (effective February to April); a purchase dated 2026-12-20 whose last installment is billed in 2027 | all three count in January (base, or donated in the charity category); the December purchase counts wholly in 2026; no special case | FR-DATE-08#5 |

**TC-CHR-032** Extra percentage input: at most two decimals  
Pri: P1 | Level: U | Req: FR-CHR-03#6, FR-CHR-03#2 | Data: DS-CHR-A  
Anchor: FR-CHR-03#6, D-054. [maximum: QR-31]  
New failure: an invalid percentage is accepted, or a valid one is rejected.  
Expect:

| Input | Result |
|---|---|
| 0 | accepted; required 800.00 |
| 10 | accepted; required 1,600.00 |
| 100 | accepted |
| 12.5 | accepted; extra 1,000.00, required 1,800.00 |
| 12.34 | accepted; extra 987.20, required 1,787.20 |
| 12.345, -5, 101, "abc", empty | refused with a message; stored value unchanged |

## Persistence (integration)

**TC-CHR-039** The stored and returned figures equal the oracle digit for digit  
Pri: P0 | Level: I | Req: FR-CHR-02, FR-CHR-04, FR-CHR-04#1, FR-CHR-10, FR-CHR-10#1 | Data: DS-CORE, DS-CHR-ROUND, DS-LV1 N=5,000 (40% flagged income rows with random 2-decimal amounts, a donation every month)  
Anchor: FR-CHR-10, owner decision 2026-12-16 (no rounding).  
New failure: the database or the API layer rounds, converts through floating point, or the SQL aggregate differs from the domain function.  
Expect: for every month the stored and API-returned ma'aser, extra, required, donated and balance equal the exact-decimal oracle digit for digit, with zero drift between the monthly and yearly views. DS-CORE rows: closing balance end of January 1,156.00; February 2,680.00; March 4,180.00; April 5,780.00 (required 1,456.00 / 1,824.00 / 2,000.00 / 1,600.00 minus donated 300.00 / 300.00 / 500.00 / 0.00); year 2026 required 6,880.00, donated 1,100.00, remaining 5,780.00; the March bonus (original 2026-03-31, effective 2026-04-01) counts in March. A display precision or locale change leaves every stored value and later total unchanged.

**TC-CHR-030** Reclassification and flag changes move the figures at once  
Pri: P1 | Level: I | Req: FR-CHR-05#1, FR-CHR-01#1, FR-RUL-08#1 | Data: DS-CHR-A, DS-CORE  
Anchor: FR-CHR-05#1, FR-RUL-08#1.  
New failure: a stored flag or category change is not reflected, or a later rule change rewrites stored rows.  
Expect:

| Row | Action | Expect |
|---|---|---|
| a | DS-CHR-A: reclassify H05 (groceries 800.00) into Donations | donated 1,100.00, remaining 500.00 |
| b | then reclassify H06 (300.00) from Donations to Groceries | donated 800.00, remaining 800.00 |
| c | DS-CORE: set the flag of C05 (Courses 600.00, January) from 1 to 0 | January net flagged expenses 120.00, base 7,880.00, ma'aser 788.00, extra 788.00, required 1,576.00 (was 1,456.00); the row is manual |
| d | change the flag of the rule that set a stored row's flag | the stored row keeps its flag |
| e | DS-CORE: C02 (Alpha Market 420.50) -> Charity/Donations, then C06 (donation 300.00, January) -> Food/Groceries | both manual; January Groceries 310.25 (C07) + 300.00 = 610.25; Charity 420.50; January expenses unchanged 2,085.75; donated 420.50 (was 300.00); required unchanged 1,456.00; remaining 1,035.50 |

**TC-CHR-021** No action sets a balance, allocates donations or enters a donation  
Pri: P0 | Level: I | Req: FR-CHR-10#4, FR-CHR-06#1, FR-CHR-05, BR-03, D-016 | Data: action registry; DS-CHR-CARRY  
Anchor: FR-CHR-10#4, FR-CHR-06#1, D-016.  
New failure: a balance or donation can be changed outside the ledger, silently breaking the derived figures.  
Expect: the action registry (ADR 0011) has no action that sets a period or running balance, allocates donations between ma'aser and extra, or creates a donation outside the ledger; the only editable charity value is the opening charity balance. Editing a donation transaction and a flagged income transaction changes the derived balances accordingly. The opening balance defaults to 0.00, persists across sessions, takes effect without a restart and its change is audited (who, when, previous value) [QR-15 for the audit wording].

## Screens (end to end until the journeys of D-092 replace them)

**TC-CHR-012** Changing the extra percentage: preview, confirm, cancel  
Pri: P1 | Level: E | Req: FR-CHR-03#2, FR-CHR-03#3, FR-APR-09#1, FR-APR-09#2 | Data: DS-CORE (months Jan-Apr), extra 10 -> 5; DS-CHR-ROUND  
Anchor: FR-APR-09, FR-CHR-03#3.  
New failure: the preview differs from the result, or a cancel leaves a partial change.  
Steps: Settings: change extra to 5; read the preview; cancel (also: close the dialog, navigate away); repeat and confirm.  
Expect: preview per period (required before -> after): Jan 1,456.00 -> 1,092.00; Feb 1,824.00 -> 1,368.00; Mar 2,000.00 -> 1,500.00; Apr 1,600.00 -> 1,200.00; other months 0.00 -> 0.00 or not listed; year 2026 6,880.00 -> 5,160.00; on DS-CHR-ROUND July 20.010 -> 15.0075. Cancel: setting still 10, all figures unchanged, no change audited, no partial recomputation. Confirm: all periods recompute; January ma'aser 728.00, extra 364.00, required 1,092.00; running balance at the end of April 5,160.00 - 1,100.00 = 4,060.00 (was 5,780.00); no per-period setting exists.

**TC-CHR-020** Charity widget and drill-down show the period figures  
Pri: P1 | Level: E | Req: FR-CHR-08, FR-CHR-08#1, FR-CHR-09#1, FR-CHR-10#3, FR-CHR-04, FR-CHR-04#2, FR-DASH-07 | Data: DS-CORE (clock 2026-12-15), DS-CHR-A, DS-CHR-B, DS-CHR-OVER, DS-CHR-ROUND  
Anchor: FR-CHR-08#1, FR-CHR-09#1, FR-CHR-10#3.  
New failure: the screen shows a figure for another period than labelled, or a drill-down list does not add up to the figure.  
Expect: the charity view opens on the calendar year 2026 (required 6,880.00, donated 1,100.00); the month view of March shows required 2,000.00 (ma'aser 1,000.00 + extra 1,000.00), donated 500.00, remaining for the period 1,500.00, carried in 2,680.00, running balance 4,180.00; June (no rows) shows required 0.00, donated 0.00 and carried balance 5,780.00; switching period changes required and donated together. DS-CHR-OVER April 2026: required 0.00, donated 1,500.00, period remaining -1,500.00, carried in 600.00, running balance -900.00 shown negative as overpaid, each labelled; year view carried in 600.00, closing 100.00. Drill-down: DS-CHR-A base income H01 10,000.00; base expenses H02 1,500.00 + H03 500.00 = 2,000.00; donated H06 300.00. DS-CHR-B base expenses H02, H03 and refund H10 (-500.00) = 1,500.00; donated H06 300.00 and refund H11 -100.00 = 200.00. Internal-transfer rows H07-H09 appear in no list. DS-CHR-ROUND: August shows required 20.006 and August-September 40.012 (no hidden fraction).

**TC-CHR-035** Charity widget on a custom dashboard range and under filters  
Pri: P1 | Level: E | Req: FR-DASH-07#1, FR-DASH-07#2, FR-DASH-07#3, FR-CHR-08, FR-CHR-02, FR-DASH-07 | Data: DS-CORE; ranges 2026-03-05..2026-03-20, 2026-01-15..2026-02-15, 2026-02-01..2026-03-31; filter provider = Cal [PROPOSED: QR-10; a range across several calendar years is open: Q-043; the label rule is firm]  
Anchor: FR-DASH-07, owner decision OQ-8.  
New failure: the widget follows the custom range or the filters instead of the whole month or year.  
Expect: a range inside one month shows that month (March: required 2,000.00, donated 500.00, remaining 1,500.00, carried in 2,680.00); a range across months of one year shows the calendar year 2026 (required 6,880.00, donated 1,100.00, carried in 0.00, closing 5,780.00); a range across two years shows the later year [PROPOSED] or each year touched (the design states which); the widget always labels the period used ("March 2026" / "year 2026"); with filter provider = Cal the figures are still those of the whole ledger (March 2,000.00 / 500.00) and the widget states that filters do not apply; the dashboard totals still follow the range and filters.

## Conditional

**TC-CHR-031** Charity category rows carry no flag  
Pri: P1 | Level: I | Req: FR-CHR-05, BR-03 | Data: DS-CHR-A [PROPOSED: QR-11]  
Anchor: BR-03, QR-11.  
New failure: a flag on a donation row changes the base.  
Steps: create a rule targeting the charity category with flag 1; manually set flag 1 on a donation row.  
Expect: either refused with a message, or stored with no effect on the base (base stays 8,000.00); the owner decides which and the case asserts that decision.

## Absorbed IDs (D-091)

Retired IDs are never reused. A reference to an old ID means the row named here.

| Old | Absorbed into | Note |
|---|---|---|
| TC-CHR-002 | TC-CHR-001 | row b |
| TC-CHR-003 | TC-CHR-001, TC-CHR-030 | row c; stored flag kept: TC-CHR-030 row d |
| TC-CHR-004 | TC-CHR-001 | row d |
| TC-CHR-005 | TC-CHR-001 | row e |
| TC-CHR-006 | TC-CHR-001 | row f |
| TC-CHR-008 | TC-CHR-007 | rows a, b |
| TC-CHR-009 | TC-CHR-007 | row c; on screen TC-CHR-020 |
| TC-CHR-011 | TC-CHR-021 | registry check |
| TC-CHR-013 | TC-CHR-012 | cancel path |
| TC-CHR-014 | TC-CHR-020 | default period |
| TC-CHR-016 | TC-CHR-015 | row b |
| TC-CHR-017 | TC-CHR-020 | drill-down |
| TC-CHR-019 | TC-CHR-018 | row b |
| TC-CHR-022 | TC-CHR-018 | row c; persistence TC-CHR-021 |
| TC-CHR-023 | TC-CHR-021 | opening balance setting |
| TC-CHR-025 | TC-CHR-010 | invariant 2 |
| TC-CHR-026 | TC-CHR-010, TC-CHR-039 | invariant 3; database drift |
| TC-CHR-027 | TC-CHR-024, TC-CHR-018 | row N1; row e |
| TC-CHR-028 | TC-CHR-001 | row g |
| TC-CHR-029 | TC-CHR-021 | registry check |
| TC-CHR-033 | TC-CHR-039 | DS-CORE rows |
| TC-CHR-034 | TC-CHR-024 | rows G1 to G4 |
| TC-CHR-036 | TC-CHR-035 | filter part |
| TC-CHR-037 | TC-CHR-010 | invariant 2 |
| TC-CHR-038 | TC-CHR-030 | row c |
| TC-CHR-040 | TC-CHR-024 | rows C1 to C6 |
| TC-CHR-041 | TC-CHR-024 | rows R2, R3; on screen TC-CHR-020 |
| TC-CHR-042 | TC-CHR-018 | row d |
| TC-CHR-043 | TC-CHR-018 | rows f, g |

Also absorbed from other areas: TC-DASH-020 (charity widget) into TC-CHR-020; TC-MONEY-003 into TC-CHR-024; TC-MONEY-004 into TC-CHR-010 and TC-CHR-039; TC-RUL-023 into TC-CHR-030 (row e); TC-DATE-017 and TC-DATE-026 into TC-CHR-015 (rows b, c); TC-APR-020 into TC-CHR-012.

## Changelog

- 2026-12-15: Initial draft (QA lead).
- 2026-12-16: Owner decisions applied (exact arithmetic, no rounding).
- 2026-12-17: Round 4: TC-CHR-043 (D-073).
- 2026-12-17: Consolidation pass (D-089 to D-091): 43 case IDs to 15; vector tables, one level per case, priorities re-rated; absorbed IDs listed above.
- 2026-12-17: TC-CHR-020 absorbs the dashboard charity widget (TC-DASH-020) and the empty-month carried balance (TC-DASH-031).
