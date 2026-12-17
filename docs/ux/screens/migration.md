# Flow: History migration (2026)

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **העברת היסטוריה** (under ניהול). One-time guided wizard; stays available (re-runnable safely). Wireframe: [migration.html](../wireframes/migration.html).

**Purpose.** Bring the 2026 classified history and the rules/mapping from the legacy sheets into cflow, and prove the figures match.

**PRD coverage.** FR-MIG-01..05, FR-MIG-07 (owner-run compatibility check), D-048 (06 withdrawn), FR-APR-07, FR-DATE-05, D-011, D-012, D-034, FR-DASH-05, R-004.

The mechanism by which the sheet data reaches the wizard is an Architect decision; this spec assumes the wizard receives it as files or a prepared dataset and shows previews exactly as for imports.

## 1. Wizard (stepper, 5 steps)
**① הסבר → ② כללים וקטגוריות → ③ תנועות → ④ בדיקת תאימות → ⑤ השוואת סכומים**

### ① Introduction
Three short statements:
- "מעבירים מהגיליון: כללי סיווג, מיפוי קטגוריות ותנועות של 2026 עם הסיווג, הדגל וההערות שלהן."
- "הכול מועבר כמו שהוא. שום דבר לא מסווג מחדש."
- "תנועות מסווגות יועברו כמאושרות. תנועות שלא סווגו בגיליון יישארו לא מסווגות וממתינות."
Plus: "אפשר להריץ שוב בלי לשכפל נתונים." Primary [להתחיל].

### ② Rules and categories
- Preview counts: expense rules (about 300), income rules (few), parent categories (about 19), sub categories.
- **Clean-up report** (FR-MIG-03): table of removed rules (exact duplicates, and the empty-keyword rule), each listed with the position and the reason ("כפילות מדויקת של #14", "מילת מפתח ריקה"). Sortable and filterable. Text "הוסרו 7 כללים. כל השאר מועברים בסדר המקורי."
- The migrated rules remain editable afterwards (FR-MIG-03 note); link "לכללי הסיווג".
- Primary [להמשיך] (nothing is written yet) or [להעביר כללים וקטגוריות] if the wizard writes per step. UXD-15: one save at the end of the previews.

### ③ Transactions
- Preview: count and date range of the source (FR-MIG-01 AC), count classified (arrive approved), count unclassified (arrive unapproved, FR-APR-07), count with notes. Legacy **refunds and internal transfers migrate as rows** like any other transaction (D-048), using the same ID algorithm as imports (D-049: the provider reference is optional and not part of the ID); the preview lists their counts separately ("החזרים 41 · העברות פנימיות 18"). How the sheet represents them is the owner's Q-041 and is recorded in the migration specification before the run; if it is not yet known the step shows "ייצוג החזרים והעברות: ממתין לאישור" and run is disabled. No reclassification statement repeated.
- A sample table (first 50) with source category and flag as in the sheet.
- Run button repeats the size: "להעביר 5,230 תנועות". Progress bar with stepwise text during the run (`slot.loading.migration`).
- On a re-run: "ההעברה כבר בוצעה. נוספו 0 תנועות, 5,230 קיימות." (FR-MIG-05 AC, shown as a success state, not an error).

### ④ In-app compatibility check (owner-run, FR-MIG-07, D-048, D-057)
Before the migration is accepted, the owner runs a **dry run in the app** (nothing is written): upload a small real export for a period the legacy sheet also covers (held transiently, never stored, FR-IMP-11; real data never enters the repository or builder sessions). The result is a three-line report: "תואמות לפי מזהה N", "תואמות רק בהשוואה רופפת M (השדות השונים מוצגים כאן במסך)", "ללא התאמה K". Rows matched only loosely list the differing fields side by side. Only pass/fail and counts are recorded. The step ends with `עבר` or `נדרשת התאמה`; when legacy and export differ, the person is pointed to the one-time **adoption step** inside the normal import preview ([import](import.md)). Migrated rows not yet matched carry the text marker "מועבר · טרם הותאם" in lists. Acceptance of the migration waits for this check for the providers where an export exists.

### ⑤ Reconciliation (FR-MIG-02)
```
השוואה בין הגיליון לבין cflow · תמיד לפי תאריך מקורי  (info: "ההשוואה לא מושפעת מתאריכים אפקטיביים ולא מבחירת בסיס התאריך")
✓ הכול תואם: 0 הפרשים                         (success slot.success.reconcile)
or
⚠ נמצאו 3 הפרשים                               [list]
Matrix: קטגוריה × חודש; each cell shows migrated; hover shows source; a differing cell is outlined and carries a "≠" text mark.
Table of differences: קטגוריה | חודש | גיליון | cflow | הפרש
```
- Toggle "תצוגה: הפרשים בלבד | הכול". The matrix and the differences table are data tables (FR-XC-01).
- The reconciliation lists legacy refunds and internal transfers as their own lines (D-048, FR-MIG-02) and shows exact amounts. Q-041 (how the sheet represents them and whether its totals include transfers and unclassified rows) is shown as a note when open.
- Download or print of the report is **Later** (export is out of V1 scope); the report stays viewable in the screen.
- If differences exist: wording points to likely reasons without guessing: "ייתכן שחלק מהתנועות בגיליון לא הועברו, או שהסכומים שונים בגיליון." (R-004) and a link "לראות תנועות בקטגוריה ובחודש", never an automatic fix.

## 2. States

| State | Behavior |
|---|---|
| Not started | Intro + [להתחיל]; Overview shows a link on first visit with no data |
| Preview with problems | Rows that cannot be read are listed with row and reason (same table as import) |
| Running | Progress with stepwise text, cancel disabled once writing starts |
| Completed with zero differences | Success state |
| Completed with differences | Warning state with list |
| Already done | Intro replaced by the summary of the previous run (time, counts, reconciliation result) and [להריץ שוב] |
| Error | Banner: what failed, and whether data was written ("לא נכתבו נתונים" only if true) |

## 3. Keyboard and accessibility
Stepper is status only; each step is a heading; tables standard; the differences matrix announces "הפרש" in text, not by color.

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
