# Test cases: dashboard, charts, cash-flow view (TC-DASH)

Status: draft
Date: 2026-12-15
Owner: QA lead

Reference numbers: `../fixtures/README.md` section 2 (DS-CORE). Default basis original, extra 10, ledger seeded unapproved.

**TC-DASH-001** Totals by parent category for a month  
Pri: P0 | Level: E+I | Req: FR-DASH-01 | Data: DS-CORE  
Pre: DS-CORE loaded. Period = 2026-01-01..2026-01-31.  
Steps: 1. Open the dashboard. 2. Read income, expenses, net and the per-parent breakdown.  
Expect: Income 11,000.00 (Work 8,000.00; Rental 3,000.00). Expenses 2,085.75: Food 730.75, Transport 250.00, Health 85.00, Education 600.00, Charity 300.00, Work costs 120.00. Net 8,914.25. No "Transfers" row and no 1,185.75 anywhere in the totals.

**TC-DASH-002** Drill-down parent -> sub -> transactions  
Pri: P1 | Level: E | Req: FR-DASH-01 | Data: DS-CORE  
Pre: as TC-DASH-001.  
Steps: 1. Open Food. 2. Open Groceries.  
Expect: Food shows sub Groceries 730.75. Groceries lists C02 (2026-01-05, 420.50) and C07 (2026-01-20, 310.25), summing to 730.75.

**TC-DASH-003** Refund reduces its category and is not income  
Pri: P0 | Level: E+I | Req: FR-DASH-01#1, FR-IMP-08#2, BR-19 | Data: DS-CORE  
Pre: Period = 2026-02. C15 (refund, Pharmacy, 35.00) and C20 (flagged refund, Tools, 20.00).  
Steps: 1. Read category totals and income for February.  
Expect: Health = -35.00 (Pharmacy -35.00); Work costs = -20.00 (Tools -20.00). Expenses total 1,580.40 (515.40 + 180.00 + 240.00 - 35.00 + 300.00 + 400.00 - 20.00). Income total 12,500.00: it does not contain 35.00 or 20.00. A failing implementation shows income 12,555.00 or expenses 1,635.40.

**TC-DASH-004** Internal transfers excluded from totals but visible in the ledger  
Pri: P0 | Level: E+I | Req: FR-CAT-04#1, BR-08, BR-18 | Data: DS-CORE  
Pre: Period = 2026-01. C08 card bill 1,185.75 equals the sum of the January itemized Cal rows C02 + C03 + C04 + C07 + C09.  
Steps: 1. Read January expenses. 2. Open the ledger list for January and filter category = Internal transfer. 3. Repeat for February (C21 1,000.00).  
Expect: January expenses 2,085.75 (counting only itemized rows; the signature of double counting would be 3,271.50). The filtered list shows C08 only; February shows C21 only. Both rows are visible and filterable in the ledger and absent from category totals, charts and charity base.

**TC-DASH-005** Property: category totals equal the sum of listed transactions  
Pri: P0 | Level: I | Req: FR-DASH-01#2, FR-XC-02#1 | Data: DS-CORE, DS-LV1 N=5,000  
Steps: 1. For every category and every month, compare the dashboard total with an independent sum of the listed rows (refunds negative, internal transfers excluded). 2. Repeat on every parent and on grand totals.  
Expect: Zero differences, exact to the cent (decimal arithmetic in the oracle).

**TC-DASH-006** Period selection: month, custom range, whole year  
Pri: P1 | Level: E | Req: FR-DASH-02 | Data: DS-CORE  
Steps: 1. Select month 2026-01. 2. Select custom range 2026-01-15..2026-02-15. 3. Select whole year 2026.  
Expect: (1) as TC-DASH-001. (2) rows dated 01-15..02-15 only: income 11,000.00 (C10 3,000.00 + C11 8,000.00), expenses 1,630.65 (300.00 + 310.25 + 120.00 + 515.40 + 180.00 + 240.00 - 35.00), net 9,369.35; C08 excluded. (3) income 44,500.00, expenses 5,643.15, net 38,856.85. The view updates without reload.

