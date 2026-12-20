# Screen: Overview (dashboard)

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **סקירה**. Route: default landing page. Wireframe: [dashboard.html](../wireframes/dashboard.html).

**Purpose.** Answer, in one screen: where is the month (what is left to do), where did the money go, and how much charity remains. First stop of the monthly routine.

**PRD coverage.** FR-DASH-01..10 (10 via link to Cash flow), FR-DASH-09 charts, FR-DASH-06 unclassified indicator, FR-DASH-07 charity widget, FR-DASH-08 date basis, FR-CHR-04/10, FR-CAT-04, FR-XC-01/02, D-018, D-030.

## 1. Layout (RTL, desktop 1440 px)

```
┌ nav ┐ ┌ Page header ─────────────────────────────────────────────────────────┐
│     │ │ סקירה            ‹ דצמבר 2026 › [חודש▾]     תאריך: (מקורי|אפקטיבי) [סינון]│
│     │ ├─ A. Month routine strip ──────────────────────────────────────────────┤
│     │ │ ① ייבוא  ② לסיווג  ③ אישור  ④ צדקה         [ הצעד הבא: לייבא קבצים ]   │
│     │ ├─ B. Summary tiles ───────────────────────────────────────────────────┤
│     │ │ [הכנסות] [הוצאות נטו] [נטו] [לא מסווגות: 12 · ₪3,420 ←]               │
│     │ ├─ C ──────────────────────────────────┬─ D ───────────────────────────┤
│     │ │ הוצאות לפי קטגוריית אב (chart a)      │ צדקה (charity widget)         │
│     │ ├─ E ──────────────────────────────────┼─ F ───────────────────────────┤
│     │ │ הכנסות מול הוצאות לפי חודש (chart b)  │ צדקה לפי חודש (chart c)       │
│     │ ├─ G Category table / matrix ──────────────────────────────────────────┤
│     │ │ [קטגוריות] [חודש × קטגוריה]   קבץ לפי: קטגוריה▾   סינון...             │
│     │ │ table with drill-down                                                │
└─────┘ └────────────────────────────────────────────────────────────────────────┘
```
At widths under 1200 px, C-D and E-F stack (D above C is not allowed: reading order stays A, B, C, D, E, F, G).

## 2. Components

### Page header
- Title "סקירה". Period selector and date-basis control exactly as [global-patterns §2](global-patterns.md). The active basis is always visible (FR-DASH-08).
- "סינון" button opens the **filter panel** (side popover): provider/account, category (parent/sub tree), type (income/expense), ma'aser flag, classification status (classified/unclassified/manual), approval state, description contains (FR-DASH-03). Every field of the underlying table is also reachable in the table below (FR-XC-01). Active filters show as chips under the header, shared by tiles, charts and tables (charts respond to filters, FR-DASH-09). Filter count badge on the button.
- Greeting slot `slot.greeting` (empty in V1).

### A. Month routine strip (UXD-01)
Four steps, each a card segment with a state icon + text (never color alone): `הושלם` (check), `נדרש` (open circle), `לא רלוונטי` (dash).

| Step | Shows | Derived from | Click goes to |
|---|---|---|---|
| ① ייבוא | per account: "כאל: עד 30.11", with a warning label "ישן" (text) if its latest transaction date is before the end of the previous month. Collapsed to "5 מתוך 6 חשבונות מעודכנים". | latest transaction date per provider/account from import history (FR-IMP-10) | Import |
| ② לסיווג | "12 לא מסווגות · ₪3,420" (count and total as FR-DASH-06) | FR-DASH-06 | To classify |
| ③ אישור | "230 ממתינות לאישור בדצמבר", with "לאשר את החודש" | FR-APR-02 | Approval impact preview for the month |
| ④ צדקה | "נותר לתרומה ₪1,900" (the widget big number, D-108) | FR-CHR-04 | Charity |

