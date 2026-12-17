# Screen: Categories

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **קטגוריות** (under ניהול). Wireframe: [categories.html](../wireframes/categories.html).

**Purpose.** Maintain the two-level category tree (parent / sub) for income and expenses, understand where each is used, and change structure without surprises.

**PRD coverage.** FR-CAT-01..04, FR-CAT-05, FR-MGT-01, FR-MGT-06, FR-XC-01, FR-APR-03; D-045, D-046, D-056; ADR 0018 (parent derived at read time, cancel with replacement), BR-18.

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
- Reserved categories (unclassified, internal transfer, charity) carry a lock icon and the text "קבועה"; they can be renamed (label only; their function is tied to an internal marker, D-056) but cannot be cancelled, deleted, or used as a replacement; trying to delete or cancel shows the message of FR-CAT-03 ("הקטגוריה ... היא קטגוריה קבועה של המערכת ואי אפשר למחוק אותה."). Adding sub categories under reserved parents is not offered (UXD-17).

## 2. Actions

### Add
Parent: name (required, unique within kind). Sub: name, parent (picker), kind inherited. Inline row creation; `Enter` saves, `Esc` cancels. Duplicate names get "כבר קיימת קטגוריה בשם הזה".

### Rename (D-056, ADR 0018 section 6)
Always allowed, inline (`F2`). It relabels the category everywhere; no totals change. Effect text beside the field: "השינוי משנה רק את השם, בכל מקום. הסכומים לא משתנים." The name must be unique among siblings of the same kind, case-insensitive: "כבר קיימת קטגוריה בשם הזה". Level 1 (undo toast), audited.

### Re-parent a sub category (D-045, ADR 0018 section 1)
Always possible; applies to **all** transactions of the sub category, approved ones included; a sub category has exactly one parent in every view (the parent is derived at read time, no transaction is rewritten).
- Drag a sub onto another parent, or "העברה לאב אחר..." → **impact preview** ([global patterns §3](global-patterns.md)) with explicit confirmation. Because past reports change retroactively, the preview shows **per year** the totals of the old parent and of the new parent, before and after, plus "ישתנה האב של 392 תנועות (52 לא מאושרות, 340 מאושרות)". There is no "include approved" option: it always applies to all.
- Primary button repeats the size: "להעביר 392 תנועות". Approved transactions stay approved; the change is audited (old parent, new parent, optional reason, number of transactions affected).
- Result: "האב של 392 תנועות שונה."

### Cancel "from now on" with a replacement (D-046, D-056, ADR 0018 sections 2-4)
Menu item "לבטל מעכשיו..." on a **sub** category (not on reserved categories; not on parents).
```
ביטול ׳מכולת׳ מעכשיו
תנועות חדשות לא יוכלו להשתמש בה. תנועות ישנות נשארות עם הקטגוריה המקורית, אבל דוחות וגרפים יציגו אותן תחת קטגוריית ההחלפה.
קטגוריית החלפה  [ picker: תתי קטגוריות פעילות מאותו סוג, ללא קטגוריות קבועות ]
כללים שיועברו אוטומטית לקטגוריית ההחלפה (21):  [expand: table: #, keyword, flag]
השפעה על דוחות (תצוגה מקדימה): לכל שנה, סכומי "מכולת" ו-"קניות" לפני ואחרי    [table]
סיבה (רשות)  [__________]
☐ הבנתי שדוחות עבר ישתנו
[ ביטול ]                                  [ לבטל את ׳מכולת׳ ולהעביר 21 כללים ]
```
- Replacement is required; options are active, non-reserved sub categories of the same kind, not the category itself. A chain is allowed (if the replacement is cancelled later, reports follow the chain to the first active category).
- The confirmation lists the rules that will be **retargeted** to the replacement (count and rows, FR-RUL), each audited (D-056).
- Level 3 (past reports change retroactively): preview + tick box; the button is the primary color (not red: nothing is deleted).
- After confirming: the category row shows the tag `מבוטלת, מדווחת תחת <replacement>`; it is hidden from every picker used for new assignment, but still shown on old rows. In Transactions both the stored category and the **rolled-up** category are columns, each filterable and sortable (ADR 0018 section 2.5); Overview, charts, matrix and cash flow use the rolled-up category.
- **Reactivate**: "להחזיר לפעילות" on a cancelled category → same retroactive-report preview; offer "להחזיר גם את 21 הכללים שהועברו" from the same operation; blocked with a message if an active sibling has the same name.
- **Re-point** the replacement: "שינוי קטגוריית החלפה" with the same preview.

### Delete (D-056)
"מחיקה" is offered only for a category that was **never used** (no transactions, no rules, not a replacement). Level 2 confirm: "למחוק את ׳חיות׳? הקטגוריה לא בשימוש." For a used category the menu item is replaced by "לבטל מעכשיו..." with the explanation "קטגוריה בשימוש אי אפשר למחוק. אפשר לבטל אותה ולבחור קטגוריית החלפה." There is no merge feature: cancel with replacement is the non-destructive merge; physically moving transactions is an ordinary bulk classification (approved rows only through the explicit option of FR-APR-04).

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
| Cancelled category | tag `מבוטלת, מדווחת תחת <replacement>`; counts remain; not selectable for new assignment |
| Used category, delete attempted | replaced by the cancel dialog |
| Success | "הקטגוריה נוספה" toast; changes appear in the dashboard immediately (FR-MGT-01 AC, no refresh) |

## 5. Keyboard
`↑/↓` focus · `←/→` collapse/expand (visual direction) · `F2` rename · `Enter` open edit · `Alt+↑/↓` reorder within parent (order is for display only; sorting alphabetically is available as a toggle).

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
