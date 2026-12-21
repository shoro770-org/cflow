# Screen: Classification rules

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **כללי סיווג** (under ניהול). Wireframe: [rules.html](../wireframes/rules.html).

**Purpose.** Let the household see, understand and tune the ordered rules that classify transactions, and apply changes safely to existing transactions.

**PRD coverage.** FR-RUL-01..04, 07, 09, 10, FR-MGT-02, FR-MGT-05/06, FR-APR-03/04, FR-CHR-07, FR-XC-01, R-003, D-005, D-006.

## 1. Layout

```
Page header: כללי סיווג            [חיפוש מילת מפתח / קטגוריה]            [ + כלל חדש ]
Tabs:        ( הוצאות · 301 )  ( הכנסות · 6 )
Explainer (dismissible, first visit, then a ? link):
   "הכלל הראשון ברשימה שמתאים לתיאור התנועה הוא זה שקובע. לכן הסדר חשוב. תנועה שלא מתאימה לאף כלל נשארת לא מסווגת."
Tester bar:  [ בדיקת תיאור:  ____________ ]  → result card (see §3)
Table:       ⠿ | # | מילת מפתח | קטגוריה | דגל מעשר | משפיע על | ⋮
Bottom:      "שינויים ששמורים לא משנים תנועות קיימות עד שמחילים אותם."   [ להחיל כללים על תנועות... ]
```
Income and expense rules are separate ordered lists in separate tabs (FR-RUL-01). A rule is matched only within its own list; the tab explains this in the explainer.

## 2. The ordered list
Columns (all filterable and sortable, FR-XC-01; sorting by anything other than position is a **view only** and shows a notice "מיון זמני. הסדר האמיתי הוא לפי העמודה #" with a [חזרה לסדר הכללים] link; drag and reorder are disabled while the list is sorted by another column or filtered):

| Column | Content | Filter type |
|---|---|---|
| (drag handle) | ⠿ | none (exception) |
| # | position number (this is the real order) | number range |
| מילת מפתח | keyword in a pill, `dir="auto"`, leading/trailing spaces visible as "·" | text |
| קטגוריה | "אב › תת" | list |
| דגל מעשר | `מסומן` / `לא מסומן` | yes/no |
| משפיע על | number of existing transactions that currently get this category from this rule (computed, links to them) | number range |
| מצב | tags: `כלל מערכת` (the seeded bit/paybox rule), `מוצל` (shadowed), `לא מתאים לכלום` (matches nothing) | list |
| (actions) | עריכה, שכפול, העברה, מחיקה | none (exception) |

- **Reorder**: drag by the handle; **or** keyboard: select the row, `Alt+↑/↓` moves one step, or "העברה למיקום..." in the row menu opens a number field. Every reorder is saved after a short debounce and shown with "הסדר נשמר". It is not applied to transactions yet (see §5).
- **Seeded rules (D-062, FR-RUL-04)**: the early payment-app rules match the **whole words** "bit" and "paybox" (case-insensitive), not substrings, so words such as "orbit" or "debit" are not caught. They carry the tags `כלל מערכת` and `מילה שלמה`, with the explanation "מסמן בכוונה תנועות מאפליקציות תשלום כלא מסווגות, כדי שיסווגו ידנית. מתאים רק למילה שלמה." They are editable like any rule, but moving one below another rule or deleting it opens a level 2 confirmation restating the purpose (**proposal, Q-051 open**). The rest of the rules are plain substring (D-005). Whether users can mark their own rules as whole word, and how the legacy sheet's own payment-app rules migrate, are open (Q-074): no control for it is designed in V1.
- **Shadowed rule** (UXD-06, **Proposal**): a rule whose keyword can never be the first match because an earlier rule's keyword is contained in it or equal to it is tagged `מוצל על ידי #12` with a link. This is the visible mitigation of R-003 (rule order sensitivity). The tag is an informational computation; it never changes behavior.
- Empty keyword is rejected (FR-RUL-03): "יש להזין מילת מפתח."

