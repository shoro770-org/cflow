# Screen: Import (new import)

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **ייבוא** (tab "ייבוא חדש"; the other tab is import history, [import-history-undo.md](import-history-undo.md)). Wireframe: [import.html](../wireframes/import.html).

**Purpose.** Bring a provider export into the ledger safely: choose the provider, see what will happen, confirm, read the report. Nothing is saved until the person confirms.

**PRD coverage.** FR-IMP-01..11, FR-IMP-12/13 (via history), FR-IMP-14 (credit handling shown in preview), FR-RUL-04, FR-XC-01, NFR-SEC-03, D-010, D-015, D-019.

## 1. Flow (stepper)

The page shows a 3-step stepper (steps run right to left in RTL; the active step has text, a number and a bold style, not only color):
**① קובץ וספק → ② תצוגה מקדימה → ③ דוח**

Browsing away or closing the tab during ② discards the held file (FR-IMP-05, FR-IMP-11); a notice says so: "הקובץ נשמר זמנית רק לצורך התצוגה המקדימה ונמחק אחרי האישור, הביטול או כעבור זמן."

### Step ① File and provider
```
┌ גרירת קובץ לכאן או [לבחור קובץ]         xlsx או csv ┐
└──────────────────────────────────────────────────────┘
Provider:  ( ) Discount  ( ) Poalei Agudat Israel  ( ) Cal  ( ) Isracard  ( ) Max
      (a radio group of provider cards; bank vs card shown as a small label)
[זיהוי אוטומטי: נראה שזה ׳כאל׳.  [כן, כאל]  [לא, לבחור אחר]]
                                                    [ להמשך ] (disabled until file + provider are set)
```
- The provider radio group is **never preselected silently** (FR-IMP-02). After a file is dropped, auto-detect may show a suggestion banner; clicking "כן, כאל" selects it; the person can also pick another provider directly. The "להמשך" button stays disabled with the reason beneath it: "נא לבחור קובץ וספק".
- **What the files look like (import-formats.md)**: Isracard and Max .xlsx files have a preamble above the header row, one header row, the data rows and a footer (a totals row or legal text). The template skips the preamble and stops at the footer; the preview says so in one line "N opening rows and a summary row were skipped. They are not counted as transactions." and never counts them as unparseable. Dates are text in provider patterns (Isracard `dd.mm.yy`, Max `dd-mm-yyyy`); a date that does not fit the template pattern is listed as unparseable with the reason "Invalid date". The card holder's name in the Isracard preamble is never read, stored or shown.
- **Cards in the file**: an Isracard file is **one card** (identified by the last digits in the preamble); a Max file may hold **several cards** ("All cards"). The preview groups rows by the household's card nickname ("Card A · 120 rows", "Card B · 92 rows") and the person confirms the mapping. Digits are never displayed (not even partly): a card that is not yet known appears as "New card in file" with a field "Card name" (nickname), then is remembered.
- **Account / card** (aligned with the Architect's import pipeline, ADR 0017): after the provider, a second select "חשבון / כרטיס" appears only when the file itself does not identify the account; it lists the household's accounts of that provider by nickname (e.g. "כאל · כרטיס א׳") plus "חשבון חדש..." (name it with a nickname). When the file identifies the account, the screen shows it as read-only text and the person can correct it.
- Provider list comes from the templates (FR-IMP-03): Discount, Poalei Agudat Israel (banks); Cal, Isracard, Max (cards). There is no other provider in V1 and none foreseen (D-071). A provider whose template is not ready is shown disabled with "Template not ready yet" and a link to the template screen. The Isracard and Max templates are based on the structure of real sample files ([import-formats.md](../../reference/import-formats.md)); the other providers follow when their samples are used.
- File validation on drop (FR-IMP-01, NFR-SEC-03): type (xlsx/csv), size limit, readable. Failure message: "אפשר לייבא רק קבצי xlsx או csv. לא בוצע שום שינוי בנתונים." File names are shown to the person on this screen but never in error detail text (FR-IMP-11); error messages reference "הקובץ".
- One file per import (one batch per file, FR-IMP-10). If several files are dropped, the screen takes none and says "כדאי לייבא קובץ אחד בכל פעם. אפשר להתחיל מהראשון". UXD-14 proposes a multi-file queue to speed up the monthly routine.

### Step ② Preview (nothing saved yet)
A page-wide banner: "זו תצוגה מקדימה. עדיין לא נשמר דבר."

```
סיכום      [ 212 חדשות ]   [ 38 כפולות (ידולגו) ]   [ 2 לא נקראו ]
קובץ       טווח תאריכים: 01.11.2026 עד 30.11.2026 · תאריך ייצוא: 01.12.2026 08:14 (אם ידוע)
סיווג צפוי 190 לפי כללים · 22 יישארו לא מסווגות (מתוכן 7 ביט/פייבוקס)
אשראי      9 זיכויים נספרים זמנית כהחזרים עד שיסווגו (FR-IMP-14, D-043)
הערות      "טווח התאריכים חופף לייבוא מ-14.11" · "בין הייבוא הקודם של ספק זה (עד 31.10) לבין הקובץ אין פער"
טבלה       [חדשות | כפולות | לא נקראו]  tabs, each a data table
```
- The three summary counts are tabs of the table below. Counts are numbers with text labels.
- **חדשות**: sample of the new rows (first 50 with "להציג הכול" paging), columns: row number, date, description, amount (signed), expected category (by rules; "לא מסווג" when none), flag. Sortable/filterable (FR-XC-01). This is a preview of what the rules will do; no guessing.
- **כפולות**: rows that already exist; per row the matching existing transaction (date, description, amount, its category) and a link to it (FR-IMP-06 AC). Statement: "אלה כבר קיימות ולא ישונו: הסיווג, הדגל, ההערות, התאריך האפקטיבי והאישור שלהן נשארים." (FR-IMP-06 ACs).
- **לא נקראו**: row number and reason, e.g. "שורה 57: תאריך לא תקין", "שורה 61: סכום חסר" (FR-IMP-09). No file name in these messages. The valid rows are still importable after confirmation.
- "סיווג צפוי" and "טווח/חפיפה" are computed from the parsed rows and existing data; they are informational (**Proposal**: derived, no new data stored). The date-range and overlap notes help catch "wrong month" mistakes before commit (J-C).
- **Credits (D-043)**: a credit is income or a refund according to the KIND of the category it lands in; a matching rule decides (income list, then expense list). A credit that matches no rule is "לא מסווג" and is counted **provisionally** (as a refund if the description has the wording "זיכוי" or it is a card credit, otherwise as income) until classified. The preview says so in one line, and the "חדשות" table shows such rows with a "זמני" text chip next to the amount type.
- **Amount precision (D-053)**: a row whose amount has more than two decimals is **not** rounded; it appears in "Not read" with the reason "Amount precision: more than two digits after the decimal point" (reason code `amount_precision`).
- **Foreign currency**: a row whose charge currency is not the shekel is **not** imported silently; it is listed in "Not read" with "Charge currency is not the shekel" (the charge amount is the ledger amount; foreign-currency handling is unverified, import-formats.md).
- **Isracard billing date**: an Isracard row has no per-row billing date. An installment row from Isracard therefore gets no automatic effective date and appears in a short list in the report: "N installments without a billing date. No effective date was set for them." (D-059; import-formats.md "Still to be verified"). Max rows carry a billing date, so Max installment rows get the automatic effective date as described below.
- **Card dates (D-047)**: for a card file the date shown and stored is the **purchase date**, never the billing date; the preview column header says "תאריך קנייה" for card providers.
- **Installments (D-059, FR-DATE-08, FR-IMP-08)**: each installment line is its own transaction with its own row in the preview, shown with "תשלום 3 מתוך 12", the purchase date as its date, and an **automatic effective date equal to the billing date** (source "ייבוא", reason "תשלום"), displayed with the marker "אפקטיבי · אוטומטי". The preview says once: "תשלומים נרשמים כתנועות נפרדות. התאריך האפקטיבי שלהם נקבע אוטומטית לתאריך החיוב ומשפיע רק על תצוגות תזרים. הצדקה נספרת לפי תאריך הקנייה." A count chip "תשלומים 14" appears among the summary details. Setting the effective date for all card rows is off in V1 (D-055); no control for it.
- **Adoption step (D-057, FR-MIG-07), one-time, shown only when relevant**: when an incoming row is not a duplicate by ID but resembles an unmatched legacy (migrated) row (same provider and account, same direction, exact same amount and date, looser description match), the preview adds a tab "התאמות להיסטוריה" next to the others. Summary chips: "כפולות לפי מזהה N · התאמות מוצעות M · חדשות K". Each proposed pair is a **group** shown side by side (legacy row left/start, incoming row right/end) with the differing fields highlighted by text ("תיאור שונה") and per group controls `לאשר` / `לדחות`; plus "לאשר הכול" and "לדחות הכול". Confirmed: the incoming row is **not inserted**; the legacy row takes the incoming row's ID (an audited re-key) and the row stops being marked "מועבר · טרם הותאם". Rejected: the incoming row is inserted as new. Nothing is merged silently; the primary button states all three sizes ("לייבא 212 חדשות ולהתאים 9 שורות היסטוריה"). Installment rows from legacy data always go through this step. The step disappears when no legacy rows remain unmatched.
- **Identical-row groups**: when the file contains rows that look exactly alike (same date, amount and description), the preview lists them as "קבוצות של שורות זהות" with the count per group and the sentence "שורות זהות נחשבות לתנועות נפרדות. אם הקובץ נחתך באמצע יום, ייתכן שחלקן חסרות." (FR-IMP-12, R-007). Informational, never blocking.
- Warnings (non-blocking, text with icon): file range far from the provider's latest import; zero new rows ("הקובץ לא מוסיף תנועות חדשות. כנראה יובא כבר."); all rows unparseable (blocking: the confirm button is replaced by "לא ניתן לייבא").
- Actions: [ביטול] (secondary, discards the file, ledger unchanged) and primary **[לייבא 212 תנועות]**. Back to ① keeps the provider and re-parses when changed ("ספק שונה, הקובץ נקרא מחדש").
- Changing the provider here reruns parsing; the counts update with a short loading state.

### Step ③ Report
```
✓ הייבוא הושלם                                  (static, slot.success.import)
נוספו 212 · דולגו 38 כפולות · לא נקראו 2           (the same counts as the preview; they must match)
מתוכן 22 לא מסווגות                                [ לסווג את ה-22 ]  (primary)
[ לראות את התנועות שנוספו ]  [ לאשר את הייבוא ]  [ ביטול ייבוא ]  [ לייבא קובץ נוסף ]
```
- The report lists: added count, duplicates skipped (with a "הצגה" link to the list incl. the matching existing ID per row), unparseable rows (row number and reason), range, batch label ("ייבוא כאל, 01.12.2026").
- "לאשר את הייבוא" (approve all classified rows of this batch, FR-APR-02) opens the approval preview; unclassified rows are listed as skipped.
- "ביטול ייבוא" is available directly from the report (with the standard undo dialog, [import-history-undo.md](import-history-undo.md)).
- The report remains available in the history; it is not a one-time screen.

## 2. States

| State | Behavior |
|---|---|
| First visit (no imports yet) | Step ① with a short explanation: "מייצאים את הקובץ מאתר הבנק או כרטיס האשראי, בוחרים כאן ספק, ורואים תצוגה מקדימה לפני שמשהו נשמר." |
| Parsing | Stepwise status: "קורא את הקובץ" → "בודק כפילויות" → "מסווג". `slot.loading.import`. Cancel is safe (nothing saved). Timeout message after 60 s. |
| Preview with zero new rows | Warning above, confirm button disabled ("אין מה לייבא"). |
| Preview with unparseable rows | Allowed; tab "Not read" is highlighted with a count badge. |
| Upload error (wrong type, corrupt, too large, password protected) | Inline message at the drop area with the cause and the fix; nothing changed. |
| Commit failure | Banner "הייבוא לא הושלם. לא נשמרה אף תנועה" only when true (transaction is all-or-nothing from the person's point of view); retry keeps the held file if it still exists, else asks to drop it again. **Needs an architecture guarantee**: import commit is atomic. |
| Session timeout in preview | "הקובץ נמחק מטעמי פרטיות. יש לבחור אותו שוב." (FR-IMP-05) |
| Partial success | Report shows added, skipped and unparseable together; never a bare "הצליח". |
| Success | Report as above. |

## 3. Validation and messages
- No provider chosen: the button is disabled and the field group shows "נא לבחור ספק" on attempt.
- Unsupported type: message above.
- Provider mismatch detected (file looks like another provider): non-blocking, "נראה שהקובץ הוא של ׳כאל׳ ולא ׳ישראכרט׳. להמשיך עם הבחירה?" with [לשנות לכאל] [להמשיך כך] (the user's choice always wins, FR-IMP-02).
- Duplicate-only file: informational.

## 4. Keyboard and accessibility
- The dropzone is also a button (`Enter`/`Space` opens the file picker).
- The provider radio group uses arrow keys (RTL-aware); the stepper is not a control, only a status list (`aria-current="step"`).
- Counts and warnings are announced when parsing completes ("נמצאו 212 חדשות, 38 כפולות, 2 לא נקראו").

## 5. Fields summary

| Field | Type | Required | Notes |
|---|---|---|---|
| File | upload | yes | xlsx/csv; size limit |
| Provider | radio group | yes | explicit choice; detection only suggests |
| Confirm | button | - | repeats the number of rows |

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
- 2026-12-16: Providers are Discount, Poalei Agudat Israel, Cal, Isracard, Max (Amex is not a provider, D-071); import UI aligned with reference/import-formats.md.
