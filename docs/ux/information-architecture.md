# cflow information architecture and user journeys

Status: draft
Date: 2026-12-15
Owner: UX designer

Navigation, naming and the end-to-end journeys of V1. Principles and rules: [ux-overview.md](ux-overview.md). Screen specs: [screens/](screens/).

## 1. Navigation map

One persistent navigation column (on the right in Hebrew/RTL, on the left in English/LTR). Six areas, ordered by the monthly routine, with "Manage" last. Settings-like screens live under Manage so the main column stays short.

```
cflow  [household name]
│
├─ 1  סקירה            Overview            (default landing page)
├─ 2  תנועות           Transactions        all transactions; quick views; details drawer
├─ 3  לסיווג  (12)     To classify         the work queue, with a live count badge
├─ 4  צדקה             Charity             required, donated, remaining, running balance, drill-down
├─ 5  תזרים            Cash flow           monthly income/expenses/net on the effective-date basis
├─ 6  ייבוא            Import              new import, import history (with undo)
│
└─ 7  ניהול            Manage  (expands)
      ├─ קטגוריות          Categories
      ├─ כללי סיווג         Classification rules
      ├─ תבניות ספקים       Provider templates
      ├─ הגדרות            Settings (language and direction, extra percentage, opening balances, flags)
      └─ העברת היסטוריה     History migration (one-time wizard, 2026)

Bottom of the column: user menu (display name, sign out), help/shortcuts "?", and the reserved assistant slot (empty in V1).
```

Naming rules:
- Hebrew labels are the source; English labels shown in this document are glosses and will be the English catalogue.
- "To classify" is its own area because it is the most repeated job; it is also reachable from the Overview and from the Transactions quick views.
- Approval has no area of its own. It is an action everywhere (row, selection, month, import) and a quick view "ממתינות לאישור".
- Reports not in V1 (period comparison, forecast, user-built charts) get no placeholder in the navigation; a disabled item would add noise.

| Area (he) | English | Primary job | PRD |
|---|---|---|---|
| סקירה | Overview | J4, J5, start of J1-J3 | FR-DASH-01..09 |
| תנועות | Transactions | J5, J6, J3 | FR-DASH-03/04, FR-XC, FR-RUL-08/09/11, FR-APR, FR-DATE |
| לסיווג | To classify | J2 | FR-RUL-06, FR-DASH-06 |
| צדקה | Charity | J4 | FR-CHR-01..10, FR-DASH-07 |
| תזרים | Cash flow | J9 | FR-DASH-10, FR-DATE |
| ייבוא | Import | J1, J7 | FR-IMP |
| ניהול > קטגוריות | Categories (cancel with replacement, delete only if never used, D-056; screens still to be specified by UX) | J8 | FR-CAT, FR-MGT-01 |
| ניהול > כללי סיווג | Rules | J8 | FR-RUL, FR-MGT-02 |
| ניהול > תבניות ספקים | Provider templates | rare | FR-IMP-03/04, FR-MGT-03 |
| ניהול > הגדרות | Settings | J10 | FR-SET, FR-MGT-04, FR-CHR-03, FR-APR-09 |
| ניהול > העברת היסטוריה | History migration | one-time | FR-MIG |

### Cross-links (a person should never have to navigate by memory)
- Overview "unclassified" tile, the nav badge and the month strip all lead to To classify.
- Any category name, anywhere, is a link to Transactions filtered by that category and the current period and basis.
- Any import batch name is a link to Transactions filtered by that batch.
- Any charity figure is a link to its drill-down list (FR-CHR-09).
- A rule number in a transaction's "why" label is a link to that rule in the Rules screen.

### Global elements
- **Page header**: title, optional subtitle, period selector and date-basis selector where the data depends on them, page primary action.
- **Global search box** at the top of the content area (shortcut `/`): searches transaction descriptions and notes, jumps to Transactions with a "contains" filter. It is a shortcut to the filter in P6, not another search model.
- **Toast area**, **dialog layer** and **details drawer** are shared across screens ([global-patterns.md](screens/global-patterns.md)).
- **Sign-in screen** and session expiry (NFR-PRIV-01): one simple screen; its mechanism is the Architect's decision, see global patterns.

