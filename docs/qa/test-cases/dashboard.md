# Test cases: dashboard, charts, cash-flow view (TC-DASH)

Status: draft
Date: 2026-12-17
Owner: QA lead

Reference numbers: `../fixtures/README.md` section 2 (DS-CORE). Default basis original, extra 10, ledger seeded unapproved.

**Lean format (D-089 to D-091).** Consolidated from 34 to 13 case IDs. Totals are proven at integration level (server plus real database) against the independent exact-decimal oracle; the screen is proven by the end-to-end journeys (D-092). Until the journeys exist, the screen-only behaviors keep their end-to-end cases here (TC-DASH-021, 028, 029). The charity widget is in TC-CHR-020. Absorbed IDs are listed at the end and are never reused.

## Totals (integration)

**TC-DASH-001** Totals per period, category and basis  
Pri: P0 | Level: I | Req: FR-DASH-01, FR-DASH-01#1, FR-DASH-02, FR-DASH-08, FR-DASH-10#1, FR-DASH-10#2, FR-DATE-04#1, FR-DATE-04#3, FR-IMP-08#2, FR-CAT-04#1, BR-08, BR-18, BR-19 | Data: DS-CORE  
Anchor: FR-DASH-01, FR-DATE-04, BR-18, BR-19.  
New failure: a total counts an internal transfer or a refund as income, loses a row at a period edge, or ignores the date basis.  
Expect (income / expenses / net, or the figure named):

| Row | Period, basis | Expect | Failure signature | AC |
|---|---|---|---|---|
| a | 2026-01, original | income 11,000.00 (Work 8,000.00; Rental 3,000.00); expenses 2,085.75: Food 730.75, Transport 250.00, Health 85.00, Education 600.00, Charity 300.00, Work costs 120.00; net 8,914.25; no Transfers row | expenses 3,271.50 (C08 card bill 1,185.75 double counted) | FR-DASH-01, FR-CAT-04#1 |
| b | 2026-02, original (C15 refund Pharmacy 35.00, C20 flagged refund Tools 20.00, C21 transfer 1,000.00) | Health -35.00; Work costs -20.00; expenses 1,580.40 (515.40 + 180.00 + 240.00 - 35.00 + 300.00 + 400.00 - 20.00); income 12,500.00 | income 12,555.00 or expenses 1,635.40 | FR-DASH-01#1, FR-IMP-08#2 |
| c | 2026-01-15..2026-02-15, original | income 11,000.00 (C10 3,000.00 + C11 8,000.00); expenses 1,630.65 (300.00 + 310.25 + 120.00 + 515.40 + 180.00 + 240.00 - 35.00); net 9,369.35; C08 excluded | - | FR-DASH-02 |
| d | year 2026, original | income 44,500.00; expenses 5,643.15; net 38,856.85 | - | FR-DASH-02 |
| e | 2026-03 and 2026-04, original vs effective (C27 original 2026-03-31, effective 2026-04-01) | March income 13,000.00 vs 11,000.00; April 8,000.00 vs 10,000.00 | same under both bases | FR-DATE-04#1, FR-DASH-08 |
| f | 2026-03-01..2026-04-30, both bases | income 21,000.00 and expenses 1,977.00 under both | different totals | FR-DATE-04#3 |
| g | cash-flow totals (effective basis by default) | March income 11,000.00, net 9,673.00; April income 10,000.00, net 9,350.00; original basis: March 13,000.00 / 11,673.00, April 8,000.00 / 7,350.00; February expenses 1,580.40 (C21 absent; C15, C20 netted); January 2,085.75 (C08 absent); no forecast or future month | - | FR-DASH-10#1, FR-DASH-10#2 |
| h | 2026-06 (empty) | all totals 0.00, unclassified 0 / 0.00, no error | error or missing figures | FR-DASH-02 |

**TC-DASH-005** Every total equals the sum of its listed rows (oracle property)  
Pri: P0 | Level: I | Req: FR-DASH-01, FR-DASH-01#2, FR-XC-02#1 | Data: DS-CORE, DS-LV1 N=5,000; generated small amounts  
Anchor: FR-DASH-01#2, FR-XC-02#1.  
New failure: an aggregate differs from the rows it lists, or binary floating point changes a cent.  
Expect: for every category, parent, month and grand total, the returned total equals an independent exact-decimal sum of the listed rows (refunds negative, internal transfers excluded): zero differences. Pinned rows: drill-down Food -> Groceries for 2026-01 lists C02 (2026-01-05, 420.50) and C07 (2026-01-20, 310.25) = 730.75; 10 expenses of 0.10 on one day = 1.00; 3 x 0.1 + 0.2 = 0.50; one thousand rows of 0.01 = 10.00 (never 0.99999... or 1.00000...01).