- The strip's primary button is the first step that is not complete. When all are complete: state "החודש הושלם" with a static check and one sentence, reserved slot `slot.success.month`.
- "ישן" and "מעודכנים" depend on which accounts exist. The strip never claims completeness it cannot know: wording is "עודכן עד <date>", the person judges. **Proposal** (derived data only; no new requirement). The list of expected accounts comes from accounts seen in earlier imports.

### B. Summary tiles
Four tiles for the selected period and filters:
1. **הכנסות** total income (flagged and unflagged), transfers excluded.
2. **הוצאות (נטו)** net expenses; refunds reduce it (D-018). Info tooltip: "כולל החזרים כהפחתה. העברות פנימיות לא נכללות."
3. **נטו** income minus net expenses with sign and label "עודף" or "גירעון" (text, not color).
4. **לא מסווגות** count and total, a link to To classify (FR-DASH-06). Empty: "הכול מסווג" with a check.
Each tile: number large, label small, sparkline optional (not V1). Clicking income/expenses opens Transactions with the same filters and type.

Internal transfers: a quiet line under the tiles "העברות פנימיות לא נכללות (N תנועות)", a link to Transactions filtered to them (FR-CAT-04: visible and filterable).

### C. Chart (a): expenses by parent category (FR-DASH-09a)
- Ranked horizontal bars, one hue, sorted descending, parent category label at the start side, exact value and share at the end of each bar. Top 10 are shown, then "אחרות (9)" expandable. No legend needed.
- Click a bar: the table below (G) opens that parent with its sub categories; a second click opens the transactions. Keyboard: bars are focusable in order; Enter drills; focus shows the tooltip.
- Toggle "גרף | טבלה" (text equivalent, FR-DASH-09 AC). Hover and focus show exact value.
- Net note: if a category's net is negative (refunds exceed expenses), the bar is drawn as a hollow bar on the other side of the axis with the label "החזרים עולים על ההוצאות".

### D. Charity widget (FR-DASH-07, FR-CHR-04, FR-CHR-10)
```
צדקה · דצמבר 2026                     [לעמוד הצדקה ←]
נותר לתרומה
   ₪1,900                         ← the largest number on the page: includes the carried balance (D-108)
remaining for the period ₪1,300   ← smaller line: required for the period minus donated in the period
נדרש ₪1,600 = מעשר ₪800 + תוספת ₪800          (portions sum to required)
נתרם ₪300   ▓▓▓░░░░░░░░ 19%                    (progress bar with the number)
יתרה מצטברת שהובאה מקודם: ₪600 חייבים           (running balance, FR-CHR-10)
```
- One total donated, one remaining; never donated per portion (D-016).
- **Big number (D-108)**: the remaining to donate **including the balance carried from earlier periods** (example: required 1,600 + carried 600 owed - donated 300 = 1,900), as on the [Charity page](charity.md). The period-only figure, "remaining for the period" (required for the period minus donated in the period, example 1,300), is shown directly under it, smaller. The figure in the month routine strip (step 4) is the same big number.
- **Custom date range (D-063)**: when the page period is a custom range, the widget is still shown. It shows the **whole month or calendar year that contains the range** and says so in a visible label: "מוצגת תקופת הצדקה: דצמבר 2026 (הטווח שנבחר: 5.12 עד 20.12)". Open details (a range spanning several calendar years, narrowing by dashboard filters, chart (c) context months) are Q-043 and stay as proposed there: the widget and chart (c) use the original date and are not narrowed by the dashboard filters, and the label says "לא מושפע מהסינון".
- Period toggle inside the widget: month | year (FR-CHR-08). Default follows the page period; year default is the current calendar year.
- State "שולם ביתר": when donated exceeds required the big label reads "שולם ביתר ₪250" and the progress bar is full with an extra segment; the text states it (FR-CHR-04 AC).
- Carried balance direction is text: "חייבים" / "שולם ביתר".
- If the carried balance is zero: line hidden.
- Basis note: "לפי תאריך מקורי" (fixed, D-041).
- Click on a figure (required, base, donated) opens the drill-down list on the Charity page (FR-CHR-09).
- Empty (no flagged income yet): "עוד אין הכנסות מסומנות במעשר בתקופה הזו." with a link to rules.