**TC-DASH-007** Boundary dates included exactly once  
Pri: P0 | Level: I+E | Req: FR-DASH-02#1 | Data: DS-BOUND  
Steps: 1. Range 2026-03-01..2026-03-31. 2. Range 2026-02-28..2026-03-01. 3. Ranges 2026-03-01..2026-03-15 and 2026-03-16..2026-03-31. 4. Whole year.  
Expect: (1) 500.00 (200.00 + 300.00). (2) 300.00 (100.00 + 200.00). (3) 200.00 and 300.00, sum 500.00: no row counted twice, none lost. (4) 1,000.00.

**TC-DASH-008** Period is inclusive at both ends for one-day ranges  
Pri: P1 | Level: I | Req: FR-DASH-02#1 | Data: DS-BOUND  
Steps: 1. Range 2026-03-01..2026-03-01. 2. Range 2026-03-31..2026-03-31. 3. Range 2026-04-01..2026-03-31 (end before start).  
Expect: (1) 200.00 (B02 only). (2) 300.00 (B03 only). (3) rejected with a clear message or shown as empty; never an error page and never the whole ledger.

**TC-DASH-009** Year boundary  
Pri: P0 | Level: E | Req: FR-DASH-02#1 | Data: `imp-year-boundary.csv` imported as a Cal-style file  
Steps: 1. Whole year 2025. 2. Whole year 2026. 3. Range 2025-12-31..2026-01-01.  
Expect: 2025 = 300.00 (100.00 + 200.00); 2026 = 700.00 (300.00 + 400.00); range = 500.00 (200.00 + 300.00), two rows.

**TC-DASH-010** Filter by provider/account  
Pri: P1 | Level: E | Req: FR-DASH-03 | Data: DS-CORE  
Steps: 1. Whole year 2026. 2. Filter provider = Cal.  
Expect: Cal: net expenses 3,943.15, income 0.00 (1,185.75 + 1,280.40 + 827.00 + 650.00). Poalei: income 9,000.00, expenses 0.00. Discount: income 35,500.00 (8,000.00 x 4 + 1,500.00 + 2,000.00), expenses 1,700.00 (C05 600.00 + C06 300.00 + C16 300.00 + C25 500.00; internal transfers excluded). The three providers add up to income 44,500.00 and expenses 5,643.15.

**TC-DASH-011** Filter by category, type, ma'aser flag, classification status  
Pri: P1 | Level: E | Req: FR-DASH-03, FR-XC-01 | Data: DS-CORE  
Steps: Period Jan-Apr; apply each filter alone and read row count and total.  
Expect: category Groceries: 6 rows, 2,396.15. type = income: 9 rows, 44,500.00. type = expense: 24 rows (includes 2 refunds and 2 internal transfers in the list). flag = yes: 10 rows (C01, C05, C09, C11, C18, C19, C20, C22, C27, C31), income 35,500.00, net expense 1,100.00. status = unclassified: 2 rows (C28, C29), 227.00. status = manual: 1 row (C33). status = classified: 31 rows. [status values overlap: see QR-21]

**TC-DASH-012** Filter by text in description  
Pri: P2 | Level: E | Req: FR-DASH-03 | Data: DS-CORE  
Steps: 1. Text "market". 2. Text "MARKET". 3. Text "alpha  market" (two spaces).  
Expect: (1)(2) the same 5 rows (C02, C07, C12, C23, C32), 2,196.15 [case-insensitive substring; confirm with QR-21]. (3) 0 rows or 5 rows according to the whitespace rule; the result must equal what the same text gives when the description is stored with two spaces (consistent, documented behavior).

