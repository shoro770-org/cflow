# Flow: Approval (single, selection, period, batch)

Status: draft
Date: 2026-12-15
Owner: UX designer

Approval has no area of its own. It is an action available in four scopes, one shared dialog, and one visible state. Wireframe: [approval.html](../wireframes/approval.html).

**Purpose.** Let the household say "this is reviewed and right" cheaply, and then trust that nothing automatic touches it.

**PRD coverage.** FR-APR-01..09, FR-IMP-13, FR-MGT-06, FR-XC-01, NFR-AUD-01, D-027, D-034, D-035, D-045.

## 1. The visible state
- Every transaction list has an "אישור" column: `✓ מאושר` or `○ ממתין` (icon + text), filterable and sortable (FR-APR-01 AC).
- In the drawer: a banner or chip "מאושרת". Hovering shows who approved and when.
- Explainer (info icon beside the column header): "מאושרת: נבדקה ואושרה. שינויי כללים, קטגוריות והגדרות לא משנים אותה, אלא אם בחרו זאת במפורש."
- An unclassified transaction shows the approve control disabled, with a visible reason ("לא מסווגת").

## 2. Scopes and entry points

| Scope | Entry point | Dialog level |
|---|---|---|
| **Single transaction** | row `A` key, row kebab, drawer button | level 1: instant, toast with undo, audited (FR-APR-05 AC) |
| **Selection** | bulk bar "לאשר" | level 2 preview |
| **Period** (e.g. a month, by original date) | Overview month strip ③ "לאשר את החודש"; Transactions page header "לאשר את התקופה" (uses current period and filters, the dialog states which) | level 2 preview |
| **Import batch** | import report and history "לאשר את הייבוא" | level 2 preview |

Period approval is by the **original date** (FR-APR-02: "for example a month, by original date"), whatever date basis the page shows; the dialog states "לפי תאריך מקורי".

## 3. Approve dialog (level 2)

```
אישור 228 תנועות מדצמבר 2026
  ✓ יאושרו 228
  ⚠ ידולגו 2 (לא מסווגות)  [expand: the two rows, with a link "לסווג אותן"]
  כבר מאושרות 0 (לא מוצגות)
"אחרי האישור, שינויי כללים וקטגוריות לא ישנו אותן."
[ ביטול ]                                         [ לאשר 228 תנועות ]
```
- Skipped unclassified rows are **listed**, do not block the rest (FR-APR-02 ACs).
- If there is nothing to approve: primary disabled "אין מה לאשר" with the reason.
- Result: toast "אושרו 228 תנועות. דולגו 2." with an undo action (restores to unapproved, audited), and a link to the skipped rows.
- Overview strip step ③ updates; if everything else is complete, `slot.success.month` appears.

## 4. Unapprove (FR-APR-05)
- Same four scopes with the verb "ביטול אישור". Dialog (level 2): "ביטול אישור של 40 תנועות. לאחר מכן שינויי כללים והגדרות יוכלו לשנות אותן." Button "לבטל אישור ל-40 תנועות".
- Audited; shows in History.

## 5. Include-approved: changing approved transactions deliberately (FR-APR-04)
Not a separate screen. It is the checkbox "לכלול גם תנועות מאושרות" in the impact preview of **re-apply rules** (and any later rule-driven bulk change). Rules for the UI:
- Off by default every time (never remembered).
- When turned on, counts and the before/after list include the approved transactions that would change, labelled `מאושרת`; a sentence "הן יישארו מאושרות והשינוי יתועד"; and the primary button becomes the level 3 red variant requiring the tick box.
- Cancelling leaves everything unchanged.
- Not used for **re-parenting a sub category**: that always applies to all transactions, approved included (D-045, FR-CAT-02), with an impact preview but no option.
- Category cancel, delete and rename are decided (D-056, ADR 0018); the cancel dialog is not yet specified by UX, so whether it needs this option is part of that spec.

## 6. Direct edit of one approved transaction (FR-APR-06, D-035)
Editing category, flag, notes or effective date of an approved transaction is allowed. The drawer shows the banner "תנועה מאושרת. השינוי יתועד והיא תישאר מאושרת." Save keeps it approved; the History tab shows the previous values. No extra dialog (level 1) since it is already an explicit act on one row.

## 7. Where approval interacts with other flows
- **Import**: new rows are unapproved. A duplicate skipped on re-import keeps its state (FR-APR-08).
- **Undo import**: approved rows of the batch are listed individually and removed only after confirmation ([import-history-undo.md](import-history-undo.md)).
- **Migration**: classified rows arrive approved, unclassified rows unapproved; the migration report says so ([migration.md](migration.md)).
- **Work queue**: optional "approve as I classify" ([work-queue.md](work-queue.md)).

## 8. States

| State | Behavior |
|---|---|
| Everything approved in the period | Strip step ③ shows `הושלם`; the quick view "ממתינות לאישור" shows 0 with a success line |
| Unclassified remain | Step ③ shows "ממתינות 230 · 12 מהן לא מסווגות" and the next step is to classify |
| Error during bulk approve | banner "האישור לא הושלם. לא אושרה אף תנועה" (atomic) or the exact partial result if partial is possible |
| Loading | dialog skeleton counts |

## 9. Keyboard
`A` toggles for the focused row or the selection (opens the level 2 dialog when more than one); dialog confirm is `Enter` only when the button has focus.

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