## 2. State carried between screens
- Period and date basis: remembered per view during the session (FR-DATE-04). Switching area keeps each view's own choice; "Reset to this month" is always available. The Cash flow view starts on the effective basis; all others on the original basis.
- Filters: each list keeps its filters while the user navigates within the session; a banner "מסונן" with a clear button is always visible when any filter is on.
- Sorting, grouping, density: remembered per list in the browser.

## 3. Key journeys

Each journey lists the steps, the screens, and the PRD hooks. "System" lines are what the product says or shows.

### J-A The monthly routine (import, classify, approve, check charity)

Trigger: it is early in the month; the person opens cflow.

1. **Overview** opens. The month strip shows (invented data): "כאל: עודכן עד 30.11", "דיסקונט: עודכן עד 28.11", "ישראכרט: אין ייבוא החודש", "12 לסיווג", "230 ממתינות לאישור", "נותר לתרומה ₪1,300". The primary button of the strip is the first unfinished step: "לייבא קבצים".
2. **Import** (ייבוא > ייבוא חדש): drag one or more files (one at a time in V1) onto the drop area → the system suggests a provider ("נראה שזה כאל") → the person confirms or changes it → **Preview**: "נמצאו 212 חדשות, 38 כפולות (ידולגו), 2 לא נקראו", a sample, the date range, and what the rules will do ("190 יסווגו לפי כללים, 22 יישארו לסיווג") → **Confirm** ("לייבא 212 תנועות") → **Report** with the same counts, a list of unparseable rows (row number and reason), and the buttons "לסווג את ה-22" (primary), "לראות את התנועות", "ביטול ייבוא". Repeat per provider.
3. **To classify**: a keyboard-first list; per row a category picker (type to search, Enter to assign). Rows leave the list as they are assigned; the counter and the nav badge drop. No reason is asked (D-039). With "approve as I classify" on (default), each assignment also approves the row (**Proposal**, UXD-02). When the list is empty: success state with the next step "לאשר את החודש".
4. **Approve the month**: from the month strip or Transactions quick view "ממתינות לאישור" with the month period. A single "לאשר את כל דצמבר" opens the impact preview: "יאושרו 228, ידולגו 2 (לא מסווגות, ברשימה)". Confirm. Approved rows get the "מאושר" label; the strip shows the month as complete.
5. **Charity**: on the Overview widget (or the Charity page): required ₪1,600, donated ₪300, **remaining ₪1,300**, plus the running balance carried in. If something looks wrong, drill down from any figure.
6. The strip shows all four checks complete → the "month done" state (reserved personality slot `slot.success.month`).

Exit criteria: no to-classify, nothing unapproved for the month, every account updated to month end, remaining-to-donate known.

PRD: FR-IMP-01..11, FR-RUL-06, FR-APR-02, FR-DASH-06/07, FR-CHR-04/10.

### J-B Fixing a wrong classification

Trigger: in a category total or the list, a row looks wrong.

1. In **Transactions** (or by clicking a category on the Overview), click the row → the **details drawer** opens (end side) on tab "סיווג".
2. The drawer shows: current category and flag, the label "סווג לפי כלל #42 (‘קפה’)" or "ידני" or "מועבר", approval state ("מאושר", with a notice if it is approved: "תנועה מאושרת: השינוי יתועד והיא תישאר מאושרת", FR-APR-06).
3. The person picks another category (typeahead). Because the previous category was automatic and not "unclassified", an optional field appears: "סיבה (רשות)". Saving without it is fine (D-042). If the previous category was "לא מסווג", no such field appears (D-039).
4. Optional tick "ליצור כלל מהתיקון": keyword prefilled from the description, choose position in the list with a live "this rule would also match N other transactions" hint (FR-RUL-07, UXD-06).
5. Save → the row updates, a toast "הסיווג עודכן. ביטול פעולה" for 10 s. The row now carries the label "ידני". History tab shows previous category, who, when, and the reason.
6. To make the row follow the rules again: drawer → "להחזיר לסיווג אוטומטי" (clears the manual mark, audited, FR-RUL-11).

