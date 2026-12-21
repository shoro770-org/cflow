# Screen: Transactions

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **תנועות**. Wireframe: [transactions.html](../wireframes/transactions.html).

**Purpose.** The full ledger: find, understand, correct and approve transactions. Everything on the Overview drills down here.

**PRD coverage.** FR-DASH-03/04/08, FR-XC-01/02, FR-RUL-05/07/08/09/10/11, FR-APR-01..06, FR-DATE-01..04/07, FR-CAT-04, FR-IMP-08, FR-CHR-01, NFR-AUD-01, D-035, D-039, D-042.

## 1. Layout

```
Page header:  תנועות     ‹ דצמבר 2026 ›[חודש▾]   תאריך:(מקורי|אפקטיבי)   [חיפוש / ]  [עמודות] [צפיפות]
Quick views:  ( הכול 1,840 ) ( לסיווג 12 ) ( ממתינות לאישור 230 ) ( ידניות 41 ) ( העברות פנימיות 18 )   + [קיבוץ: ללא▾]
Chip row:     ספק: כאל ×   קטגוריה: מזון ×            מציג 212 מתוך 1,840      [נקה הכול]
Bulk bar (appears when rows are selected, replaces chip row position, sticky):
              נבחרו 5 תנועות   [לסווג] [לאשר] [לבטל אישור] [תאריך אפקטיבי] [להחיל כללים] [עוד ▾]   [לבחור את כל 212]  ×
Table:        ☐ | אישור | תאריך | תיאור | ספק/חשבון | קטגוריה | דגל מעשר | סכום | מקור סיווג | הערות | ייבוא | ⋮
Footer:       סה״כ לפי הסינון: 212 תנועות · הכנסות ₪... · הוצאות נטו ₪... · נטו ₪...
Details drawer (end side, 440 px) opens on row click.
```

**Quick views** are preset filters, not separate pages; each is a button with a live count and a pressed state. They compose with every other filter; counts reflect the current period and the other active filters.

## 2. Columns

Default visible columns; all are filterable and sortable (FR-XC-01) with the filter type in brackets (see [global-patterns §1](global-patterns.md)).

| Column | Content | Filter type | Notes |
|---|---|---|---|
| (select) | checkbox | none (exception) | Space toggles |
| אישור | `✓ מאושר` / `○ ממתין` (icon + text) | yes/no | FR-APR-01, filterable and sortable |
| תאריך | one date. With an override: two lines: `15.12.2026` (muted, label "מקורי") and `18.12.2026` with the marker **אפקטיבי** (calendar-arrow icon + text, bold). The sort/filter basis follows the selector; an effective date set automatically at import for an installment row (D-059, FR-DATE-08) carries the marker "אפקטיבי · אוטומטי (תשלום)" and its source ("ייבוא" or "משתמש") is shown in the tooltip and the drawer; the column header says "תאריך (מקורי)" or "תאריך (אפקטיבי)" per the active basis. | date range | FR-DATE-02: two dates + marker, reason shown in the tooltip and drawer; a row without override shows no marker |
| תיאור | provider description, `dir="auto"`, ellipsis, full text in tooltip | text | |
| ספק / חשבון | provider name + a user-given nickname of the account/card (e.g. "כאל · כרטיס א׳"). Card or account numbers are never displayed in full or in part | list | |
| קטגוריה | the stored category "אב › תת", e.g. "מזון › מכולת"; "לא מסווג" with a "לסיווג" text chip; a cancelled category shows the marker `מבוטלת` | list (tree, with empty) | click opens the inline picker (active categories only) |
| קטגוריה בדוחות | the rolled-up category used by charts and reports (the replacement of a cancelled category, ADR 0018); shown by default only when some visible row differs, otherwise available in the column chooser | list (tree, with empty) | both category columns are filterable and sortable |
| תשלום | for installment rows: "תשלום 3 מתוך 12" (text), from the file, never editable (FR-IMP-08) | number range / text | the original date is the purchase date (D-047, D-059) |
| דגל מעשר | `מסומן` / `לא מסומן` (flag icon + text) | yes/no | FR-CHR-01 |
| סכום | signed, end-aligned: expense "−120.00 ₪" (neutral ink), income "+8,000.00 ₪" (positive hue), refund "+40.00 ₪" with the chip "החזר" | number range | amount stored exactly and positive, never rounded (D-044); sign is a display effect (D-018); for an unclassified credit the type is provisional and shows the chip "זמני" (D-043) |
| סוג | הכנסה / הוצאה / החזר (text) | list | hidden by default (derived from the sign); available in the column chooser |
| מקור סיווג | `לפי כלל #42`, `ידני`, `מועבר`, `אוטומטי: לא מסווג` | list | FR-RUL-05; click on #42 opens the rule |
| הערות | note text, ellipsis | text | |
| ייבוא | file name or "הועבר מהגיליון", `dir="auto"` | list | link filters by batch |
| (actions) | kebab: פרטים, סיווג, אישור, תאריך אפקטיבי, ליצור כלל, היסטוריה | none (exception) | |