### E. Chart (b): income vs expenses per month, with net (FR-DASH-09b)
- Paired bars per month (income, expenses) and a net line with markers. Series differ by position (side by side), fill (solid vs hatched for expenses) and marker shape on the net line, as well as color. Direct labels on the latest month; others on hover/focus. Time axis runs right to left in RTL. Table toggle.
- The range is the selected period; when the period is one month, the chart shows that month and the 5 before it for context (decided, D-110; label "last 6 months"), since a single bar pair is not a chart. If the owner prefers strict period only, see Q-043.
- Click a month: the page period switches to that month (breadcrumb "חזרה לשנה").

### F. Chart (c): charity per month (FR-DASH-09c)
- Bars: required vs donated per month; line: running balance (positive = owed). A zero baseline is drawn; area above zero labelled "חייבים", below "שולם ביתר" in text. Table toggle. Same RTL axis rules.

### G. Tables
Tabs: **קטגוריות** (default) and **חודש × קטגוריה** (FR-DASH-05).
- **Categories table**: columns: category (tree: parent expands to sub, sub expands to transactions), count, income, expenses (net), net, % of total expenses, ma'aser portion optional. Every column sortable and filterable via the data table (FR-XC-01). Group by: category | provider | month (FR-DASH-04), a segmented control; month grouping uses the date basis.
- Expanded sub category shows the transactions inline (compact) with "פתיחה ברשימת התנועות" link.
- **Matrix**: rows categories (parent expandable), columns months of the period/year, last column total; cells are numbers, empty cells "–". Cell click filters Transactions to that category and month. Follows the date basis (FR-DATE-05). The legacy reconciliation is in the Migration screen, not here.
- Totals row follows the filtered set (FR-XC-02); group subtotals sum to the total.
- Internal transfers are not in these tables (excluded, FR-CAT-04) but the quiet line links to them.

## 3. States

| State | Behavior |
|---|---|
| First visit, no data | Strip shows step ① as the only active step. Tiles show "–". Big empty state in the content area: "עוד אין נתונים. כדאי להתחיל בייבוא קובץ מהבנק או מכרטיס האשראי." [לייבא קובץ] [להעביר היסטוריה מהגיליון] (the second opens the migration wizard). |
| Loading | Skeleton of tiles, charts and tables at their final positions. Strip loads first. |
| Period has no data | Tiles "₪0.00", charts show "אין נתונים לתקופה"; the strip is still meaningful. A suggestion: "לעבור לחודש האחרון עם נתונים". |
| Filtered to nothing | "אין תנועות שמתאימות לסינון" with [נקה סינון]. |
| Partial | Each widget has its own error with [לנסות שוב]; dependent totals show "לא זמין". |
| Error | Banner at the top, page shell remains. |
| Success (month complete) | Strip in the complete state, static `slot.success.month`. |

## 4. Interaction details
- Changing period, basis or filters updates every widget together; a thin progress bar shows recomputation, and numbers are not replaced by spinners (they dim).
- Basis switching animates nothing (reduced motion); changed values are briefly outlined (not only highlighted by color) – a small "עודכן" live-region message is announced.
- Numbers use the formatting rules of the overview (§5.3). Amounts follow the display convention (exact values, never rounded; see overview §5.3). Percentage labels (shares, progress) are display-only ratios, not amounts: they are never used in any calculation, and the exact figures sit beside them.
- Everything on the page has a keyboard path: strip steps, tiles, chart toggles, bars, table tree (`←/→` expand/collapse follow RTL visual direction).

## 5. Acceptance hooks (UX-level)
- Every chart total equals the table total for the same filters and basis (FR-DASH-09 AC): both read from one computed dataset, and the chart table-view shows the same numbers.
- The unclassified tile equals the To classify badge and queue count (FR-DASH-06, FR-RUL-06).
- The basis control is visible in every state of the page, including loading and error.

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
- 2026-12-20: Charity widget big number includes the carried balance; period-only remaining shown as a smaller line (D-108, accepted M4 divergence D-119).