PRD: FR-RUL-07/08/11, FR-APR-06, FR-RUL-05, NFR-AUD-01.

### J-C Importing the wrong file and undoing it

Trigger: realizes a card file for the wrong month/provider was imported.

1. **Import > היסטוריית ייבוא**: the latest import is first. Row actions: "פרטים", "תנועות", "ביטול ייבוא".
2. "ביטול ייבוא" opens the **undo dialog** (impact level 3):
   - headline: "לבטל את הייבוא של הקובץ ‘Cal_2026-11.xlsx’? יימחקו כל 212 התנועות שלו.";
   - two lists, individually: "תנועות ששונו ידנית (3)" and "תנועות מאושרות (5)", each row with date, description, amount and what was changed;
   - an optional "סיבת הביטול (רשות)" text field;
   - tick box "הבנתי שהתנועות האלה יימחקו" and the red button "לבטל ייבוא ולמחוק 212 תנועות"; secondary "לא, לחזור".
3. After confirming: toast "הייבוא בוטל. 212 תנועות הוסרו."; the history row is marked "בוטל" with the reason, time and user, and keeps its file name, dates and first/last transaction. The Overview figures are updated.
4. The person imports the right file: its rows are new, nothing is skipped as a duplicate because of the undone batch (FR-IMP-13 AC).

PRD: FR-IMP-13, FR-IMP-10, FR-APR-08, D-021, D-037, D-042.

### J-D Setting an effective date

Trigger: a salary dated 31 March should count in April for cash flow.

1. In **Transactions** open the row's drawer → tab "תאריכים" (or the row context menu "לקבוע תאריך אפקטיבי"). For several rows: select, then bulk bar "תאריך אפקטיבי".
2. Fields: "תאריך מקורי" (read only, with lock icon and tooltip "לא ניתן לשינוי"), "תאריך אפקטיבי" (date picker, "ניקוי" to clear), "סיבה (רשות)". Helper text: "משפיע רק על תצוגות לפי תאריך אפקטיבי, כמו תזרים. הצדקה תמיד לפי התאריך המקורי."
3. Save → the row shows two dates (original and effective with the "אפקטיבי" marker) and the reason next to them; toast with undo. History tab records previous value and reason.
4. In **Cash flow**, April now includes the salary; switching the basis to "מקורי" moves it back to March; a line "תנועה אחת עברה בין חודשים" explains any difference between the bases.

PRD: FR-DATE-01..07, FR-DASH-10.

### J-E Changing the extra percentage with a preview

Trigger: the household decides to change the extra percentage (currently 10).

1. **Manage > Settings > Charity**: field "אחוז תוספת (חומש)" shows 10%. Editing it shows a live line "סה״כ נדרש: 20% מהבסיס (10% מעשר + 10% תוספת)" and the primary button changes to "לצפות בהשפעה".
2. **Impact preview** (full-width dialog): per period (each month and each year with data) the columns "נדרש לפני", "נדרש אחרי", "הפרש"; a total line; and the running balance now and after. Text: "השינוי יחושב מחדש לכל התקופות, כולל תקופות שכבר אושרו."
3. Tick box "הבנתי שהחישוב ישתנה גם לתקופות שאושרו" (first-person past is gender-neutral in Hebrew) and button "לשנות ל-12% ולחשב מחדש"; "ביטול" leaves the value unchanged (FR-APR-09).
4. Toast "האחוז עודכן. החישוב מחדש בוצע לכל התקופות". The Charity page shows the new figures.

PRD: FR-CHR-03, FR-APR-09, D-033.

### J-F Migrating history (one-time)

Trigger: first use; 2026 history sits in the legacy sheets.

