# Test cases: filter, sort and totals on every displayed field (TC-XC)

Status: draft
Date: 2026-12-15
Owner: QA lead

FR-XC-01 covers "every table, list and view". The cases are data-driven over an inventory of views and displayed columns (see TC-XC-001) so that a new view or column cannot escape.

**TC-XC-001** Inventory of views and columns is complete  
Pri: P0 | Level: E+I | Req: FR-XC-01#1, FR-XC-01#3 | Data: DS-CORE, DS-APR, one import batch, one undone batch  
Pre: a seeded environment in which every view has at least 3 rows.  
Steps: 1. Open every table/list view (ledger, dashboard drill-downs, unclassified queue, income rules, expense rules, categories, provider templates, import history, import preview sample, batch transaction list, charity drill-downs (base income, base expenses, donated), approval lists, audit/classification history, accounts and opening balances). 2. Scrape the displayed column headers of each view from the rendered page. 3. Compare with the product's published column registry (design list of columns and their filter/sort types). 4. List the controls that have no filter/sort.  
Expect: every scraped header is in the registry with a filter type and a sort; the only controls without filter/sort are non-data controls (action buttons, row checkbox) and each is listed in the design. A view missing from the registry fails the case.

**TC-XC-002** Every column sorts ascending and descending  
Pri: P1 | Level: E (generated, one test per registry column) | Req: FR-XC-01#1 | Data: DS-CORE  
Steps: for each column of each view click sort ascending, then descending.  
Expect: ascending order is non-decreasing and descending non-increasing under the column's type (numbers numerically, dates chronologically, text by locale collation, booleans false before true, empty values consistently first or last, documented); the first click yields ascending, a second yields descending; no column sorts incorrectly as text when it is numeric (for example "1,234.50" vs "99.00").

**TC-XC-003** Every column has a type-appropriate filter  
Pri: P1 | Level: E (generated) | Req: FR-XC-01#1 | Data: DS-CORE  
Steps: for each column apply: text -> "contains"; number -> range (min only, max only, both); date -> range under the selected basis; list-valued -> select from values including "(empty)"; boolean -> yes/no/any.  
Expect: row counts match an independent oracle over the seed. Number range is inclusive at both ends (amount range 120.00..120.00 returns C09 only among DS-CORE amounts of 120.00); date range inclusive; "(empty)" returns rows with an empty value (for example effective date empty = 32 of 33 rows in DS-CORE).

**TC-XC-004** Filters on several fields combine with AND; clearing restores  
Pri: P1 | Level: E | Req: FR-XC-01#2 | Data: DS-CORE  
Steps: on the ledger: amount >= 100.00, then provider = Cal, then flag = yes, then clear all.  
Expect: amount >= 100.00 AND provider = Cal AND flag = yes -> C19 (400.00) and C09 (120.00): 2 rows. Clearing shows all 33 rows (whole-year period). Removing one filter widens the result; no filter is silently kept.

**TC-XC-005** Totals follow the filtered rows  
Pri: P0 | Level: E+I | Req: FR-XC-02#1 | Data: DS-CORE  
Steps: ledger, period Jan-Apr; apply and change filters repeatedly (provider Cal, then flag yes, then text "market", then clear). After each change read the displayed totals and the group subtotals.  
Expect: totals always equal the sum of the visible rows: provider Cal -> 3,943.15 net expenses; Cal AND flag yes -> 500.00; text "market" -> 2,196.15; clear -> 5,643.15 expenses and 44,500.00 income. Group subtotals add up to the displayed total at every step. No stale total after a rapid sequence of filter changes (change filters faster than the server answers: the last filter wins and the totals match it).

**TC-XC-006** A column added later is filterable and sortable  
Pri: P1 | Level: I | Req: FR-XC-01#3 | Data: test-only registry extension  
Steps: add a dummy column through the standard registration mechanism of the product (as a builder would for a new field) and render the view.  
Expect: the new column appears with sort and a type-appropriate filter without any per-view code; a column registered without a filter type fails the registry test at build time.

**TC-XC-007** Computed fields are filterable and sortable  
Pri: P1 | Level: E | Req: FR-XC-01#4 | Data: DS-CORE  
Steps: on the ledger use the signed-effect column (income +, expense +, refund -) and the running-balance column if displayed. Sort ascending, filter "< 0".  
Expect: signed effect < 0 returns exactly the refunds C15 (-35.00) and C20 (-20.00) (internal transfers are shown with their own sign but excluded from totals); ascending sort starts with -35.00, -20.00. The stored positive amount column and the signed-effect column are different columns.

