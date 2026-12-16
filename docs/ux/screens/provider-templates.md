# Screen: Provider templates

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **תבניות ספקים** (under ניהול). Wireframe: none in V1 (low priority; rarely used).

**Purpose.** View and edit how each provider's file columns map to the unified transaction format, so a changed export format can be fixed without a developer.

**PRD coverage.** FR-IMP-03, FR-IMP-04, FR-MGT-03, FR-XC-01, R-001.

## 1. List
Data table, one row per provider (6 in V1): ספק, סוג (בנק / כרטיס), פורמט תאריך (MM/DD/YYYY or DD/MM/YYYY), שורות לדילוג, עמודת זכות נפרדת (כן/לא), עודכן לאחרונה, מצב (`מוכנה` / `ממתינה לדוגמה`, the latter for providers whose sample is missing, Q-007). Every column filterable and sortable.

## 2. Edit template (page with two columns)
Left/end: form; right/start: a **live preview** of the mapping against a small sample.

Fields (FR-IMP-03):

| Field | Control | Notes |
|---|---|---|
| ספק | read only | |
| סוג | radio: בנק / כרטיס אשראי | bank-vs-card flag |
| פורמט תאריך | select (DD/MM/YYYY, MM/DD/YYYY) | Discount defaults to MM/DD/YYYY, others DD/MM/YYYY (display only as help text) |
| שורות כותרת לדילוג | number | |
| עמודת תאריך (בכרטיס אשראי: תמיד תאריך הקנייה, D-047), תיאור, סכום, מזהה כרטיס/חשבון | column pickers: by column letter or header name | |
| עמודות לכרטיס אשראי (רשות): מספר תשלום, סך התשלומים, תאריך חיוב (D-059) | column pickers | |
| עמודת זכות (לבנקים עם חובה וזכות בעמודות נפרדות) | column picker, optional | |

Preview: the person drops a sample file (kept only transiently, never stored, FR-IMP-11) and sees the first 10 rows mapped with the parsed date, amount and sign, and unparseable rows flagged. Message: "השינוי משפיע על הייבוא הבא בלבד. תנועות קיימות לא משתנות." (FR-IMP-04 AC).

Save is level 1; a template used by recent imports shows "בשימוש בייבוא מ-<date>".

## 3. States
Standard. Missing template: "התבנית עוד לא מוכנה. כדי להשלים אותה נדרש קובץ לדוגמה מהספק." plus [לצרף קובץ לדוגמה] (transient preview only).

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-16: Card templates: purchase date is the date; installment number and billing date columns are mapped when the file has them (D-047, D-059).
