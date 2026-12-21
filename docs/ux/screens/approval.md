# Flow: Approval (single, selection, period, batch)

Status: draft
Date: 2026-12-15
Owner: UX designer

Approval has no area of its own. It is an action available in four scopes, one shared dialog, and one visible state. Wireframe: [approval.html](../wireframes/approval.html).

**Purpose.** Let the household say "this is reviewed and right" cheaply, and then trust that nothing automatic touches it.

**PRD coverage.** FR-APR-01..09, FR-IMP-13, FR-MGT-06, FR-XC-01, NFR-AUD-01, D-027, D-034, D-035, D-045.

## 1. The visible state
- Every transaction list has an `col.ledger.approved` (“Approved”) column: `✓ {spec.ia.approved} Approved` or `○ {spec.approval.pending} Pending` (icon + text), filterable and sortable (FR-APR-01 AC).
- In the drawer: a banner or chip `spec.approval.approved` (“Approved”). Hovering shows who approved and when.
- Explainer (info icon beside the column header): "`spec.approval.approved_checked_and_approved_changes_to` (“Approved: checked and approved. Changes to rules, categories and settings do not change it unless explicitly chosen”)."
- An unclassified transaction shows the approve control disabled, with a visible reason (`spec.approval.unclassified` (“Unclassified”)).

## 2. Scopes and entry points

| Scope | Entry point | Dialog level |
|---|---|---|
| **Single transaction** | row `A` key, row kebab, drawer button | level 1: instant, toast with undo, audited (FR-APR-05 AC) |
| **Selection** | bulk bar `approval.single.approve` (“Approve”) | level 2 preview |
| **Period** (e.g. a month, by original date) | Overview month strip ③ `spec.ia.approve_the_month` (“Approve the month”); Transactions page header `approval.period.approve` (“Approve the period”) (uses current period and filters, the dialog states which) | level 2 preview |
| **Import batch** | import report and history `approval.batch.approve` (“Approve the import”) | level 2 preview |

Period approval is by the **original date** (FR-APR-02: "for example a month, by original date"), whatever date basis the page shows; the dialog states `approval.dialog.byOriginal` (“By original date”).

## 3. Approve dialog (level 2)

```
{spec.approval.approving_228_transactions_from_december} Approving 228 transactions from December 2026
  ✓ {spec.approval.will_be_approved} Will be approved 228
  ⚠ {spec.approval.2_will_be_skipped} 2 will be skipped ({dash.unclassified} Unclassified)  [expand: the two rows, with a link "{spec.approval.classify_them} Classify them"]
  {spec.approval.already_approved_0} Already approved 0 ({spec.approval.not_shown} not shown)
"{spec.approval.after_approval_changes_to_rules_and} After approval, changes to rules and categories will not change them."
[ {settings.charity.cancel} Cancel ]                                         [ {spec.approval.approve_228_transactions} Approve 228 transactions ]
```
- Skipped unclassified rows are **listed**, do not block the rest (FR-APR-02 ACs).
- If there is nothing to approve: primary disabled `approval.dialog.nothing.approve` (“Nothing to approve”) with the reason.
- Result: toast "`spec.approval.228_transactions_approved_skipped` (“228 transactions approved. Skipped”) 2." with an undo action (restores to unapproved, audited), and a link to the skipped rows.
- Overview strip step ③ updates; if everything else is complete, `slot.success.month` appears.

## 4. Unapprove (FR-APR-05)
- Same four scopes with the verb `approval.single.unapprove` (“Remove approval”). Dialog (level 2): "`spec.approval.cancelling_approval_of_40_transactions_after` (“Cancelling approval of 40 transactions. After that, changes to rules and settings can change them”)." Button `spec.approval.cancel_approval_of_40_transactions` (“Cancel approval of 40 transactions”).
- Audited; shows in History.

## 5. Include-approved: changing approved transactions deliberately (FR-APR-04)
Not a separate screen. It is the checkbox `spec.approval.include_approved_transactions_too` (“Include approved transactions too”) in the impact preview of **re-apply rules** (and any later rule-driven bulk change). Rules for the UI:
- Off by default every time (never remembered).
- When turned on, counts and the before/after list include the approved transactions that would change, labelled `spec.approval.approved` (“Approved”); a sentence `spec.approval.they_stay_approved_and_the_change` (“They stay approved and the change is recorded”); and the primary button becomes the level 3 red variant requiring the tick box.
- Cancelling leaves everything unchanged.
- Not used for **re-parenting a sub category**: that always applies to all transactions, approved included (D-045, FR-CAT-02), with an impact preview but no option.
- Category cancel, delete and rename are decided (D-056, ADR 0018); the cancel dialog is not yet specified by UX, so whether it needs this option is part of that spec.

## 6. Direct edit of one approved transaction (FR-APR-06, D-035)
Editing category, flag, notes or effective date of an approved transaction is allowed. The drawer shows the banner "`spec.approval.approved_transaction_the_change_is_recorded` (“Approved transaction. The change is recorded and it stays approved”)." Save keeps it approved; the History tab shows the previous values. No extra dialog (level 1) since it is already an explicit act on one row.

## 7. Where approval interacts with other flows
- **Import**: new rows are unapproved. A duplicate skipped on re-import keeps its state (FR-APR-08).
- **Undo import**: approved rows of the batch are listed individually and removed only after confirmation ([import-history-undo.md](import-history-undo.md)).
- **Migration**: classified rows arrive approved, unclassified rows unapproved; the migration report says so ([migration.md](migration.md)).
- **Work queue**: optional "approve as I classify" ([work-queue.md](work-queue.md)).

## 8. States

| State | Behavior |
|---|---|
| Everything approved in the period | Strip step ③ shows `import.history.status.committed` (“Completed”); the quick view `spec.ia.awaiting_approval` (“Awaiting approval”) shows 0 with a success line |
| Unclassified remain | Step ③ shows "`spec.approval.pending_2` (“Pending”) 230 · 12 `spec.approval.of_them_unclassified` (“of them unclassified”)" and the next step is to classify |
| Error during bulk approve | banner `spec.approval.approval_did_not_finish_no_transaction` (“Approval did not finish. No transaction was approved”) (atomic) or the exact partial result if partial is possible |
| Loading | dialog skeleton counts |

## 9. Keyboard
`A` toggles for the focused row or the selection (opens the level 2 dialog when more than one); dialog confirm is `Enter` only when the button has focus.

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
