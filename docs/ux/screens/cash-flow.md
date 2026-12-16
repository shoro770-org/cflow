# Screen: Cash flow (minimal)

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **תזרים**. Wireframe: [cash-flow.html](../wireframes/cash-flow.html).

**Purpose.** Show money in, money out and the net per month by when the money was really available (effective date), so that, for example, a salary paid on the 31st counts in the next month. Not a forecast.

**PRD coverage.** FR-DASH-10, FR-DATE-01..05, FR-CAT-04, D-018, D-026, D-031, FR-XC-01/02.

## 1. Layout

```
Page header: תזרים      ‹ 2026 ›  [שנה▾]         תאריך: ( מקורי | אפקטיבי●)    [סינון]
Notice:      "ברירת המחדל כאן היא תאריך אפקטיבי. בלי תאריך אפקטיבי, התנועה נספרת לפי התאריך המקורי."
Chart:       income vs expenses per month with net line (same chart component as Overview b)
Table:       חודש | הכנסות | הוצאות (נטו) | נטו | תנועות שהוזזו
             אפריל 2026 | ₪18,400 | ₪12,950 | +₪5,450 | 2 ✓ (link)
Footer:      totals of the filtered set
```
- The date-basis control is visible, with **effective selected by default** (FR-DATE-04). Switching to "מקורי" recomputes the chart and table; the caption above the chart always states the active basis in words ("לפי תאריך אפקטיבי").
- Column "תנועות שהוזזו": number of transactions that fall into a different month under the effective basis than under the original. It is the single most useful hint of the view: it explains differences between the bases. Click opens Transactions filtered to the overridden rows of that month with both dates visible. Differences between bases are summarized in a line: "בין שתי השיטות יש הפרש בחודשים: מרץ (−₪8,000), אפריל (+₪8,000)" (FR-DATE-04 AC: totals equal over a period that contains both dates).
- Example from the PRD (invented data): a salary dated 31 March with effective date 1 April appears in April income here; on the original basis it is in March (FR-DASH-10 AC).
- Internal transfers are excluded, refunds are netted (FR-CAT-04, D-018); a quiet line says "לא כולל N העברות פנימיות".
- Drill-down: clicking a month in the chart or table opens the month's transactions in the Transactions screen with the same basis; breadcrumb back to Cash flow.
- Filters (provider, category, type, flag, status) apply like on the Overview (shared filter panel); every column of the table is sortable and filterable (FR-XC-01).

- **Installments (D-059)**: installment rows carry an automatic effective date equal to the billing date, so they appear in the month the charge actually hits. They are counted in "תנועות שהוזזו" like any override; the drill-down shows the "אפקטיבי · אוטומטי (תשלום)" marker and the original (purchase) date. Charity is not affected (original date).

## 2. States

| State | Behavior |
|---|---|
| No data | "עוד אין תנועות. בתזרים יופיעו הכנסות והוצאות לפי חודש." [לייבא קובץ] |
| No effective dates set yet | Info line: "עוד לא נקבעו תאריכים אפקטיביים, לכן התזרים זהה לתצוגה לפי תאריך מקורי." with link "איך קובעים תאריך אפקטיבי" (to the Transactions drawer help) |
| Loading / error / partial | standard |
| Forecast | Not in V1; no placeholder in the UI. (Later: forecast uses opening balances, D-022) |

## 3. Keyboard
Standard table and chart keys; chart bars focusable, `Enter` drills into the month.

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
