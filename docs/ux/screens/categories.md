# Screen: Categories

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **קטגוריות** (under ניהול). Wireframe: [categories.html](../wireframes/categories.html).

**Purpose.** Maintain the two-level category tree (parent / sub) for income and expenses, understand where each is used, and change structure without surprises.

**PRD coverage.** FR-CAT-01..04, FR-CAT-05 (decided: D-056, ADR 0018; UX screens pending), FR-MGT-01, FR-MGT-06, FR-XC-01, D-045, D-046, BR-18. Aligned with the owner decisions of 2026-12-16 (PRD PR #2).

## 1. Layout

```
Page header: קטגוריות                [חיפוש]                    [ + קטגוריית אב ]  [ + תת קטגוריה ]
Tabs:        ( הוצאות )  ( הכנסות )
Tree table:  ⠿ | שם | סוג | תנועות | כללים | מאושרות | ⋮
   ▾ מזון                                   expense   1,204    38     1,100
        מכולת                                         812      21     760
        קפה ומסעדות                                   392      17     340
   ▸ דיור
   ▾ לא מסווג  🔒  (מערכת)
   ▾ העברה פנימית 🔒 (מערכת)  "לא נכללת בסיכומים"
   ▾ צדקה 🔒 (מערכת)  "משמשת לחישוב סכום שנתרם"
```
- Parents expand to subs (`←/→` follow the RTL visual direction). A flat table view toggle ("תצוגה שטוחה") lists every sub category with its parent as a column, which makes sorting and filtering by any column possible (FR-XC-01). Tree view still sorts/filters at each level.
- Columns: name, kind (income/expense), transaction count, rule count, approved-transaction count; each filterable and sortable. Counts link to Transactions or Rules filtered by this category.
- Reserved categories (unclassified, internal transfer, charity) carry a lock icon and the text "קבועה"; their rename and delete controls are disabled with a tooltip, and trying to delete shows the message of FR-CAT-03 ("הקטגוריה ... היא קטגוריה קבועה של המערכת ואי אפשר למחוק אותה."). Adding sub categories under reserved parents is not offered (**Q-UX-13**: can reserved categories be renamed? PRD says only "cannot be deleted").

## 2. Actions

### Add
Parent: name (required, unique within kind). Sub: name, parent (picker), kind inherited. Inline row creation; `Enter` saves, `Esc` cancels. Duplicate names get "כבר קיימת קטגוריה בשם הזה".

### Rename: UX spec pending (decided in D-056)
**UX SPEC PENDING (rules decided: D-056, ADR 0018; renaming is always allowed and relabels everywhere).** Placeholder in the UI: the row menu shows "שינוי שם" disabled with the text "בתכנון" and a tooltip "הפעולה בתכנון ותתווסף בהמשך". Final screens are still to be specified by UX. Decided behavior: a category can be marked "מבוטלת מעכשיו" with a **replacement category** that charts and reports use (new transactions can no longer be assigned to it). UX needs from that design: how a cancelled category appears in lists, pickers (hidden for new assignment, still shown on old rows), the Overview (reports use the replacement) and in history.

### Re-parent a sub category (D-045, FR-CAT-02)
Always possible, and it applies to **all** transactions of the sub category, approved ones included. There are no split parents.
- Drag a sub onto another parent, or "העברה לאב אחר..." from the menu → impact preview (level 2, [global patterns §3](global-patterns.md)): "מ-׳מזון׳ ל-׳בילויים׳: ישתנה האב של 392 תנועות (52 לא מאושרות, 340 מאושרות)." It shows the effect on category totals per period (before/after of the two parents) so the person sees what moves in the reports. There is no "include approved" option here, because the change always applies to all.
- The primary button repeats the size: "להעביר 392 תנועות". Approved transactions stay approved, and the change is audited with before and after (NFR-AUD-01).
- Result summary: "האב של 392 תנועות שונה."

### Delete and merge: UX spec pending (decided in D-056)
**UX SPEC PENDING (rules decided: D-056, ADR 0018: cancel with a replacement, delete only if never used, no merge).** The earlier "safe delete" (reassign usages first, FR-CAT-05) is withdrawn and must not be built. Placeholder in the UI: "מחיקה" and "מיזוג" are disabled with the text "בתכנון". The reserved categories still cannot be removed or renamed. A cancelled-from-now-on category with a replacement (D-046, D-056) is the decided behavior; its screens (the cancel dialog, the replacement picker, the display of cancelled categories) are still to be specified by UX.

## 3. Fields (add / edit drawer)

| Field | Control | Validation |
|---|---|---|
| שם | text, `dir="auto"` | required, unique under the same parent |
| קטגוריית אב | picker | required for sub categories; one parent only (FR-CAT-01) |
| סוג | read only after creation (income/expense) | - |

## 4. States

| State | Behavior |
|---|---|
| Fresh install | The reserved categories exist; hint "אפשר להעביר את הקטגוריות מהגיליון או להתחיל ליצור." |
| Search no results | standard |
| Loading / error / partial | standard, counts column may show "..." |
| Reserved action attempted | message of FR-CAT-03 inline |
| Rename, delete, merge | disabled with "בתכנון" (pending, D-046) |
| Success | "הקטגוריה נוספה" toast; changes appear in the dashboard immediately (FR-MGT-01 AC, no refresh) |

## 5. Keyboard
`↑/↓` focus · `←/→` collapse/expand (visual direction) · `Enter` open edit · `Alt+↑/↓` reorder within parent (order is for display only; sorting alphabetically is available as a toggle).

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
