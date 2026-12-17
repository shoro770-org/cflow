# Global patterns

Status: draft
Date: 2026-12-15
Owner: UX designer

Shared components and behaviors used by every screen. Screen specs refer to these by name. Principles: [ux-overview.md](../ux-overview.md).

Requirements covered: FR-XC-01, FR-XC-02, FR-MGT-06, FR-APR-04, NFR-AUD-01, NFR-USE-01, NFR-EXT-01, FR-SET-02/03/04, FR-DASH-09 (accessible charts).

## 1. Data table (used in every list)

One table component, used by Transactions, To classify, import history, rules, categories (flat view), templates, charity drill-down, approval lists, reconciliation and cash-flow tables. This satisfies FR-XC-01 once, for all.

**Header cell**: label, sort indicator, filter funnel.
- Click the label: sort ascending → descending → none. `aria-sort` updated. Shift+click adds a secondary sort.
- Click the funnel (or `Alt+↓` on the focused header): opens the filter popover for the column type:

| Column type | Filter control | Example |
|---|---|---|
| Text | "contains" text box (case-insensitive); optional "empty" | description, notes, keyword |
| Number / amount | min and max boxes, "empty" | amount |
| Date | date range with presets (this month, last month, this year); shows the active **date basis** and lets the person switch it (FR-DATE-04) | date |
| List of values | searchable checklist with counts and an "empty" item | provider, category, import, source (rule/manual/migrated), flag value |
| Yes/no | three-way: all / yes / no | approved, ma'aser flag, refund, manual |
| Computed | same as its value type (number, text) | running balance, amount effect |

- Filters on several columns combine with AND (FR-DASH-03). Each active filter is a **chip** under the header bar: "ספק: כאל ×". "נקה הכול" clears all and restores the full list.
- A funnel with an active filter is filled and has a text label for screen readers ("מסונן").
- The chip row also shows the result count: "מציג 212 מתוך 1,840".

**Footer / totals row**: totals are of the filtered rows and say so: "סה״כ לפי הסינון: 212 תנועות · הכנסות ₪..., הוצאות ₪..." (FR-XC-02). With grouping on, each group shows its subtotal; group subtotals sum to the footer total (FR-DASH-04 AC).

**Row**: checkbox, content, row actions menu (kebab) on the end side. Click on the row opens the details drawer (where one exists). Focus row with arrows.

**Density**: comfortable (44 px) and dense (32 px) toggle in the table toolbar. Remembered.

**Column chooser**: "עמודות" menu to show/hide columns. Hiding a column also removes its filter chip prompt but never silently keeps an invisible active filter: an active filter on a hidden column remains visible as a chip.

**Large lists**: virtualized rendering; sort and filter apply to the full set, not the visible page. A year of data (several thousand rows, NFR-PERF-01) must scroll smoothly. "Select all N matching the filter" is offered after "select all visible" (as a link: "לבחור את כל 1,840 התנועות שבסינון").

**Empty and error states**: see §6.

**Keyboard**: Tab enters the table at the header; arrow keys move between cells in grid mode (headers and rows); `Space` selects; `Enter` on a header sorts, on a row opens the drawer; `Alt+↓` opens a header filter; `Esc` closes a popover. Home/End jump to first/last row.

**Exceptions to filter/sort** (FR-XC-01 AC "listed in the design"): the selection checkbox column, the row-actions column, the drag handle column. Nothing else.

## 2. Period and date-basis control

Placed in the page header of Overview, Transactions, Charity and Cash flow.

```
‹  דצמבר 2026  ›   [ חודש ▾ ]        תאריך:  ( מקורי | אפקטיבי )
```
- Left chevrons step by period; the label opens a picker (month grid, custom range with two date fields, whole year; FR-DASH-02).
- A range boundary date belongs to exactly one period (FR-DASH-02 AC): the picker shows end-inclusive ranges ("1.12.2026 עד 31.12.2026").
- The **date basis** is a two-option segmented control with text labels (never an icon only). It is always visible beside the period (FR-DASH-08, FR-DATE-04). The active option is filled and the other outlined, plus `aria-pressed`. Tooltip: "מקורי: התאריך כפי שמופיע בקובץ. אפקטיבי: התאריך שנקבע לצורכי תזרים; בלי קביעה, זהה למקורי."
- Default basis is original everywhere except Cash flow (effective). Remembered per view in the session. A small "ברירת מחדל" link restores it.
- When the basis is effective and some rows in the period have overrides, a quiet note under the header: "3 תנועות נספרות בתאריך אפקטיבי".
- The Charity page shows the control but the basis is fixed to original and disabled with the explanation "צדקה תמיד לפי התאריך המקורי" (FR-DATE-06, D-041).

## 3. Impact preview (the one pattern for multi-row and global changes)

Used by: re-apply rules, rule edit follow-up, re-parent a sub category (all transactions, D-045), include approved (rules only), approve/unapprove many, undo import, extra percentage, migration run, delete-with-reassign.