Hidden-by-default columns available in the chooser: סוג, יתרה מצטברת (computed, FR-XC-01), מזהה תנועה (copyable, technical).

Internal transfers appear in the ledger (FR-CAT-04) with a muted text label "העברה פנימית · לא נכללת בסיכומים". They are included in the list but excluded from the footer totals; the footer says so ("לא כולל 18 העברות פנימיות").

## 3. Grouping and sorting
- Group by: ללא | קטגוריה | ספק | חודש (FR-DASH-04). Month uses the date basis. Group headers are collapsible, show count and subtotal; subtotals add up to the footer total.
- Default sort: date descending (by active basis), then amount.
- Multiple sort keys via Shift+click; the sort order chips appear next to the filter chips.

## 4. Selection and bulk actions
- Select via checkbox, Shift+click range, `Ctrl/Cmd+A` (all visible), then link "לבחור את כל N התנועות שבסינון" (selection by filter, FR-RUL-09).
- Bulk bar actions (single set, same meaning as for one row):
  - **לסווג**: opens the category/flag picker, applies as manual (FR-RUL-11). No reason is asked if every selected row is "לא מסווג"; if some are automatically classified the optional reason field is shown once for all (D-039). Preview level 2 when more than one row.
  - **לאשר / לבטל אישור**: [approval spec](approval.md).
  - **תאריך אפקטיבי**: set or clear for the selection, optional reason, impact preview (FR-DATE-01).
  - **להחיל כללים**: re-apply current rules to the selection, impact preview (FR-RUL-09/10): changed, unchanged, skipped manual, skipped approved with "include approved" option.
  - **עוד**: ליצור כלל, לעבור לייבוא של התנועה, להוריד סימון ידני ("להחזיר לסיווג אוטומטי").
- Bulk bar shows the count and stays visible while scrolling.

## 5. Details drawer (UXD-05)
Opens on the end side (left in RTL), 440 px, keeps the list visible and the row highlighted. `←/→` and `↑/↓` on the list move to the neighbouring row while the drawer is open (the drawer follows). `Esc` closes.

Header: description (full, `dir="auto"`), amount, provider · account, approval chip, and Prev/Next buttons.