**TC-DASH-013** Filters combine with AND; clear restores  
Pri: P1 | Level: E | Req: FR-DASH-03#1, FR-XC-01#2 | Data: DS-CORE  
Steps: 1. Period Jan-Apr. 2. provider = Cal AND flag = yes. 3. Add category = Courses. 4. Clear all filters.  
Expect: (2) 3 rows (C09 120.00, C19 400.00, C20 -20.00), net 500.00. (3) 1 row (C19 400.00). (4) full period view: 33 rows listed, totals as TC-DASH-006(3).

**TC-DASH-014** Sort by date, amount, category, description  
Pri: P1 | Level: E | Req: FR-DASH-04 | Data: DS-CORE  
Steps: Period Jan-Apr; sort each column ascending then descending.  
Expect: date asc: first C01 (2026-01-03), last C33 (2026-04-15); desc reverses. Amount (stored positive amount) asc: 20.00 (C20), 35.00 (C15), 40.00 (C24), 60.00 (C30), 77.00 (C28). Description sort is case-insensitive and locale-aware: "Alpha Market" rows first, then "Beta Fuel", then "bit payment Mu" (lower-case b) before "bit transfer Lambda", before "Card bill Cal Jan" (a code-point sort would place the lower-case "bit" rows after "Zeta Tools"). Repeating the same sort gives the same row order every time (deterministic tie-break, QR-22).

**TC-DASH-015** Group by category, provider, month; subtotals add up  
Pri: P0 | Level: E+I | Req: FR-DASH-04#1 | Data: DS-CORE  
Steps: Period Jan-Apr; group by month, by provider, by category.  
Expect: by month net: 8,914.25; 10,919.60; 11,673.00; 7,350.00 (sum 38,856.85). By provider: Discount 33,800.00; Cal -3,943.15; Poalei 9,000.00 (sum 38,856.85). By parent category subtotals equal the table in fixtures/README 2.3. In each grouping the subtotals add up to the overall total of the filtered set; with filter flag = yes the same holds for the filtered total (35,500.00 - 1,100.00 = 34,400.00). [mixed income/expense totals: QR-21]

**TC-DASH-016** Month-by-category matrix  
Pri: P0 | Level: E+I | Req: FR-DASH-05, FR-DASH-01 | Data: DS-CORE  
Steps: Open the matrix for 2026 (basis original).  
Expect: Every cell equals the matrix of fixtures/README 2.3 (for example Groceries 730.75 / 515.40 / 500.00 / 650.00; Pharmacy 85.00 / -35.00 / 60.00 / 0.00; Salary 8,000.00 / 8,000.00 / 10,000.00 / 8,000.00); row totals 2,396.15 and 34,000.00; Internal transfer has no row. Column totals equal TC-DASH-006 monthly figures.

**TC-DASH-017** Matrix against the legacy sheet  
Pri: P0 | Level: M | Req: FR-DASH-05#1 | Data: DS-LEGACY, then the owner's real sheet  
Pre: Migration done (see TC-MIG-005).  
Expect: See TC-MIG-014 (this AC is gated at M8). [QR-08]

**TC-DASH-018** Unclassified indicator and link to the work queue  
Pri: P0 | Level: E | Req: FR-DASH-06#1, FR-RUL-06#1, D-006 | Data: DS-CORE  
Steps: 1. Period 2026-03: read the indicator. 2. Follow the link. 3. Period 2026-01. 4. Period Jan-Apr.  
Expect: (1) count 2, total 227.00 (C28 77.00 + C29 150.00). (2) the work queue lists C29 (03-19) then C28 (03-18), most recent first. (3) count 0, total 0.00 (indicator still visible). (4) count 2, total 227.00; C33 (manual, Groceries) is not counted.

**TC-DASH-019** Indicator updates after classification  
Pri: P1 | Level: E | Req: FR-DASH-06#1, FR-RUL-06#1 | Data: DS-CORE  
Steps: 1. Assign C28 to Food/Groceries from the queue. 2. Return to the dashboard, period 2026-03.  
Expect: indicator 1 / 150.00; Groceries March = 577.00 (500.00 + 77.00); Unclassified March = 150.00; the queue count is 1 and equals the indicator.