Layout (modal dialog, wide):
1. **Title** with the verb and scope: "החלת כללים על 340 תנועות".
2. **Summary line with counts** in large type, each count is a button that filters the list below:
   `ישתנו 14` · `לא ישתנו 301` · `ידולגו 25` (with a reason label per skipped group: "ידניות 9", "מאושרות 16").
3. **Expandable before/after list** (data table, filterable and sortable like any table, FR-XC-01): description, date, amount, before → after for the changed fields.
4. **Options** (only when relevant): "לכלול גם תנועות מאושרות" (off by default; turning it on recomputes the counts live and highlights that approved rows will change but stay approved, FR-APR-04).
5. **Footer**: secondary "ביטול" (default focus for destructive actions) and primary button that repeats the effect size: "להחיל על 14 תנועות". The primary is disabled while the preview is recalculating, and when the count is zero it reads "אין מה להחיל" and is disabled.
6. If the data changed since the preview opened (e.g. the other user imported), the dialog says "הנתונים השתנו. לרענן את התצוגה המקדימה" and disables apply until refreshed (preview count must equal applied count).
7. After apply: a **result summary** (not only a toast): "שונו 14, ללא שינוי 301, דולגו 25" with a link to the changed rows.

Severity: "level 3" variant adds a tick box that states the consequence in one sentence, and a red primary button.

## 4. Confirmation levels

| Level | When | Pattern | Examples |
|---|---|---|---|
| 0 | harmless, reversible | none | sort, filter, density, open drawer |
| 1 | single-row data edit | applies instantly, **undo toast** (10 s), audit entry | category, flag, note, effective date, approve, unapprove (single) |
| 2 | multiple rows, or a setting with limited reach | impact preview + one confirm | approve selection or month, re-apply rules, re-parent a sub category (applies to all, D-045), reorder rules (after save, offers re-apply) |
| 3 | destructive or touches approved/past figures | impact preview + tick box + red button | undo import, delete a rule with usage (category delete is pending, D-046), include approved, extra percentage, migration re-run |

"Undo toast" (level 1) restores the previous values from the audit trail and is itself audited. It is included in V1 (D-109; needs a restore action in the build). Without it, level 1 falls back to the history tab in the drawer, which shows "previous value" with a "restore" link per change.

Dialog rules: the dialog title is the action, never "Are you sure?"; the body states the effect and size; buttons use verbs ("למחוק 3 כללים"); focus lands on the safest control (cancel) for level 3; Esc and the X close it as "cancel".

## 5. Toasts and inline feedback

- Position: bottom, centered in the content area, stacked max 3, auto-dismiss after 6 s (10 s with an action), never auto-dismissed while hovered or focused; `role="status"`, announced politely.
- Content: what happened with a number, and at most one action ("ביטול פעולה", "להציג"). Example: "הסיווג עודכן ל׳מכולת׳. ביטול פעולה".
- Errors never use auto-dismiss toasts; they appear as an inline banner at the top of the content (or dialog) and stay until resolved or dismissed. Fields show errors under the field.
- Success slots (`slot.success.*`, [ux-overview §7](../ux-overview.md)): after import, after the last unclassified item, after month approval, after migration reconciliation with zero differences. V1: a static check icon and one factual sentence inside the page, not a toast.
- Saving state: buttons show "שומר..." and are disabled; the page never loses typed text on failure.

## 6. States every screen must define

| State | Pattern |
|---|---|
| **Loading** | Page skeleton of the real layout (same positions), text "טוען..." for assistive tech; for long tasks (parsing, reconciliation) a determinate or stepwise message ("קורא קובץ... מסווג..."). Slot `slot.loading.*`. After 10 s, a line "לוקח יותר מהרגיל" and the option to cancel where cancel is safe. |
| **Empty (no data yet)** | A neutral illustration area (`slot.empty.*`), one sentence on what this screen is for, and one primary button for the next step. Example (Transactions, no imports): "עוד אין תנועות. כדאי להתחיל בייבוא קובץ." [לייבא קובץ]. |
| **Empty (no results for filter)** | "אין תנועות שמתאימות לסינון." with the active chips and [נקה סינון]. Distinct from the empty state above. |
| **Error (load)** | Inline banner "לא הצלחנו לטעון את הנתונים." with [לנסות שוב] and "פרטים" expandable. The rest of the shell remains usable. |
| **Error (action)** | Banner or field-level message with cause and fix; the user's input is kept. |
| **Partial** | Some parts loaded, some failed: each widget fails on its own with its own retry; totals that depend on a failed part show "לא זמין" and never a wrong number. Import reports partial success explicitly (some rows unparseable). |
| **Success** | See §5. |
| **Offline / session expired** | Banner "החיבור אבד" / "יש להתחבר מחדש" with a sign-in dialog that keeps the page state; nothing typed is lost. |

## 7. Audit and history display (NFR-AUD-01)

A **History** timeline appears as a tab in the transaction drawer, in the details of an import batch and of a rule/category.