Tabs:
1. **סיווג** (Classification)
   - Category picker (typeahead over "אב › תת"; shows recent and the most used first), ma'aser flag toggle.
   - "מקור הסיווג" panel: "לפי כלל #42 (מילת מפתח ׳קפה׳)" with link and "למה לא כלל אחר?" (shows other matching rules greyed with their positions, uses the rule tester) / "סיווג ידני על ידי <user>, 03.12" / "מועבר מהגיליון".
   - A banner if approved: "תנועה מאושרת. השינוי יתועד והיא תישאר מאושרת." (FR-APR-06).
   - Optional field "סיבה (רשות)" appears only when the previous category was an automatic category other than "לא מסווג" and the user changes the category (FR-RUL-11, D-039). Hidden when the current category is "לא מסווג".
   - "ליצור כלל מהתיקון" expander: keyword (prefilled, editable), position (before/after a chosen rule, default: top of the matching list; UXD-12), live count of other matching transactions (FR-RUL-07).
     - Position default changed by D-132: right after the system rules of the matching list, not the top.
   - "להחזיר לסיווג אוטומטי" (only when manual): clears the manual mark; the row follows the rules again; audited.
   - Internal-transfer and charity categories show a short explanation line.
2. **תאריכים** (Dates)
   - "תאריך מקורי" read only with a lock icon: "מהקובץ. לא ניתן לשינוי."
   - "תאריך אפקטיבי": date field + "ניקוי"; its **source** ("ייבוא · תשלום" when set automatically at import, FR-DATE-08, or "משתמש"); "סיבה (רשות)"; a short line "משפיע רק על תצוגות לפי תאריך אפקטיבי (כמו תזרים). הצדקה לפי התאריך המקורי." Existing override and its reason are shown with the marker.
3. **הערות** (Notes): free text, saved on blur; "הערות לא נדרסות בייבוא".
4. **היסטוריה** (History): the audit timeline ([global-patterns §7](global-patterns.md)) for this transaction: classification, flag, notes, effective dates, approvals.
5. **פרטים טכניים**: transaction ID, import (link), occurrence info, effective vs original (copyable). Collapsed by default.

Footer of drawer: [לאשר] (or [לבטל אישור]) as primary when the row is classified; for an unclassified row the button is disabled with the visible reason "אי אפשר לאשר תנועה שלא סווגה" (FR-APR-01).

Autosave vs explicit save: category, flag, approval and dates apply on a clear commit action (picker selection / "שמירה"); notes autosave on blur. Each commit shows an undo toast.

## 6. States

| State | Behavior |
|---|---|
| Empty ledger | "עוד אין תנועות. כדאי להתחיל בייבוא קובץ." [לייבא קובץ] |
| No results | "אין תנועות שמתאימות לסינון." + chips + [נקה הכול] |
| Loading | Skeleton rows; header and quick views present |
| Error | Banner with retry; the filter and sort state is kept |
| Partial | If counts of quick views fail, rows still load; counts show "–" |
| Saving a row | The row shows "שומר" then settles; failure restores the previous value and shows an inline error with [לנסות שוב] |
| Concurrent change (other user) | A banner "השתנו נתונים ברשימה. לרענן" (no silent reorder under the cursor) |

## 7. Validation and messages
- Approving an unclassified row: refused with the message in [global-patterns §8](global-patterns.md); in a bulk action unclassified rows are listed as skipped, not as an error (FR-APR-02).
- Effective date earlier than the original date is allowed (the PRD does not restrict it); a gentle note "התאריך האפקטיבי מוקדם מהמקורי" is shown, not blocking. Far dates (more than 12 months from the original) show a non-blocking warning "התאריך רחוק מהמקורי. לוודא שזה נכון." **Proposal** to avoid typos.
- Notes: no length limit shown below 2,000 characters; counter beyond.

## 8. Keyboard
`↑/↓` row focus · `Space` select · `Shift+↑/↓` extend selection · `Enter` open drawer · `A` approve/unapprove · `C` open category picker for the focused row · `D` effective date · `N` focus notes in the drawer · `/` search · `Esc` close · `Alt+↓` filter on focused header. Letter keys are inactive while typing.

## 9. Filter and sort coverage check (FR-XC-01)
Every column above carries its filter and sort. The hidden computed column "יתרה מצטברת" is sortable and filterable too. The only controls without sort/filter are checkbox, drag-free action menu. Totals follow filters (FR-XC-02).

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
- 2026-12-21: Rule from a fix: default position right after the system rules (D-132).