**TC-DASH-007** Period edges include each row exactly once  
Pri: P0 | Level: I | Req: FR-DASH-02#1, FR-IMP-08 | Data: DS-BOUND; `imp-year-boundary.csv` imported as a Cal-style file  
Anchor: FR-DASH-02#1.  
New failure: a row on a period edge is lost or counted twice.  
Expect:

| Range | Expect |
|---|---|
| 2026-03-01..2026-03-31 | 500.00 (200.00 + 300.00) |
| 2026-02-28..2026-03-01 | 300.00 (100.00 + 200.00) |
| 2026-03-01..2026-03-15 and 2026-03-16..2026-03-31 | 200.00 and 300.00, sum 500.00 |
| whole year (DS-BOUND) | 1,000.00 |
| 2026-03-01..2026-03-01 | 200.00 (B02 only) |
| 2026-03-31..2026-03-31 | 300.00 (B03 only) |
| 2026-04-01..2026-03-31 (end before start) | rejected with a clear message or empty; never an error and never the whole ledger |
| year 2025 / year 2026 (year-boundary file) | 300.00 (100.00 + 200.00) / 700.00 (300.00 + 400.00) |
| 2025-12-31..2026-01-01 | 500.00 (200.00 + 300.00), two rows |
| a row dated 2027-06-01 and one dated 1999-01-01 | stored, in their own year views, not in the current period; charity uses their original date |

**TC-DASH-010** Filters, alone and combined  
Pri: P1 | Level: I | Req: FR-DASH-03, FR-DASH-03#1, FR-XC-01, FR-XC-01#2, FR-CAT-04#1 | Data: DS-CORE  
Anchor: FR-DASH-03.  
New failure: a filter drops or adds rows, combines with OR, or clearing leaves a filter applied.  
Expect (period Jan-Apr unless stated; row count and total):

| Filter | Expect |
|---|---|
| provider = Cal (year 2026) | net expenses 3,943.15 (1,185.75 + 1,280.40 + 827.00 + 650.00), income 0.00 |
| provider = Poalei | income 9,000.00, expenses 0.00 |
| provider = Discount | income 35,500.00 (8,000.00 x 4 + 1,500.00 + 2,000.00), expenses 1,700.00 (C05 600.00 + C06 300.00 + C16 300.00 + C25 500.00); the three providers add up to 44,500.00 and 5,643.15 |
| category = Groceries | 6 rows, 2,396.15 |
| category = Internal transfer, January / February | C08 only / C21 only (visible in the ledger, absent from totals) |
| type = income | 9 rows, 44,500.00 |
| type = expense | 24 rows (includes 2 refunds and 2 internal transfers) |
| flag = yes | 10 rows (C01, C05, C09, C11, C18, C19, C20, C22, C27, C31), income 35,500.00, net expense 1,100.00 |
| status = unclassified / manual / classified | 2 rows (C28, C29) 227.00 / 1 row (C33) / 31 rows [status values overlap: QR-21] |
| text "market" and "MARKET" | the same 5 rows (C02, C07, C12, C23, C32), 2,196.15 [case-insensitive substring; QR-21] |
| text "alpha  market" (two spaces) | the same result as the same text against a description stored with two spaces (consistent, documented) |
| provider = Cal AND flag = yes | 3 rows (C09 120.00, C19 400.00, C20 -20.00), net 500.00 |
| ... AND category = Courses | 1 row (C19 400.00) |
| clear all | 33 rows; totals as TC-DASH-001 row d |

**TC-DASH-014** Sort order is locale-aware and deterministic  
Pri: P1 | Level: I | Req: FR-DASH-04, FR-DASH-08 | Data: DS-CORE  
Anchor: FR-DASH-04, QR-22.  
New failure: a code-point sort, an unstable tie order, or a date sort that ignores the basis.  
Expect (period Jan-Apr): date ascending first C01 (2026-01-03), last C33 (2026-04-15), descending reverses; amount (stored positive amount) ascending 20.00 (C20), 35.00 (C15), 40.00 (C24), 60.00 (C30), 77.00 (C28); description: "Alpha Market" rows, then "Beta Fuel", then "bit payment Mu" before "bit transfer Lambda", before "Card bill Cal Jan" (a code-point sort would put the lower-case "bit" rows after "Zeta Tools"); repeating a sort gives the same order. Under the effective basis C27 sorts between C26 (2026-03-20) and C31 (2026-04-02). Every column being sortable and filterable is the column-registry test (TC-XC).

