# Screen: Charity

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **צדקה**. Wireframe: [charity.html](../wireframes/charity.html).

**Purpose.** The household's answer to "how much do we still owe, and why": required, donated, remaining, the running balance across years, and the transactions behind every figure.

**PRD coverage.** FR-CHR-01..10, FR-DASH-07, FR-DASH-09c, FR-DATE-06, FR-CAT-04, D-016, D-017, D-041, FR-XC-01/02.

## 1. Layout

```
Page header: צדקה     ‹ 2026 ›  (שנה | חודש)     תאריך: מקורי (קבוע, מנוטרל · "צדקה תמיד לפי התאריך המקורי")
Hero:   remaining to donate  ₪1,900  (includes the carried balance)     [progress: donated ₪300 of ₪2,200]
        remaining for the period  ₪1,300  (required for the period minus donated in the period; separate and smaller)
Cards:  בסיס ₪8,000 ← | מעשר 10% ₪800 | תוספת 10% ₪800 | סה״כ נדרש ₪1,600 | נתרם ₪300 ← | יתרה שהובאה ₪600 חייבים
Chart:  נדרש מול נתרם לפי חודש + יתרה מצטברת (FR-DASH-09c)
Table:  תקופה | בסיס | נדרש | נתרם | נותר לתקופה | יתרה מצטברת בסוף התקופה
Drill-down panel (opens on card/row click): the list of transactions behind the figure
```
- Year/month toggle (FR-CHR-08): default is the current calendar year; month view is a per-month table within the year. Previous/next arrows follow RTL.
- The **hero number** is the total remaining-to-donate **including the balance carried from earlier periods**, labelled "remaining to donate" (example: required 1,600 + carried 600 owed - donated 300 = 1,900), or "overpaid" with the amount when donated exceeds required plus carried (FR-CHR-04 AC, FR-CHR-10; D-107). Directly under it, smaller, the **period-only figure** "remaining for the period" (required for the period minus donated in the period, example 1,300) is shown separately so the two numbers are never confused.
- **Required breakdown** (ma'aser portion + extra portion = total required) is displayed as a small equation. **Donated is never shown per portion** (D-016, FR-CHR-04 AC); there is no allocation control anywhere.
- **Running balance** (FR-CHR-10): "יתרה שהובאה מתקופות קודמות" at the start of the period, and "יתרה בסוף התקופה". Text states direction ("חייבים"/"שולם ביתר"). The cumulative column in the table shows how overpayments reduce later periods.
- **Opening charity balance** (D-022): if set, a line "כולל יתרת פתיחה ₪600" with a link to Settings.
- **Base explainer** (expandable "איך מחושב הבסיס"): "הכנסות שסומנו במעשר פחות הוצאות שסומנו במעשר. החזרים של הוצאות מסומנות מקטינים את ההוצאות המנוכות." with the figures: flagged income, flagged expenses (net of refunds), base (FR-CHR-02 ACs). Internal transfers never count (stated).
- **Drill-down** (FR-CHR-09): clicking "בסיס", "הכנסות מסומנות", "הוצאות מסומנות" or "נתרם" opens the transaction list for the period behind that figure (the data table; every field sortable/filterable); its footer total equals the displayed figure, and says so ("סה״כ הרשימה = ₪8,000").
- Reclassifying a row inside the drill-down updates all figures live (donated changes when a row moves into or out of the charity category, FR-CHR-05 AC).
- Basis: always original date; the control is shown but disabled with an explanation (D-041, FR-DATE-06). If the period contains transactions with an effective date in a different month, a note: "3 תנועות נספרות לפי התאריך המקורי, גם אם נקבע להן תאריך אפקטיבי אחר".
- No manual donation entry exists (FR-CHR-05): the page explains "הסכום שנתרם נלקח מתנועות בקטגוריית צדקה" with a link to classify a missing donation (to the queue).

## 2. States

| State | Behavior |
|---|---|
| No flagged income in period | Hero "אין עדיין בסיס לתקופה הזו" and the explanation of how to flag income via rules; remaining = carried balance only |
| Overpaid | Hero label changes to "שולם ביתר" with the amount; progress bar full |
| **Negative month (D-058)** | When flagged expenses exceed flagged income, base and required are negative, exactly and with no floor. The hero shows the plain facts: "הבסיס לתקופה שלילי" with the exact negative required amount and the sentence "הסכום השלילי מקטין את מה שנותר לתרומה בתקופות הבאות." The progress bar is hidden for that period (no meaningful ratio); the cumulative balance absorbs it. |
| Carried balance only | Period required 0, balance non-zero: shown plainly |
| Loading / error / partial | standard; failed figure shows "לא זמין", never a wrong number |
| Extra percentage changed | Banner for the next visit: "אחוז התוספת שונה ב-<date>. הנתונים חושבו מחדש." (optional, **Proposal**) |

## 2b. Installments (D-059)
No special case: an installment row is an ordinary transaction and counts in the charity period of its **original (purchase) date**, even though its automatic effective date is the billing date. A line in the page note repeats it when the period contains such rows: "N תשלומים נספרים לפי תאריך הקנייה". Closed years can still change when late installments arrive (R-021); the drill-down shows them like any row.

## 3. Keyboard
Cards are buttons (`Enter` opens drill-down); toggle year/month with `←/→` visual; table standard.

## Changelog
- 2026-12-17: Hero includes the carried balance; period-only remaining shown separately (D-107).
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
