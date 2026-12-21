# Screen: Cash flow (minimal)

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **`spec.ia.cash_flow` (“Cash flow”)**. Wireframe: [cash-flow.html](../wireframes/cash-flow.html).

**Purpose.** Show money in, money out and the net per month by when the money was really available (effective date), so that, for example, a salary paid on the 31st counts in the next month. Not a forecast.

**PRD coverage.** FR-DASH-10, FR-DATE-01..05, FR-CAT-04, D-018, D-026, D-031, FR-XC-01/02.

## 1. Layout

```
Page header: {spec.ia.cash_flow} Cash flow      ‹ 2026 ›  [{period.year} Year▾]         {col.ledger.date} Date: ( {spec.ia.original} Original | {spec.ia.effective} Effective●)    [{table.filter.open} Filter]
Notice:      "{spec.cash-flow.the_default_here_is_the_effective} The default here is the effective date. Without an effective date, the transaction counts by its original date."
Chart:       income vs expenses per month with net line (same chart component as Overview b)
Table:       {period.month} Month | {dash.income} Income | {dash.expenses} Expenses ({dash.net} Net) | {dash.net} Net | {spec.cash-flow.moved_transactions} Moved transactions
             {spec.cash-flow.april} April 2026 | ₪18,400 | ₪12,950 | +₪5,450 | 2 ✓ (link)
Footer:      totals of the filtered set
```
- The date-basis control is visible, with **effective selected by default** (FR-DATE-04). Switching to `spec.ia.original` (“Original”) recomputes the chart and table; the caption above the chart always states the active basis in words (`spec.cash-flow.by_effective_date` (“By effective date”)).
- Column `spec.cash-flow.moved_transactions` (“Moved transactions”): number of transactions that fall into a different month under the effective basis than under the original. It is the single most useful hint of the view: it explains differences between the bases. Click opens Transactions filtered to the overridden rows of that month with both dates visible. Differences between bases are summarized in a line: "`spec.cash-flow.the_two_methods_differ_in_these` (“The two methods differ in these months: March”) (−₪8,000), `spec.cash-flow.april` (“April”) (+₪8,000)" (FR-DATE-04 AC: totals equal over a period that contains both dates).
- Example from the PRD (invented data): a salary dated 31 March with effective date 1 April appears in April income here; on the original basis it is in March (FR-DASH-10 AC).
- Internal transfers are excluded, refunds are netted (FR-CAT-04, D-018); a quiet line says `spec.cash-flow.excludes_n_internal_transfers` (“Excludes N internal transfers”).
- Drill-down: clicking a month in the chart or table opens the month's transactions in the Transactions screen with the same basis; breadcrumb back to Cash flow.
- Filters (provider, category, type, flag, status) apply like on the Overview (shared filter panel); every column of the table is sortable and filterable (FR-XC-01).

- **Installments (D-059)**: installment rows carry an automatic effective date equal to the billing date, so they appear in the month the charge actually hits. They are counted in `spec.cash-flow.moved_transactions` (“Moved transactions”) like any override; the drill-down shows the "`spec.ia.effective` (“Effective”) · `spec.cash-flow.automatic` (“automatic”) (`col.ledger.installment_no` (“Installment”))" marker and the original (purchase) date. Charity is not affected (original date).

## 2. States

| State | Behavior |
|---|---|
| No data | "`spec.cash-flow.no_transactions_yet_cash_flow_will` (“No transactions yet. Cash flow will show income and expenses by month”)." [`spec.cash-flow.import_a_file` (“Import a file”)] |
| No effective dates set yet | Info line: "`spec.cash-flow.no_effective_dates_are_set_yet` (“No effective dates are set yet, so cash flow equals the view by original date”)." with link `spec.cash-flow.how_to_set_an_effective_date` (“How to set an effective date”) (to the Transactions drawer help) |
| Loading / error / partial | standard |
| Forecast | Not in V1; no placeholder in the UI. (Later: forecast uses opening balances, D-022) |

## 3. Keyboard
Standard table and chart keys; chart bars focusable, `Enter` drills into the month.

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