**TC-DASH-015** Grouping and the month-by-category matrix add up  
Pri: P0 | Level: I | Req: FR-DASH-04#1, FR-DASH-05, FR-DASH-01, FR-DASH-08 | Data: DS-CORE  
Anchor: FR-DASH-04#1, FR-DASH-05.  
New failure: subtotals do not add up to the total, or the matrix differs from the reference.  
Expect: by month net 8,914.25; 10,919.60; 11,673.00; 7,350.00 (sum 38,856.85). By provider Discount 33,800.00; Cal -3,943.15; Poalei 9,000.00 (sum 38,856.85). By parent category as fixtures/README 2.3. With filter flag = yes the subtotals add up to 34,400.00 (35,500.00 - 1,100.00). Matrix 2026 (original): every cell as fixtures/README 2.3 (Groceries 730.75 / 515.40 / 500.00 / 650.00; Pharmacy 85.00 / -35.00 / 60.00 / 0.00; Salary 8,000.00 / 8,000.00 / 10,000.00 / 8,000.00); row totals 2,396.15 and 34,000.00; no Internal transfer row; column totals equal TC-DASH-001. Under the effective basis C27 is in the April group (April income 10,000.00). [mixed income/expense totals: QR-21]

**TC-DASH-018** Unclassified indicator and classification changes move totals at once  
Pri: P1 | Level: I | Req: FR-DASH-06#1, FR-RUL-06#1, FR-RUL-08#1, D-006 | Data: DS-CORE  
Anchor: FR-DASH-06#1, FR-RUL-08#1.  
New failure: the indicator disagrees with the work queue, or a reclassification is not reflected.  
Expect (each row starts from DS-CORE):

| Row | Action | Expect |
|---|---|---|
| a | period 2026-03 | indicator 2 / 227.00 (C28 77.00 + C29 150.00); the queue lists C29 (03-19) then C28 (03-18) |
| b | period 2026-01 | 0 / 0.00 |
| c | Jan-Apr | 2 / 227.00; C33 (manual, Groceries) not counted |
| d | assign C28 to Food/Groceries | 1 / 150.00; Groceries March 577.00 (500.00 + 77.00); Unclassified March 150.00; queue count 1 |
| e | reclassify C23 (March, 500.00) from Groceries to Eating out | Groceries March 0.00, Eating out 500.00, March expenses unchanged 1,327.00, charity unchanged; C23 source "manual" |

**TC-DASH-024** Chart data equals the table numbers  
Pri: P1 | Level: I | Req: FR-DASH-09, FR-DASH-09#1, FR-DASH-09#2 | Data: DS-CORE  
Anchor: FR-DASH-09#1, FR-DASH-09#2.  
New failure: a chart series is computed apart from the table and drifts, or ignores the filters.  
Expect (period Jan-Apr):

| Row | Chart, filter | Expect |
|---|---|---|
| a | (a) expenses by parent | Charity 1,100.00; Education 1,000.00; Food 2,576.15; Health 110.00; Transport 530.00; Unclassified 227.00; Work costs 100.00; total 5,643.15; no Transfers slice |
| b | (b) per month, original | Jan 11,000.00 / 2,085.75 / 8,914.25; Feb 12,500.00 / 1,580.40 / 10,919.60; Mar 13,000.00 / 1,327.00 / 11,673.00; Apr 8,000.00 / 650.00 / 7,350.00 |
| c | (b) per month, effective | Mar 11,000.00 / 1,327.00 / 9,673.00; Apr 10,000.00 / 650.00 / 9,350.00 |
| d | (a), provider = Cal | Food 2,576.15; Transport 530.00; Health 110.00; Education 400.00; Work costs 100.00; Unclassified 227.00; total 3,943.15; no Charity |
| e | (b), provider = Cal | income 0.00 each month; expenses Jan 1,185.75, Feb 1,280.40, Mar 827.00, Apr 650.00 |
| f | (c) charity, any basis or filter | required 1,456.00 / 1,824.00 / 2,000.00 / 1,600.00; donated 300.00 / 300.00 / 500.00 / 0.00; running balance 1,156.00 / 2,680.00 / 4,180.00 / 5,780.00 |

## Screens (end to end until the journeys of D-092 replace them)

**TC-DASH-021** The date basis is visible in every dated view  
Pri: P1 | Level: E | Req: FR-DASH-08#1, FR-DATE-04#2 | Data: DS-CORE  
Anchor: FR-DASH-08#1.  
New failure: a view applies a basis without saying which.  
Steps: for every view of the view registry with a date filter, date sort or month grouping (generated list; the rules list has none): visit it and switch basis to effective.  
Expect: each such view offers the basis selector (original, effective) and shows the active basis as text next to the period selector ("original date" / "effective date") in every view with a date filter, sort or month grouping; under effective C27 shows both dates (31 March original, 1 April effective, text marker); the charity widget states it always uses the original date (D-041) and offers no selector [QR-10].