## 3. Rule tester and "first match" explanation
Text box "בדיקת תיאור": paste or type a description, with an option to pick from recent transactions (search). Result card:
```
התאמה ראשונה: #42 ׳קפה׳ → מזון › קפה ומסעדות · דגל: לא מסומן     ← this one decides
גם מתאימים (לא נבחרו):  #118 ׳קפה נמרץ׳ · #203 ׳נמרץ׳                 ← greyed, with their positions
```
- If none matches: "אין התאמה. התנועה תהיה לא מסווגת."
- Matching is case-insensitive substring (FR-RUL-02), except rules in whole-word mode (the seeded payment-app rules), which match only whole words and are tagged "מילה שלמה" in the result; the tester highlights the matched part inside the description and in the keyword.
- The same card appears in the transaction drawer ("למה הקטגוריה הזו?").

## 4. Add / edit a rule (side drawer)
Fields:

| Field | Control | Validation |
|---|---|---|
| מילת מפתח | text, `dir="auto"` | required, non-empty after trim ("יש להזין מילת מפתח."); an exact duplicate of an existing keyword in the same list is blocked with "כבר קיים כלל עם אותה מילה (#37)" and a link to it (**Proposal**, UXD-16; migration removes exact duplicates, so new ones should not appear) |
| קטגוריה | combobox "אב › תת"; **active** categories of the right kind only (cancelled categories are not offered, ADR 0018) | required |
| דגל מעשר | switch with text `מסומן` / `לא מסומן`; the helper text: "הדגל נקבע לכל כלל בנפרד. כללים באותה קטגוריה יכולים להיות שונים." (FR-CHR-07, never auto-set from the category) | - |
| מיקום | "בראש הרשימה" / "אחרי כלל..." (picker) / number | default: UXD-12: ask with a preview, default top of the list |

Position default changed by D-132: a new rule goes right after the system rules ("bit", "paybox") of its list, not the top as the table row says; top, end and a number stay offered.

Live feedback panel while typing the keyword: "מתאים ל-14 תנועות: 9 לא מסווגות, 4 מסווגות אחרת, 1 מאושרת." and a **shadow warning** when an earlier rule catches the same text. Save is allowed regardless.

Save → toast "הכלל נשמר" and a follow-up bar "להחיל על תנועות קיימות?" ([להחיל...] / [לא עכשיו]).

## 5. Re-apply rules (FR-RUL-09, FR-RUL-10, FR-MGT-05)
The follow-up bar or "להחיל כללים על תנועות..." opens a scope step then the impact preview ([global-patterns §3](global-patterns.md)):
1. **Scope** (radio): "תנועות שלא סווגו" · "תנועות שאינן מאושרות בתקופה: [period]" · "תנועות לפי הסינון הנוכחי ברשימת התנועות" · "תנועות שנבחרו".
2. **Preview**: `ישתנו N` · `ללא שינוי M` · `ידולגו: ידניות X, מאושרות Y`. Before/after list. Tick "לכלול גם תנועות מאושרות" is off by default; turning it on shows that N' approved transactions would change, they stay approved, and the change will be audited with before/after (FR-APR-04) and escalates to level 3 (red button).
3. **Result summary** ("שונו 14, ללא שינוי 301, דולגו 25 כי הן ידניות או מאושרות").
Manual transactions are always skipped (FR-RUL-05); the preview offers no way to include them (the only way is the per-transaction override or clearing its manual mark).

## 6. Delete a rule
Level 2: "למחוק את הכלל #42 ׳קפה׳? הוא משפיע על 31 תנועות. התנועות לא ישתנו, אבל סיווג עתידי שלהן יהיה אחר." The deletion changes no existing transaction by itself (FR-APR-03); applying changes is always the explicit re-apply step.

## 7. States

| State | Behavior |
|---|---|
| Empty list (new system, nothing migrated) | "עוד אין כללים. אפשר ליצור כלל חדש או להעביר את הכללים מהגיליון." [כלל חדש] [להעביר היסטוריה] |
| No search results | "אין כללים שמתאימים" with clear link; search finds all rules containing the text in keyword or category (FR-MGT-02 AC) |
| Loading | skeleton rows; the list is virtualized (about 300 rows) |
| Error | banner with retry |
| Partial | counts "משפיע על" may be loading and show "..." without blocking edits |
| Save failure | inline message at the row/drawer; order unchanged |

## 8. Keyboard
`↑/↓` focus row · `Enter` edit · `Alt+↑/↓` move rule · `Delete` delete (opens confirm) · `N` new rule · `/` search · `T` focus tester.

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
- 2026-12-21: Position default: right after the system rules (D-132).