1. **Manage > העברת היסטוריה**: an intro explains in three lines what will be moved (rules and category mapping, 2026 transactions with category, flag and notes) and that nothing is re-classified.
2. Step 1 **Rules and categories**: provide the source; preview shows the counts (about 300 expense rules, few income rules, about 19 parent categories) and the **clean-up report** (removed duplicates and the empty-keyword rule, each listed). Confirm.
3. Step 2 **History**: preview count and date range; classified rows will arrive approved, unclassified arrive unapproved (said in plain words). Legacy refunds and internal transfers migrate as ordinary rows with the same ID algorithm as imports (D-048, D-049) and are counted separately. Confirm and run.
   - Step 3 **In-app compatibility check** (owner-run dry run, FR-MIG-07, D-057): a small real export is uploaded; the app reports matches by ID, loose matches and unmatched rows; nothing is written; only pass/fail and counts are recorded. Where rows differ, the one-time **adoption step** in the import preview reconciles them.
4. Step 4 **Reconciliation**: a month-by-category table of source vs migrated totals with zero differences highlighted by an explicit "הכול תואם" success state, or a list of differences; the note "ההשוואה תמיד לפי תאריך מקורי" is shown.
5. Re-running is safe: the wizard says "ההעברה כבר בוצעה. הרצה נוספת לא תוסיף תנועות" and shows zero rows added.
6. Done → link to "לסווג את מה שנשאר" (unclassified from the sheet) and to Overview.

PRD: FR-MIG-01..05, FR-MIG-07, FR-APR-07, FR-DATE-05, D-048.

### J-G Teaching the system (rules)

1. **Manage > כללי סיווג** (or from a transaction: "ליצור כלל"). The list shows rule order, keyword, category, flag, "affects N transactions".
2. Add a rule: keyword (live count "מתאים ל-14 תנועות. 9 מהן לא מסווגות"), category, flag, position (default: top of its list? UXD-12: asked with a preview, default top).
   - Position default changed by D-132: right after the system rules of the list, not the top.
3. A shadow warning if an earlier rule already catches the keyword ("כלל #12 ‘shop’ תופס אותו קודם").
4. Save → "להחיל על תנועות קיימות?" → impact preview limited to unapproved, non-manual transactions by default; the tick "לכלול גם מאושרות" appears only when it matters and changes the preview.

PRD: FR-RUL-01..03, FR-RUL-07, FR-RUL-09/10, FR-APR-03/04.

### J-H Answering "where did the money go?"

1. Overview with the period "נובמבר 2026". Chart "הוצאות לפי קטגוריה": ranked bars; click a bar → the table below expands to its sub categories → click a sub category → Transactions filtered (breadcrumb "סקירה > מזון > מכולת" with a back link).
2. Group switch "קטגוריה | ספק | חודש"; month-by-category matrix tab for the year.
3. The filter bar (provider, type, ma'aser flag, status) refines everything including charts (FR-DASH-09).

## 4. Journey-to-screen coverage

| Journey | Screens (see screens/) |
|---|---|
| J-A | dashboard, import, work-queue, approval, charity |
| J-B | transactions (drawer), rules, global-patterns |
| J-C | import-history-undo, approval, global-patterns |
| J-D | transactions (drawer, bulk), cash-flow |
| J-E | settings, charity |
| J-F | migration |
| J-G | rules, categories |
| J-H | dashboard, transactions |

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (migration compatibility step, category lifecycle).
- 2026-12-21: Add a rule: default position right after the system rules (D-132).

## Alignment note (2026-12-16)
Aligned with the owner decisions of PRD PR #2: D-043 (credit type follows the category kind), D-044 (no rounding), D-045 (re-parent applies to all, no split parents), D-046 and D-056 (category cancel with replacement, delete only if never used, rename always allowed), D-047 (card date is the purchase date), D-048/D-049 (migration rows, owner-run ID check, reference not in the ID). Installments are decided (D-059, ADR 0019).