**TC-DASH-028** Charts: exact values on hover and focus, and a text equivalent  
Pri: P1 | Level: E | Req: FR-DASH-09#3 | Data: DS-CORE  
Anchor: FR-DASH-09#3.  
New failure: a value is reachable only by mouse, or the text equivalent differs from the chart.  
Expect: hover and keyboard focus show the exact value (Food 2,576.15); each chart has a table equivalent with the numbers of TC-DASH-024; series are distinguished without color (labels or patterns); the accessibility scan reports no violation on these views; a negative total (February Health -35.00) shows a visible minus in the chart and the table.

**TC-DASH-029** Cash-flow view defaults to the effective basis, per view  
Pri: P1 | Level: E | Req: FR-DASH-10#1, FR-DASH-10#2, FR-DATE-04, D-026 | Data: DS-CORE  
Anchor: FR-DASH-10#1, D-026.  
New failure: the cash-flow view opens on the wrong basis, or its choice leaks into the dashboard.  
Steps: 1. Open the cash-flow view. 2. Switch to original. 3. Leave and return in the same session. 4. Open the main dashboard.  
Expect: (1) the effective basis with the figures of TC-DASH-001 row g; (2) the original figures; (3) the choice is remembered for this view in the session; (4) the dashboard is still on "original" (defaults are per view: original everywhere except the cash-flow view); no forecast is shown; after logging out and in the defaults apply again (or the documented persisted choice, [QR-23] what "session" means).

## Manual and conditional

**TC-DASH-017** Matrix against the legacy sheet  
Pri: P1 | Level: M | Req: FR-DASH-05#1 | Data: DS-LEGACY, then the owner's real sheet  
Anchor: FR-DASH-05#1.  
New failure: the matrix disagrees with the sheet the owner trusts.  
Pre: migration done (TC-MIG-005).  
Expect: see TC-MIG-005 and acceptance-plan.md section 5 step A6 (gated at M8). [QR-08]

**TC-DASH-026** Chart (c) ignores the date basis and the filters  
Pri: P1 | Level: I | Req: FR-DASH-09, FR-CHR-10 | Data: DS-CORE [PROPOSED: QR-10; contradicts the literal wording of FR-DASH-09#1/#2, so the PRD must say which wins]  
Anchor: QR-10.  
New failure: chart (c) changes with the basis or a provider filter.  
Expect: switching to the effective basis, or filtering by provider, leaves chart (c) at the values of TC-DASH-024 row f.

## Absorbed IDs (D-091)

Retired IDs are never reused. A reference to an old ID means the row named here.

| Old | Absorbed into | Note |
|---|---|---|
| TC-DASH-002 | TC-DASH-005 | pinned drill-down row |
| TC-DASH-003 | TC-DASH-001 | row b |
| TC-DASH-004 | TC-DASH-001, TC-DASH-010 | row a; internal-transfer filter row |
| TC-DASH-006 | TC-DASH-001 | rows a, c, d |
| TC-DASH-008 | TC-DASH-007 | one-day ranges |
| TC-DASH-009 | TC-DASH-007 | year-boundary rows |
| TC-DASH-011 | TC-DASH-010 | |
| TC-DASH-012 | TC-DASH-010 | text rows |
| TC-DASH-013 | TC-DASH-010 | AND and clear rows |
| TC-DASH-016 | TC-DASH-015 | matrix |
| TC-DASH-019 | TC-DASH-018 | row d |
| TC-DASH-020 | TC-CHR-020 | charity widget |
| TC-DASH-022 | TC-DASH-001, TC-DASH-014, TC-DASH-015, TC-DASH-021 | row e; sort; group; both dates shown |
| TC-DASH-023 | TC-DASH-001 | row f |
| TC-DASH-025 | TC-DASH-024 | rows b, c |
| TC-DASH-027 | TC-DASH-024 | rows d, e |
| TC-DASH-030 | TC-DASH-001, TC-DASH-029 | row g |
| TC-DASH-031 | TC-DASH-001 | row h; empty charts state in the journeys |
| TC-DASH-032 | TC-DASH-001, TC-DASH-028 | row b; visible minus |
| TC-DASH-033 | TC-DASH-018 | row e |
| TC-DASH-034 | TC-DASH-005 | pinned small-amount rows |

Also absorbed from other areas: TC-DATE-011 into TC-DASH-021; TC-DATE-013 into TC-DASH-029.

## Changelog

- 2026-12-15: Initial draft (QA lead).
- 2026-12-17: Consolidation pass (D-089 to D-091): 34 case IDs to 13; vector tables, one level per case, priorities re-rated; charity widget moved to TC-CHR-020; absorbed IDs listed above.