Each entry: icon for the action, one sentence ("קטגוריה שונתה מ׳לא מסווג׳ ל׳מכולת׳"), who (display name of the user: owner or spouse), when (relative and absolute on hover), previous value → new value, the optional reason in quotes ("סיבה: ..." only if given). Entries are never edited or deleted. Newest first. A "להחזיר ערך קודם" link on reversible entries (**Proposal**, same restore action as the undo toast). The filter and sort component applies (type of action, user, date).

Provenance label vocabulary used in lists: `לפי כלל #42`, `ידני`, `מועבר` (migrated). Approval vocabulary: `מאושר`, `ממתין`. Dates: `מקורי`, `אפקטיבי` (§2 of the overview, FR-DATE-02).

## 8. Messages catalogue (shared, proposed Hebrew with gloss)

| Situation | Message (he) | Gloss |
|---|---|---|
| Approve an unclassified row (refused, FR-APR-01) | "אי אפשר לאשר תנועה שלא סווגה. כדאי לסווג אותה קודם." | Cannot approve an unclassified transaction. Classify it first. |
| Delete a reserved category (FR-CAT-03; other category delete/rename pending, D-046) | "הקטגוריה ׳לא מסווג׳ היא קטגוריה קבועה של המערכת ואי אפשר למחוק אותה." | Reserved category; cannot be deleted. |
| Unsupported file type (FR-IMP-01) | "אפשר לייבא רק קבצי xlsx או csv. לא בוצע שום שינוי בנתונים." | Only xlsx or csv; no data was changed. |
| Empty keyword (FR-RUL-03) | "יש להזין מילת מפתח." | A keyword is required. |
| Category in use (FR-CAT-05) | PENDING UX text: the earlier "reassign first" message is withdrawn (D-046); the rule is decided (D-056: cancel with a replacement, delete only if never used), the message text is still to be written by UX | |
| Approved row edit (FR-APR-06) | "תנועה מאושרת. השינוי יתועד והיא תישאר מאושרת." | Approved. The change will be recorded and it stays approved. |
| Duplicate skipped (FR-IMP-06) | "38 תנועות כבר קיימות ודולגו. התנועות הקיימות לא שונו." | Existing transactions were not touched. |
| Stale preview | "הנתונים השתנו מאז שנפתחה התצוגה המקדימה. יש לרענן אותה לפני ההחלה." | Data changed; refresh preview before applying. |

## 9. Sign-in, session and "who am I"

Required by NFR-PRIV-01/SEC-01; the mechanism is the Architect's choice. UX requirements only:
- A single sign-in screen (D-051, NFR-AUTH-01): calm, Hebrew, product name and one sentence, one button "כניסה עם Google". cflow stores no passwords. Only the two household Google accounts are allowed: another account sees "החשבון הזה לא מורשה לגשת. אפשר להתחבר עם חשבון Google אחר." (no hint about who is allowed). A cancelled Google consent or an error shows a plain message and the same button. The two-step verification of the Google accounts is outside the screen. The fallback sign-in with own passwords is not designed unless it is built (ADR 0004). Sign-in parameters (session length, throttling: Q-073) are not UX decisions.
- No page of the app is visible before sign-in.
- Session expiry never loses unsaved input (dialog over the page).
- The user menu shows the display name of the current user (the owner and spouse each have one, chosen in settings later; docs use the roles only). Audit entries show that display name (NFR-AUD-01, NFR-EXT-01).
- Every user action in the UI is a distinct, named command (import, undo import, classify, approve, change rule, change settings, set effective date) so a permission can later hide or disable its control. Disabled-by-permission controls will use the same pattern as disabled-with-reason (the reason is stated in a tooltip and in text).

## 10. Error pages

| Page | Content | Actions |
|---|---|---|
| Not found (404) | "הדף לא נמצא." plus the nav stays | [לסקירה] |
| Server error (500) | "משהו השתבש אצלנו. הנתונים בטוחים ולא שונו." (only if true for the action; otherwise "ייתכן שהפעולה האחרונה לא נשמרה. כדאי לבדוק") | [לנסות שוב] [לסקירה] |
| No permission (future) | "אין הרשאה לפעולה הזו." | [חזרה] |
| Offline | "אין חיבור לאינטרנט." | auto-retry, [לנסות עכשיו] |
| Session expired | sign-in dialog over the page | [להתחבר] |
| Browser unsupported (D-040) | "הדפדפן הזה לא נתמך. מומלץ להשתמש בגרסה עדכנית של דפדפן נפוץ." | list of supported browsers |

All error pages include the reserved `slot.error.*` area; copy neutral.

## 11. Shortcuts overview (the "?" dialog)

Global: `/` search, `?` shortcuts, `Esc` close. Lists: `↑↓` focus, `Space` select, `Shift+↑↓` extend, `Enter` open, `A` approve/unapprove, `C` category picker. To classify queue extras in its spec. The dialog lists only the shortcuts of the current screen first, then the global ones.

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
