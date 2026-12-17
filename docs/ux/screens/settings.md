# Screen: Settings

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **הגדרות** (under ניהול). Wireframe: [settings.html](../wireframes/settings.html).

**Purpose.** Change the few global settings, and see what a change would do before it does it.

**PRD coverage.** FR-SET-01..06, FR-MGT-04, FR-CHR-03, FR-CHR-10, FR-APR-09, D-022, D-033, FR-XC-01.

## 1. Layout
Single column, section cards with a left (end side) mini index; each section saves independently (no giant Save button).

Sections, in order:
1. שפה וכיוון (Language and direction)
2. צדקה (Charity)
3. יתרות פתיחה (Opening balances), collapsed, labelled "רשות"
4. דגלים (Flags), informational
5. תצוגה (Display: density, dark/light/system)

## 2. Language and direction (FR-SET-01/02)
- **Language**: select (עברית; English appears when available). V1 offers Hebrew only; the control is present and shows "עברית" with the note "שפות נוספות יתווספו בעתיד" so the setting is visible (FR-SET-01).
- **Direction**: radio "לפי השפה (מומלץ)" · "מימין לשמאל" · "משמאל לימין". Changing applies instantly to the whole interface (preview in place, no reload), with a banner "הכיוון שונה. להחזיר" for 10 seconds. A mini live preview card shows a sample table and chart mirrored. Direction is per household setting; saved in app settings (FR-SET-05).
- Number/date formats follow the language (FR-SET-03) and are shown as a read-only sample: "15.12.2026 · 1,234.56 ₪".
- Mixed text sample: "קפה PAYBOX 4412 · ‎−120.00 ₪" shown so the person sees correct bidirectional display (FR-SET-04).

## 3. Charity: the extra percentage (FR-CHR-03, FR-APR-09)

```
צדקה
 מעשר (קבוע)            10%   (text, lock; not editable)
 תוספת (חומש)           [ 10 ]%    ← editable number, 0 to 100, **at most two decimals** (D-054), exact as typed
 סה״כ נדרש מהבסיס       20%   (live: 10% + the field)
 [ לצפות בהשפעה ]  (appears only when the value differs from the saved one; primary)
```
- The save button does not save directly. It opens the **impact preview** (level 3):
  - Title "שינוי אחוז התוספת מ-10% ל-12%".
  - Table by period: month rows grouped by year, with the year row first: columns `תקופה` · `נדרש לפני` · `נדרש אחרי` · `הפרש` (FR-APR-09 AC: required before and after per affected period). Also the running balance at the end of the latest period before and after. Sortable and filterable (FR-XC-01).
  - Plain warning: "השינוי יחושב מחדש לכל התקופות, גם לתקופות שכבר אושרו. תנועות לא ישתנו, רק סכום הצדקה הנדרש." (D-033, only the charity figures change.)
  - Tick "הבנתי שהחישוב ישתנה גם לתקופות שאושרו", This is level 3 but not destructive, so the button uses the primary color, not red, together with the tick box. The primary button repeats the change: "לשנות ל-12% ולחשב מחדש".
  - "ביטול" leaves the value unchanged and restores the field to the saved value (FR-APR-09 AC).
- Note below: "הגדרת אחוז שונה לכל תקופה תתאפשר בעתיד." (Later, D-033.)
- Validation: number only; more than two decimals rejected "אפשר עד שתי ספרות אחרי הנקודה"; empty is rejected "יש להזין אחוז"; negative rejected; over 100 warns "האחוז גבוה מ-100. לוודא שזה נכון." (non-blocking, **Proposal**).
- Success: toast "האחוז עודכן. החישוב מחדש בוצע לכל התקופות." and a link to the Charity page.
- Charity period default: calendar year (FR-CHR-08) shown as read-only info.

## 4. Opening balances (optional, FR-SET-06, FR-CHR-10, D-022)
Collapsed card titled "יתרות פתיחה (רשות)" with the sentence "לא נדרש כדי להשתמש במערכת. כל היתרות מתחילות מאפס." Expanded:
- **Opening charity balance**: amount field with a "חייבים / שולם ביתר" choice (sign explicit in words), default 0.00. Helper: "משפיע על היתרה המצטברת של כל התקופות שאחריו. אפשר לשנות בכל עת." Changing it shows a small preview "היתרה המצטברת בסוף התקופה האחרונה תשתנה מ-₪600 ל-₪900" (derived; level 2 confirm).
- **Opening balance per account**: a table (all columns sortable/filterable): account/card nickname, provider, balance (default 0.00), last changed. Inline editable; each saves on blur with a toast. Helper: "יתרות פתיחה לא משנות הכנסות, הוצאות או סכומי צדקה. הן ישמשו בעתיד לתחזית תזרים." (FR-SET-06 AC).
- An empty accounts list: "חשבונות יופיעו כאן אחרי הייבוא הראשון."

## 5. Flags (informational)
The PRD defines one flag, the ma'aser flag (דגל מעשר). This section explains it and shows how it is used; it has no switches in V1:
- Plain definition: "דגל מעשר: בהכנסה אומר שהיא נספרת בבסיס. בהוצאה אומר שהיא מופחתת מהבסיס."
- Counts: flagged income rules / flagged expense rules / unflagged; links to the rules list filtered by flag.
- Reminder that flags are per rule (FR-CHR-07).
- (Decided, D-109: V1 has only the ma'aser flag; if a second flag is ever needed, this section is the home for managing them.)

## 6. Display
- Density default (comfortable/dense), theme (system/light/dark), stored per browser.

## 7. States

| State | Behavior |
|---|---|
| Loading | skeleton cards |
| Save error | inline banner in the section; value kept |
| Unsaved changes | the section shows "יש שינויים שלא נשמרו" and warns before leaving the page |
| Impact preview loading | table skeleton; the primary disabled |
| Stale preview | refresh message (global patterns §3.6) |
| Success | toast + the section shows "נשמר ב-<time> על ידי <user>" |

## 8. Keyboard
Standard form navigation; `Enter` in the percentage field opens the preview; dialog traps focus.

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
