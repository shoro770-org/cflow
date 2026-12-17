# Test cases: filter, sort and totals on every displayed field (TC-XC)

Status: draft
Date: 2026-12-17
Owner: QA lead

FR-XC-01 covers "every table, list and view". The cases are driven by the column registry (ADR 0016) so that a new view or column cannot escape.

**Lean format (D-089 to D-091).** Consolidated from 18 to 4 case IDs: one registry-driven test replaces the per-view and per-column cases (lean-testing-research.md section 3.1). Absorbed IDs are listed at the end and are never reused.

**TC-XC-001** Column registry: every column of every view sorts and filters correctly  
Pri: P0 | Level: I | Req: FR-XC-01#1, FR-XC-01#3, FR-XC-01#4, FR-XC-01#5, FR-XC-02#1, FR-HIS-01#2, FR-APR-01#2, FR-DATE-04 | Data: DS-CORE, DS-APR, DS-LV1 N=5,000, one import batch, one undone batch, audit entries, DS-BIDI; a test-only registry extension  
Anchor: FR-XC-01, ADR 0016 (column registry).  
New failure: a view or column without a working sort or filter, a type sorted as text, or paging that drops or repeats rows.  
Steps: generate one parameterised test per (view, column) from the registry: ledger, dashboard drill-downs, work queue, income and expense rules, categories, templates, import history, preview sample, batch list, charity drill-downs, approval lists, audit and history views, accounts and opening balances.  
Expect:

| Row | Check | Expect |
|---|---|---|
| a | inventory | every view of the route inventory is in the registry; every displayed header has a filter type and a sort; the only columns without them are non-data controls listed in the design |
| b | sort | ascending non-decreasing, descending non-increasing under the column type (numbers numerically, "1,234.50" after "99.00"; dates chronologically; text by locale collation, Hebrew final letters with their base letters, Latin case-insensitive; booleans false first; empty values consistently placed, documented) |
| c | ties and paging | equal values keep one documented tie-break (for example date then ID) across reloads (the four 8,000.00 rows of DS-CORE); on DS-LV1 with flag = yes sorted by amount, every page matches the oracle, no row repeated or skipped at page boundaries, the total over all pages equals the displayed total [QR-22] |
| d | filter types | text "contains", case-insensitive ("ALPHA" = "alpha"; the documented whitespace rule on every view [QR-22]; no match = empty list); number range inclusive (120.00..120.00 returns C09 among the DS-CORE 120.00 amounts); date range inclusive under the selected basis; list values include every present value and "(empty)" (effective date empty = 32 of 33 rows; notes empty = 29 rows, all but C15, C20, C29, C33); boolean yes/no/any; row counts equal the oracle |
| e | computed columns | the signed-effect column filtered "< 0" returns exactly C15 (-35.00) and C20 (-20.00), sorted ascending -35.00, -20.00; it is a different column from the stored positive amount |
| f | date basis | transaction lists and aggregates offer the basis selector (ledger 2026-04-01..2026-04-30: original C31, C32, C33; effective adds C27); import history, audit lists and the reconciliation filter on their own date without a selector |
| g | new column | a dummy column added through the standard registration appears with sort and a type-appropriate filter with no per-view code; a column registered without a filter type fails the build |

**TC-XC-005** Totals follow the visible rows, and internal transfers are excluded  
Pri: P0 | Level: I | Req: FR-XC-01#2, FR-XC-02#1, FR-XC-02#2, FR-CAT-04, FR-DATE-04#1 | Data: DS-CORE  
Anchor: FR-XC-02.  
New failure: a total includes a hidden or filtered-out row, a transfer, or a stale filter.  
Expect (ledger, period Jan-Apr unless stated):

| Row | Filters | Expect |
|---|---|---|
| a | provider Cal | 3,943.15 net expenses |
| b | Cal AND flag yes | 500.00 |
| c | text "market" | 2,196.15 |
| d | amount >= 100.00 AND Cal AND flag yes | C19 (400.00) and C09 (120.00), 2 rows |
| e | clear all | 33 rows; 5,643.15 expenses, 44,500.00 income |
| f | January, no filter (C08 listed) | income 11,000.00, expenses 2,085.75 (C08 1,185.75 not counted) |
| g | category = Internal transfer only | totals 0.00 |
| h | rapid changes faster than the server answers | the last filter wins and the totals match it; group subtotals add up at every step |

**TC-XC-015** Filter state and statements are visible (screen)  
Pri: P1 | Level: E | Req: FR-XC-01#1, FR-XC-01#2, FR-XC-02#2, FR-SET-02#1 | Data: DS-CORE  
Anchor: FR-XC-01#2, FR-XC-02#2.  
New failure: a filter applies without being shown, or a total silently excludes transfers.  
Steps: set a filter in the ledger, open the work queue and return; show January with C08; switch direction to LTR and back with a filter popover open.  
Expect: each view's filters are its own, shown with a "filters active" indicator and cleared by the clear control; the view states in words that totals do not include internal transfers (also when only transfers are shown); sort indicators, filter popovers and range inputs stay usable in RTL and LTR, and numeric inputs accept digits and a decimal point in either direction.

**TC-XC-017** Sorting an ordered list is a temporary view; reordering is disabled meanwhile (screen)  
Pri: P1 | Level: E | Req: FR-XC-01#6, FR-RUL-03 | Data: ds-rules  
Anchor: FR-XC-01#6.  
New failure: sorting or filtering the rules list changes the stored rule order.  
Steps: sort the expense rules by keyword; apply a filter; try to move a rule; clear the sort and the filter.  
Expect: the stored order (positions 1..14) is unchanged; reorder controls are disabled while a sort other than the stored order or a filter is active; clearing restores the stored order and re-enables reordering; the next classification run uses the stored order.

## Absorbed IDs (D-091)

Retired IDs are never reused. A reference to an old ID means the row named here.

| Old | Absorbed into | Note |
|---|---|---|
| TC-XC-002 | TC-XC-001 | row b |
| TC-XC-003 | TC-XC-001 | row d |
| TC-XC-004 | TC-XC-005 | rows d, e |
| TC-XC-006 | TC-XC-001 | row g |
| TC-XC-007 | TC-XC-001 | row e |
| TC-XC-008 | TC-XC-001 | row f |
| TC-XC-009 | TC-XC-001 | row d |
| TC-XC-010 | TC-XC-001 | row d |
| TC-XC-011 | TC-XC-001 | row b |
| TC-XC-012 | TC-XC-001 | row c |
| TC-XC-013 | TC-XC-001 | row c |
| TC-XC-014 | TC-XC-015 | RTL and LTR |
| TC-XC-016 | TC-XC-001 | row f |
| TC-XC-018 | TC-XC-005, TC-XC-015 | rows f, g; statement on screen |

## Changelog

- 2026-12-15: Initial draft (QA lead).
- 2026-12-17: Consolidation pass (D-089 to D-091): 18 case IDs to 4; the registry test replaces per-view and per-column cases; absorbed IDs listed above.
