# Screen: Provider templates

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **תבניות ספקים** (under ניהול). Wireframe: none in V1 (low priority; rarely used).

**Purpose.** View and edit how each provider's file columns map to the unified transaction format, so a changed export format can be fixed without a developer.

**PRD coverage.** FR-IMP-03, FR-IMP-04, FR-MGT-03, FR-XC-01, R-001.

## 1. List
Data table, one row per provider (5 in V1: Discount, Poalei Agudat Israel, Cal, Isracard, Max; no other provider, D-071): ספק, סוג (בנק / כרטיס), תבנית תאריך (טקסט כפי שבקובץ, למשל dd.mm.yy, dd-mm-yyyy, MM/DD/YYYY), שורות לדילוג, עמודת זכות נפרדת (כן/לא), עודכן לאחרונה, מצב (`מוכנה` / `ממתינה לדוגמה`, the latter for providers whose sample is missing, Q-007). Every column filterable and sortable.

## 2. Edit template (page with two columns)
Left/end: form; right/start: a **live preview** of the mapping against a small sample.

Fields (FR-IMP-03):

| Field | Control | Notes |
|---|---|---|
| ספק | read only | |
| סוג | radio: בנק / כרטיס אשראי | bank-vs-card flag |
| תבנית תאריך | text pattern with a live example | dates in the files are **text** in provider-specific patterns, including two-digit years (Isracard `dd.mm.yy`, read as 20yy; Max `dd-mm-yyyy`); Discount `MM/DD/YYYY` (import-formats.md) |
| שורת הכותרת | row number or a header-text marker | the template skips the preamble above it |
| סוף הנתונים (שורת סיכום) | stop rule: first row whose first cell is empty or equals a marker (for example the Hebrew word for total) | footer and totals are ignored, never reported as unparseable |
| מקור זיהוי החשבון | per-row column (Max: card last digits) or a pattern on a named preamble cell (Isracard: one card per file) | digits are used only to map to the household's account and are never displayed |
| סכום ומטבע | "סכום חיוב" is the ledger amount; "מטבע חיוב" must be the shekel | other currencies are reported as unparseable |
| אסמכתה / מספר שובר | mode: none / check (stored, not part of the ID) | Isracard voucher number is a candidate only (D-049) |
| שורות כותרת לדילוג | number | |
| עמודת תאריך (בכרטיס אשראי: תמיד תאריך הקנייה, D-047), תיאור, סכום, מזהה כרטיס/חשבון | column pickers: by column letter or header name | |
| עמודות לכרטיס אשראי (רשות): מספר תשלום, סך התשלומים, תאריך חיוב (D-059) | column pickers | |
| עמודת זכות (לבנקים עם חובה וזכות בעמודות נפרדות) | column picker, optional | |

Preview: the person drops a sample file (kept only transiently, never stored, FR-IMP-11) and sees the first 10 rows mapped with the parsed date, amount and sign, and unparseable rows flagged. Message: "השינוי משפיע על הייבוא הבא בלבד. תנועות קיימות לא משתנות." (FR-IMP-04 AC).

Save is level 1; a template used by recent imports shows "בשימוש בייבוא מ-<date>".

## 3. States
Standard. The holder name in a preamble is never read. Missing template: "התבנית עוד לא מוכנה. כדי להשלים אותה נדרש קובץ לדוגמה מהספק." plus [לצרף קובץ לדוגמה] (transient preview only).

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-16: Card templates: purchase date is the date; installment number and billing date columns are mapped when the file has them (D-047, D-059).
- 2026-12-16: Providers are Discount, Poalei Agudat Israel, Cal, Isracard, Max (Amex is not a provider, D-071); import UI aligned with reference/import-formats.md.
