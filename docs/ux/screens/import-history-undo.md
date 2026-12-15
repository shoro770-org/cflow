# Screen: Import history and undo

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **היסטוריית ייבוא** (tab inside ייבוא). Wireframes: [import-history.html](../wireframes/import-history.html) and [import-undo.html](../wireframes/import-undo.html).

**Purpose.** See every import with enough detail to recognize a file for certain, review what it added, and undo a wrong import safely.

**PRD coverage.** FR-IMP-10, FR-IMP-13, FR-APR-08, FR-XC-01, NFR-AUD-01, D-019, D-021, D-037, D-042.

## 1. History list

Data table (all columns filterable and sortable, FR-XC-01; filterable by status and reason, FR-IMP-13 AC). One row per import, newest first.

| Column | Content | Filter type |
|---|---|---|
| סטטוס | `הושלם` (check) / `בוטל` (undo icon + text) | list |
| זמן ייבוא | date and time | date range |
| ספק | provider (+ account/card nickname when the file carries one) | list |
| קובץ | file name, `dir="auto"` (shown here only; never in logs or errors) | text |
| טווח בקובץ | earliest to latest transaction date found | date range (two fields) |
| תאריך ייצוא | export date and time from the provider's system, empty if not in file | date range |
| נוספו | count | number |
| דולגו (כפולות) | count | number |
| לא נקראו | count | number |
| סיבת ביטול | text (only for undone) | text |
| בוטל על ידי / בזמן | user and time (only for undone) | list / date |
| (actions) | פרטים, תנועות, ביטול ייבוא | none (exception) |

Quick views: הכול · פעילים · מבוטלים.

An undone entry stays in the list with the "בוטל" label, its reason, who and when, and its original metadata (FR-IMP-13 AC). Row text is muted but fully readable; counts show the figures at import time, and the "תנועות" action is disabled with the explanation "התנועות הוסרו בביטול".

## 2. Import details (drawer or full page)

Header: provider, file name, status, import time, user.
Sections:
1. **טווח**: start and end dates from the file, export date/time.
2. **ספירות**: added, duplicates skipped, unparseable, with a link to the transactions that carry this import's reference (FR-IMP-10 AC "selecting a batch lists its transactions") and a list of the unparseable rows (row number and reason).
3. **התנועה הראשונה והאחרונה בקובץ** shown in full as parsed: date, amount, description, provider/account or card, reference when present. A caption: "אלה השורות הראשונה והאחרונה בקובץ, כפי שהן הופיעו בו, לזיהוי הקובץ."
4. **מצב נוכחי** (active imports only): "מתוך 212 תנועות: 190 מאושרות, 5 שונו ידנית, 17 ממתינות." (informs the undo decision; derived, **Proposal**).
5. **ביטול** (if undone): reason, time, user.
Actions: [לראות את התנועות] [לאשר את הייבוא] [ביטול ייבוא] (red outline, not filled; the primary of this screen is the list itself).

## 3. Undo import dialog (level 3, UXD-04)

Opened from the list row, the details page and the import report. Wide modal (720 px).

```
ביטול ייבוא: כאל, 01.12.2026   (קובץ: <name>)
יימחקו כל 212 התנועות של הייבוא הזה.              ← the single most important sentence

⚠ תנועות ששונו ידנית (3)          [expand: table]
   15.11  מכולת הפינה  −120.00 ₪   קטגוריה שונתה ידנית, ההערה עודכנה
   ...
⚠ תנועות מאושרות (5)              [expand: table]
   ...                                               (a row can appear in both lists; each list is its own table)

הסיבה לביטול (רשות)  [____________________________]

☐ הבנתי שהתנועות האלה יימחקו ולא ניתן לשחזר אותן
[ לא, לחזור ]                                  [ לבטל ייבוא ולמחוק 212 תנועות ] (red)
```
- Lists: each manually modified row (category, flag or notes changed by the user) and each approved row is listed **individually** with date, description, amount and what was changed (FR-IMP-13 AC). Each list is a data table (sortable and filterable), open by default when it has up to 10 rows, collapsed with the count when larger. If both lists are empty: a calm line "אף תנועה בייבוא הזה לא שונתה ידנית ולא אושרה."
- The tick box must be ticked before the red button is enabled. Focus starts on "לא, לחזור".
- The reason field is optional, `dir="auto"`, placeholder "למשל: קובץ של חודש אחר" (FR-IMP-13, D-042). Its text is stored with the undone import.
- The explanation of consequence: "זה לא משנה תנועות מייבואים אחרים. אחרי הביטול אפשר לייבא את הקובץ הנכון והתנועות שלו ייחשבו חדשות." (FR-IMP-13 AC re-import works.)
- Running state: the button shows "מבטל..." and the dialog cannot be closed; success closes it.
- Result: toast "הייבוא בוטל. 212 תנועות הוסרו." (no undo action here since an undo is irreversible), the history row switches to "בוטל" with the reason, and Overview figures refresh.
- Failure: the dialog stays with a banner "הביטול לא הושלם. לא נמחקו תנועות." (only if true; atomic).
- A cancelled import (button "לא, לחזור" or Esc) changes nothing (FR-IMP-13 AC).

Edge cases:
- **Already undone**: the action is hidden; the details show the undo record.
- **Batch rows modified by someone else while the dialog is open**: stale handling per [global-patterns §3 point 6](global-patterns.md); lists refresh before the red button works.
- **Batch with zero added rows** (a duplicates-only file): undo says "בייבוא הזה לא נוספו תנועות. ביטול ירשום אותו כמבוטל בלבד." and the red button reads "לבטל ייבוא".
- **Wide effect**: if the batch is the first batch ever (everything in the ledger), a second line "זה הייבוא היחיד. אחרי הביטול ייגמרו התנועות מהתקופה."

## 4. States

| State | Behavior |
|---|---|
| Empty | "עוד לא בוצע ייבוא." [לייבא קובץ] |
| No results for filter | standard |
| Loading / error | standard |
| Partial | list loads, details of one row fail: retry inside the drawer |
| Success | undo result as above |

## 5. Keyboard
Standard table keys; `Enter` opens details; in the dialog `Tab` order: lists → reason → tick box → cancel → confirm; `Esc` closes unless running.

## Changelog
- 2026-12-15: Initial draft (UX designer).
