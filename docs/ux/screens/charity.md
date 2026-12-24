# Screen: Charity

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **`nav.charity` (“Charity”)**. Wireframe: [charity.html](../wireframes/charity.html).

**Purpose.** The household's answer to "how much do we still owe, and why": required, donated, remaining, the running balance across years, and the transactions behind every figure.

**PRD coverage.** FR-CHR-01..10, FR-DASH-07, FR-DASH-09c, FR-DATE-06, FR-CAT-04, D-016, D-017, D-041, FR-XC-01/02.

## 1. Layout

```
Page header: {nav.charity} Charity     ‹ 2026 ›  ({period.year} Year | {period.month} Month)     {spec.charity.date_original} Date: original ({spec.charity.fixed_disabled} fixed, disabled · "{spec.charity.charity_always_uses_the_original_date} Charity always uses the original date")
Hero:   remaining to donate  ₪1,900  (includes the carried balance)     [progress: donated ₪300 of ₪2,200]
        remaining for the period  ₪1,300  (required for the period minus donated in the period; separate and smaller)
Cards:  {charity.base} Base ₪8,000 ← | {spec.ia.ma_aser} Ma'aser 10% ₪800 | {spec.ia.surcharge} Surcharge 10% ₪800 | {charity.required} Total required ₪1,600 | {charity.donated} Donated ₪300 ← | {spec.charity.balance_brought_forward} Balance brought forward ₪600 {charity.owed} owed
Chart:  {spec.charity.required_vs_donated_by_month} Required vs donated by month + {col.ledger.running_balance} Running balance (FR-DASH-09c)
Table:  {charity.colPeriod} Period | {charity.base} Base | {charity.colRequired} Required | {charity.donated} Donated | {charity.periodRemaining} Remaining for the period | {charity.colClosing} Running balance at the end
Drill-down panel (opens on card/row click): the list of transactions behind the figure
```
- Year/month toggle (FR-CHR-08): default is the current calendar year; month view is a per-month table within the year. Previous/next arrows follow RTL.
- The **hero number** is the total remaining-to-donate **including the balance carried from earlier periods**, labelled "remaining to donate" (example: required 1,600 + carried 600 owed - donated 300 = 1,900), or "overpaid" with the amount when donated exceeds required plus carried (FR-CHR-04 AC, FR-CHR-10; D-108). Directly under it, smaller, the **period-only figure** "remaining for the period" (required for the period minus donated in the period, example 1,300) is shown separately so the two numbers are never confused.
- **Required breakdown** (ma'aser portion + extra portion = total required) is displayed as a small equation. **Donated is never shown per portion** (D-016, FR-CHR-04 AC); there is no allocation control anywhere.
- **Running balance** (FR-CHR-10): `charity.carried` (“Carried in from earlier periods”) at the start of the period, and `spec.charity.balance_at_the_end_of_the` (“Balance at the end of the period”). Text states direction (`charity.owed` (“owed”)/`charity.overpaid` (“Overpaid”)). The cumulative column in the table shows how overpayments reduce later periods.
- **Opening charity balance** (D-022): if set, a line "`spec.charity.includes_opening_balance` (“Includes opening balance”) ₪600" with a link to Settings.
- **Base explainer** (expandable `charity.explainerTitle` (“How the base is calculated”)): "`spec.charity.income_marked_for_ma_aser_minus` (“Income marked for ma'aser minus expenses marked for ma'aser. Refunds of marked expenses reduce the deducted expenses”)." with the figures: flagged income, flagged expenses (net of refunds), base (FR-CHR-02 ACs). Internal transfers never count (stated).
- **Drill-down** (FR-CHR-09): clicking `charity.base` (“Base”), `charity.flaggedIncome` (“Flagged income”), `spec.charity.marked_expenses` (“Marked expenses”) or `charity.donated` (“Donated”) opens the transaction list for the period behind that figure (the data table; every field sortable/filterable); its footer total equals the displayed figure, and says so ("`spec.charity.list_total` (“List total”) = ₪8,000").
- Reclassifying a row inside the drill-down updates all figures live (donated changes when a row moves into or out of the charity category, FR-CHR-05 AC).
- Basis: always original date; the control is shown but disabled with an explanation (D-041, FR-DATE-06). If the period contains transactions with an effective date in a different month, a note: "3 `spec.charity.transactions_count_by_the_original_date` (“Transactions count by the original date, even if a different effective date is set”)".
- No manual donation entry exists (FR-CHR-05): the page explains `spec.charity.the_donated_amount_comes_from_transactions` (“The donated amount comes from transactions in the charity category”) with a link to classify a missing donation (to the queue).

## 2. States

| State | Behavior |
|---|---|
| Tracking not answered yet or off (FR-SET-07, D-139) | No menu entry and no figures. The page's address says that tracking is off and leads to the setting. The question to a new user is in [settings](settings.md) section 3 |
| No flagged income in period | Hero `spec.charity.there_is_no_base_for_this` (“There is no base for this period yet”) and the explanation of how to flag income via rules; remaining = carried balance only |
| Overpaid | Hero label changes to `charity.overpaid` (“Overpaid”) with the amount; progress bar full |
| **Negative month (D-058)** | When flagged expenses exceed flagged income, base and required are negative, exactly and with no floor. The hero shows the plain facts: `spec.charity.the_base_for_the_period_is` (“The base for the period is negative”) with the exact negative required amount and the sentence "`spec.charity.the_negative_amount_reduces_what_is` (“The negative amount reduces what is left to donate in later periods”)." The progress bar is hidden for that period (no meaningful ratio); the cumulative balance absorbs it. |
| Carried balance only | Period required 0, balance non-zero: shown plainly |
| Loading / error / partial | standard; failed figure shows `charity.unavailable` (“Not available”), never a wrong number |
| Extra percentage changed | Banner for the next visit: "`spec.charity.the_surcharge_percent_was_changed_on` (“The surcharge percent was changed on”)-<date>. `spec.charity.the_data_was_recalculated` (“The data was recalculated”)." (optional, **Proposal**) |

## 2b. Installments (D-059)
No special case: an installment row is an ordinary transaction and counts in the charity period of its **original (purchase) date**, even though its automatic effective date is the billing date. A line in the page note repeats it when the period contains such rows: "N `spec.charity.installments_count_by_the_purchase_date` (“Installments count by the purchase date”)". Closed years can still change when late installments arrive (R-021); the drill-down shows them like any row.

## 3. Keyboard
Cards are buttons (`Enter` opens drill-down); toggle year/month with `←/→` visual; table standard.

## Changelog
- 2026-12-17: Hero includes the carried balance; period-only remaining shown separately (D-108).
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
- 2026-12-24: The state for a user who does not track charity (D-139).