**TC-DASH-020** Charity widget  
Pri: P0 | Level: E | Req: FR-DASH-07, FR-CHR-04, FR-CHR-10#3 | Data: DS-CORE  
Steps: 1. Period month 2026-03. 2. Period year 2026.  
Expect: (1) required 2,000.00 (ma'aser 1,000.00 + extra 1,000.00), donated 500.00, remaining for the period 1,500.00, balance carried in 2,680.00, running balance 4,180.00. (2) required 6,880.00, donated 1,100.00, carried in 0.00, closing 5,780.00.

**TC-DASH-021** Date basis visible in every dashboard view  
Pri: P1 | Level: E | Req: FR-DASH-08#1, FR-DATE-04#2 | Data: DS-CORE  
Steps: Visit totals, drill-down, ledger list, matrix, each chart, cash-flow view.  
Expect: next to the period selector the active basis is shown as text ("original date" / "effective date"); the same wording is visible in every view that has a date filter, date sort or month grouping. The charity widget states the date it always uses (original, D-041) and offers no selector [QR-10].

**TC-DASH-022** Effective basis changes filter, sort and group  
Pri: P0 | Level: E+I | Req: FR-DASH-08, FR-DATE-04#1, FR-DASH-10#1 | Data: DS-CORE  
Steps: 1. Period 2026-03, basis original, read income; basis effective, read income. 2. Period 2026-04, both bases. 3. Sort by date under effective. 4. Group by month under effective.  
Expect: March income 13,000.00 (original) vs 11,000.00 (effective); April 8,000.00 vs 10,000.00. Under effective, C27 appears in April; sorted by date it sits between C26 (2026-03-20) and C31 (2026-04-02), displayed with both dates (31 March original, 1 April effective, text marker). Group by month under effective puts C27 in the April group: April group income 10,000.00.

**TC-DASH-023** Totals identical under both bases when the period holds both dates  
Pri: P0 | Level: I | Req: FR-DATE-04#3 | Data: DS-CORE  
Steps: Period 2026-03-01..2026-04-30; read totals under both bases.  
Expect: income 21,000.00 and expenses 1,977.00 under both bases. Period March alone differs (13,000.00 vs 11,000.00).

**TC-DASH-024** Chart (a): expenses by parent category  
Pri: P1 | Level: E | Req: FR-DASH-09, FR-DASH-09#1 | Data: DS-CORE  
Steps: Period Jan-Apr; open chart (a); compare to the category table.  
Expect: Charity 1,100.00; Education 1,000.00; Food 2,576.15; Health 110.00; Transport 530.00; Unclassified 227.00; Work costs 100.00; total 5,643.15; no Transfers slice. Each value equals the table value for the same filters and basis.

**TC-DASH-025** Chart (b): income vs expenses per month with net  
Pri: P1 | Level: E | Req: FR-DASH-09, FR-DASH-09#1 | Data: DS-CORE  
Expect: basis original: Jan 11,000.00 / 2,085.75 / 8,914.25; Feb 12,500.00 / 1,580.40 / 10,919.60; Mar 13,000.00 / 1,327.00 / 11,673.00; Apr 8,000.00 / 650.00 / 7,350.00. Basis effective: Mar 11,000.00 / 1,327.00 / 9,673.00; Apr 10,000.00 / 650.00 / 9,350.00.

**TC-DASH-026** Chart (c): charity required vs donated and running balance  
Pri: P0 | Level: E | Req: FR-DASH-09, FR-CHR-10 | Data: DS-CORE  
Expect: required Jan-Apr 1,456.00 / 1,824.00 / 2,000.00 / 1,600.00; donated 300.00 / 300.00 / 500.00 / 0.00; running balance 1,156.00 / 2,680.00 / 4,180.00 / 5,780.00. Switching the date basis to effective, or filtering the dashboard by provider, does NOT change chart (c) [PROPOSED: QR-10; contradicts the literal wording of FR-DASH-09#1/#2, so the PRD must say which wins].

**TC-DASH-027** Charts follow dashboard filters  
Pri: P1 | Level: E | Req: FR-DASH-09#2 | Data: DS-CORE  
Steps: Period Jan-Apr; filter provider = Cal; read chart (a) and (b).  
Expect: chart (a): Food 2,576.15; Transport 530.00; Health 110.00; Education 400.00; Work costs 100.00; Unclassified 227.00; total 3,943.15 (Charity absent: no Cal donations). Chart (b) income 0.00 each month; expenses Jan 1,185.75, Feb 1,280.40, Mar 827.00, Apr 650.00. Internal transfers excluded, refunds netted.

**TC-DASH-028** Charts: exact values on hover/focus and a text equivalent  
Pri: P1 | Level: E+M | Req: FR-DASH-09#3 | Data: DS-CORE  
Steps: 1. Hover each bar/point, and reach each by keyboard focus. 2. Open the text/table equivalent of each chart. 3. Render the page in grayscale.  
Expect: hover and focus show the exact value (for example Food 2,576.15); every chart has a table equivalent with the same numbers; the information is readable in grayscale (series distinguished by labels, patterns or direct labels). Automated accessibility scan reports no violation on these views.

**TC-DASH-029** Cash-flow view defaults to the effective basis  
Pri: P0 | Level: E | Req: FR-DASH-10#1, FR-DATE-04 | Data: DS-CORE  
Steps: 1. Open the cash-flow view (no selection made yet). 2. Switch to original date. 3. Go to another view and back within the session. 4. Open the main dashboard.  
Expect: (1) March income 11,000.00, net 9,673.00; April income 10,000.00, net 9,350.00 (C27 in April). (2) March 13,000.00 / 11,673.00; April 8,000.00 / 7,350.00. (3) the choice is remembered for this view during the session. (4) the dashboard basis is still "original" (defaults are per view).

**TC-DASH-030** Cash-flow view: transfers excluded, refunds netted  
Pri: P1 | Level: E | Req: FR-DASH-10#2 | Data: DS-CORE  
Expect: February expenses 1,580.40 (C21 1,000.00 absent; C15 and C20 reduce it); January 2,085.75 (C08 absent). The view shows no forecast and no future months projected.

**TC-DASH-031** Empty period  
Pri: P2 | Level: E | Req: FR-DASH-02 | Data: DS-CORE  
Steps: Select 2026-06.  
Expect: all totals 0.00, charts show an empty state with text, indicator 0 / 0.00, no error. Charity widget for June shows required 0.00, donated 0.00 and the carried balance 5,780.00 (closing April carried through empty months).

**TC-DASH-032** Negative category total is shown as such  
Pri: P1 | Level: E | Req: FR-DASH-01#1 | Data: DS-CORE  
Steps: February, open Health.  
Expect: Health -35.00 displayed with a visible minus (not 35.00, not hidden, not clamped to 0.00); it reduces the overall expense total; the chart and the table agree.

**TC-DASH-033** Dashboard reflects a retroactive correction immediately  
Pri: P1 | Level: E | Req: FR-RUL-08#1 | Data: DS-CORE  
Steps: 1. Reclassify C23 (March, 500.00) from Groceries to Eating out. 2. Reopen March.  
Expect: Groceries March 0.00, Eating out March 500.00, March expenses unchanged 1,327.00, charity unchanged (both unflagged); C23 shows source "manual".

**TC-DASH-034** Totals are exact decimals  
Pri: P0 | Level: U+I | Req: FR-DASH-01#2, FR-XC-02#1 | Data: generated: 10 expenses of 0.10 on one day  
Expect: total 1.00 exactly (not 0.99999... or 1.00000...01 as a binary float sum can give); the same for 3 x 0.1 + 0.2 = 0.50 and for a sum with a thousand 0.01 rows (10.00).
