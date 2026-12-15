# Screen: Categories

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **קטגוריות** (under ניהול). Wireframe: [categories.html](../wireframes/categories.html).

**Purpose.** Maintain the two-level category tree (parent / sub) for income and expenses, understand where each is used, and change structure without surprises.

**PRD coverage.** FR-CAT-01..05, FR-MGT-01, FR-MGT-06, FR-APR-03, FR-XC-01, D-032, BR-18.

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

### Rename (D-032: relabel everywhere)
Inline edit. Effect text beside the field: "השינוי משנה רק את השם, בכל מקום. הסכומים לא משתנים." Applies immediately (level 1, undo toast). Approved transactions are unaffected because they reference the category, not its text.

### Re-parent a sub category (D-032, FR-APR-03)
Drag a sub onto another parent, or "העברה לאב אחר..." from the menu → impact preview (level 2):
- "מ-׳מזון׳ ל-׳בית׳": `יעברו 120 תנועות לא מאושרות` · `ייוותרו תחת האב הקודם 1,100 תנועות מאושרות`.
- Explanation in plain words: "תנועות מאושרות שומרות את האב שהיה להן כדי שהדוחות שלהן לא ישתנו."
- Option "לכלול גם תנועות מאושרות" (off by default) with before/after list and the red button when on (FR-APR-04).
- After apply, the sub category with a split shows a status tag "מפוצלת בין אבות" and a link "לראות תנועות תחת האב הקודם". Q-UX-05 documents why this can confuse and proposes a banner on the Overview table.

### Delete (FR-CAT-05, safe delete)
- If unused: simple level 2 confirm "למחוק את הקטגוריה ׳חיות׳? לא בשימוש."
- If used: dialog "הקטגוריה בשימוש ב-120 תנועות וב-4 כללים. לפני המחיקה צריך להעביר אותם." with a picker "להעביר ל..." (same kind; parent shown) and an impact preview: transactions by status (unapproved N, approved M, manual K). Approved ones are protected by default (FR-APR-03: "category remove" counts as a change that doesn't alter approved transactions). So to delete a used category, the person must either include approved transactions (explicit, level 3) or first reassign them elsewhere. The dialog states "כדי למחוק צריך להעביר גם את 30 התנועות המאושרות" and the tick "להעביר גם תנועות מאושרות (יישארו מאושרות)" is required to proceed. This tension is listed as PRD issue P-02 in open-questions.
- Deleting a parent with subs: the dialog first asks what to do with the subs (move them to another parent or delete them following the same rules).

### Merge (FR-APR-03 mentions "merge")
"מיזוג עם..." is a menu item for a sub category: choose the target, impact preview as for delete-with-reassign, source removed afterwards. Offered because the PRD lists merge among changes protecting approved rows.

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
| Success | "הקטגוריה נוספה" toast; changes appear in the dashboard immediately (FR-MGT-01 AC, no refresh) |

## 5. Keyboard
`↑/↓` focus · `←/→` collapse/expand (visual direction) · `F2` rename · `Enter` open edit · `Delete` delete · `Alt+↑/↓` reorder within parent (order is for display only; sorting alphabetically is available as a toggle).

## Changelog
- 2026-12-15: Initial draft (UX designer).