**TC-XC-008** Date filter honors the date basis  
Pri: P0 | Level: E | Req: FR-XC-01#1, FR-DATE-04#1 | Data: DS-CORE  
Steps: ledger date filter 2026-04-01..2026-04-30 under basis original, then effective.  
Expect: original: C31, C32, C33 (3 rows); effective: C27 as well (4 rows, C27 shown with both dates). The filter control shows which basis is active.

**TC-XC-009** Filter by select-list includes the empty value and every present value  
Pri: P2 | Level: E | Req: FR-XC-01#1 | Data: DS-CORE  
Steps: open the notes filter list and the effective-date filter list.  
Expect: notes list contains each distinct note text present and "(empty)"; selecting "(empty)" returns rows with empty notes (all but C15, C20, C29 and C33 in DS-CORE: 29 rows).

**TC-XC-010** Text filter semantics are consistent  
Pri: P2 | Level: E | Req: FR-XC-01#1 | Data: DS-CORE  
Steps: filter description contains "ALPHA", "alpha", " alpha " and "אלפא" (no match), "Alpha Market" (two internal spaces typed).  
Expect: "ALPHA" and "alpha" give the same rows (case-insensitive); the rule for whitespace is the documented one and is applied identically on all views [QR-22]; a text with no match returns an empty list with a clear empty state, not an error.

**TC-XC-011** Hebrew and Latin text sorts with locale collation  
Pri: P2 | Level: E | Req: FR-XC-01#1 | Data: descriptions mixing Hebrew and Latin (DS-BIDI)  
Expect: the order is the documented collation (Hebrew letters in alphabet order, final letters with their base letters, Latin case-insensitive); the order is the same ascending/descending mirrored.

**TC-XC-012** Sort is stable and deterministic with ties  
Pri: P2 | Level: E | Req: FR-XC-01#1 | Data: DS-CORE (four rows of 8,000.00)  
Steps: sort by amount descending, reload, sort again, page through.  
Expect: rows with equal amounts keep one deterministic order (documented tie-break, for example date then ID); no row appears twice or is skipped across pages. [QR-22]

**TC-XC-013** Large result set: filter and sort stay correct with paging  
Pri: P1 | Level: I+E | Req: FR-XC-01#1, FR-XC-02#1 | Data: DS-LV1 N=5,000  
Steps: filter flag = yes, sort by amount desc, move across all pages; compare with an oracle.  
Expect: every page matches the oracle, the total over all pages equals the displayed total, no duplicates and no gaps at page boundaries.

**TC-XC-014** Filter and sort controls work in RTL and LTR  
Pri: P2 | Level: E | Req: FR-XC-01#1, FR-SET-02#1 | Data: DS-CORE  
Expect: with direction switched to LTR and back, the sort indicators, filter popovers and range inputs remain usable and in the expected position (see TC-I18N-002); numeric inputs accept digits and a decimal point regardless of direction.

**TC-XC-015** Filtered views never leak other filters' state across views  
Pri: P2 | Level: E | Req: FR-XC-01#2 | Data: DS-CORE  
Steps: set a filter in the ledger; open the unclassified queue; return.  
Expect: each view's filters are its own and are shown (a visible "filters active" indicator), cleared by the clear control; totals never silently use a filter the user cannot see.

**TC-XC-016** The date-basis selector applies only to transaction lists and aggregates  
Pri: P2 | Level: E | Req: FR-XC-01#5, FR-DATE-04 | Data: DS-CORE, one import batch, audit entries  
Expect: lists of transactions and aggregates of transactions (ledger, drill-downs, matrix, charts, queue) offer the selector; import history, audit lists and the reconciliation filter and sort by their own date without a selector; their date filter works on the history's own date.

**TC-XC-017** Sorting an ordered list is a temporary view; reordering is disabled meanwhile  
Pri: P1 | Level: E | Req: FR-XC-01#6, FR-RUL-03 | Data: ds-rules  
Steps: sort the expense rules by keyword; apply a filter; try to drag or move a rule; clear the sort and the filter.  
Expect: the stored order (positions 1..14) is unchanged by sorting or filtering; reorder controls are disabled while a sort other than the stored order or a filter is active; clearing restores the stored order view and re-enables reordering; the next classification run uses the stored order.

**TC-XC-018** Views that show internal transfers state that totals exclude them  
Pri: P0 | Level: E | Req: FR-XC-02#2, FR-XC-02#1, FR-CAT-04 | Data: DS-CORE  
Steps: ledger for January with no filter (C08 internal transfer shown); filter category = Internal transfer.  
Expect: the displayed totals equal the sum of the visible rows other than internal transfers (January income 11,000.00, expenses 2,085.75 although C08 1,185.75 is listed); the view says in words that totals do not include internal transfers; with only transfers visible the totals are 0.00 and the same statement is shown.
