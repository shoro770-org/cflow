# Screen: To classify (work queue)

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **`nav.queue` (“To classify”)**. Nav item with a live count badge. Wireframe: [work-queue.html](../wireframes/work-queue.html).

**Purpose.** Empty the list of unclassified transactions as fast and pleasantly as possible: the most repeated job of the product (J2).

**PRD coverage.** FR-RUL-06, FR-DASH-06, FR-RUL-04/05/07/11, FR-APR-01/02, FR-XC-01/02, D-006, D-028, D-039.

## 1. Layout

```
Page header:  {nav.queue} To classify · 12 {nav.transactions} Transactions · ₪3,420       [period: {table.filter.all} All ▾ ]   [✓ {queue.approveWhileClassifying} Approve while classifying]  [{spec.transactions.density} Density]
Hint line:    ↑↓ {spec.queue.to_move_on} To move on · C {nav.queue} To classify · Enter {spec.queue.to_approve} To approve · S {spec.queue.to_skip} To skip · ? {spec.queue.keyboard_shortcuts} Keyboard shortcuts
Table (most recent first):
  ☐ | {col.ledger.date} Date | {col.ledger.description} Description | {col.ledger.provider} Provider | {col.ledger.amount} Amount | {col.ledger.category} Category [picker] | {spec.queue.flag} Flag | ⋮
  The focused row expands into the "classify strip": category typeahead, flag toggle, optional rule creation.
Right side/summary card: "{spec.queue.remain} remain 12 · {spec.queue.classified_now} Classified now 0"  (progress within this session)
```

The queue shows all unclassified transactions regardless of period by default (the work is done when the list is empty); a period filter is available. Default sort: date descending (FR-RUL-06: most recent first). Every field is filterable and sortable like any table (FR-XC-01), including by amount and by description so similar items can be handled together.

## 2. Row and the classify strip
- Row: date (with effective marker if any), description (`dir="auto"`), provider, amount with sign.
- The category cell is a combobox (typeahead over "`spec.rules.parent` (“Parent”) › `spec.rules.sub` (“Sub”)"): typing filters; arrow keys choose; Enter assigns. Recent categories and the most frequent for similar descriptions appear first as plain chips (`spec.queue.recent` (“Recent”)), computed from the user's own history without guessing a category (no AI, FR-IMP-07 AC). Chips are quick-pick shortcuts of recently used categories, not suggestions for this transaction. **Note**: this stays inside "no guessing" because the chips are the same for every row. Label: `spec.queue.recently_used` (“Recently used”).
- Flag: the ma'aser flag matters for the charity base and is deliberately not uniform inside a category (FR-CHR-07), so it must never be set invisibly. The flag control sits next to the category picker and shows its value in text (`flagged` / `not flagged`). After a category is chosen, the control is **preset to the flag most recently used with that category** (rule or manual) and says so under the control ("same as last time in this category"); the person can flip it with `F`. It is a remembered default, not a guess about the transaction, and it is always visible before and after assigning. Open question Q-UX-03 (alternative: force an explicit choice per row). Decided (D-109): the flag starts as "same as last time in that category", always visible, one key to flip.
- Assigning applies immediately: no reason is asked (D-039), the row leaves the queue with a short collapse (no animation under reduced motion), the count and the nav badge update, and an undo toast appears (`spec.queue.classified_as_groceries_undo` (“Classified as ‘Groceries’. Undo”)).

## 2b. Credits in the queue (D-043)
A credit row that no rule matched is in the queue with the label "`spec.prd.credit_refund_wording` (“Credit (refund wording)”) · `spec.queue.counted_temporarily_as_a_refund_income` (“Counted temporarily as a refund/income”)" (text). The category the person picks decides its type, shown next to the picker as it will be recorded: an income-side category records income (`queue.credit.income` (“Will be recorded as income”)), an expense-side category records a refund (`queue.credit.refund` (“Will be recorded as a refund”)). No separate income/refund switch exists.

## 3. Approve while classifying (UXD-02, D-109)
- Header toggle `queue.approveWhileClassifying` (“Approve while classifying”) (default **on**). When on, assigning a category also approves the transaction (the person has just reviewed it). The toast says `spec.queue.classified_and_approved` (“Classified and approved”).
- Rationale: in the monthly routine the person looks at each row once; asking twice (classify, then approve) doubles the clicks. Approval remains a separate state and is audited separately.
- When off, rows are only classified and appear later in `spec.ia.awaiting_approval` (“Awaiting approval”).
- The setting is remembered per browser (D-133): another browser, or a browser whose data was cleared, starts with it on. Decided (D-109): on by default, with the switch; the toast says "classified and approved" so it is never hidden.

## 4. Create a rule from a row
- Per row, a `queue.rule.open` (“Create a rule”) link expands: keyword prefilled from the description (the person edits it down to the useful part), live count `spec.queue.matches_6_transactions_in_the_queue` (“Matches 6 transactions in the queue and 31 in history”), position choice, and a note when the keyword would be shadowed by an earlier rule (UXD-06). Saving creates the rule and classifies this row. Then the dialog offers `spec.queue.also_classify_the_6_similar_transactions` (“Also classify the 6 similar transactions in the queue”) (impact preview level 2): a one-click way to clear many rows with one rule.
- "bit"/"paybox" rows: a small label "`spec.queue.in_app_payment` (“In-app payment”) · `spec.queue.classified_manually_by_design` (“classified manually by design”)" explaining why it is here (D-006), shown once per row group and collapsible. These rows are expected in the queue every month.
- Position default (D-132): with no position given, the new rule goes right after the system rules of its list, as in the rules screen.

## 5. Bulk assignment (FR-RUL-06)
- Select rows (checkbox, Shift range, `spec.queue.select_all_transactions_with_a_similar` (“Select all transactions with a similar description”): all rows whose description contains the same text as the focused row, presented as a filter shortcut).
- Bulk bar: `spec.queue.classify_n_transactions` (“Classify N transactions”) opens the category picker; applies to all selected; if more than one, impact preview level 2 shows count only (no reason needed, since all are unclassified).

## 6. Skip and defer
- `S` skips (moves the row to the end for this session). A skipped row stays unclassified (it is not a state in the data). The counter shows "`spec.importundo.skipped` (“Skipped”) 3".
- Notes can be added in the drawer; `Enter` on the row (when the strip is closed) opens the details drawer.

## 7. States

| State | Behavior |
|---|---|
| Normal | As above |
| **Empty = success** | The key moment. Static check icon (reserved `slot.success.queue`), `spec.queue.nothing_to_classify` (“Nothing to classify”) and "`spec.queue.all_transactions_are_classified` (“All transactions are classified”)." Primary [`spec.ia.approve_the_month` (“Approve the month”)] (if unapproved rows remain) or [`queue.empty.back` (“Back to the overview”)]. If the user cleared rows in this session: "`spec.queue.12_transactions_classified_in_this_visit` (“12 transactions classified in this visit”)." |
| Loading | Skeleton rows |
| Error | Banner + retry; selection kept |
| Partial | A failed assignment restores the row to the list with an inline error; others stay done |
| Large queue (e.g. after migration or a first import, 300 rows) | A banner suggests the fastest path: filter by similar descriptions, create rules (Section 4); progress "`spec.queue.40_classified_of` (“40 classified of”) 300" |

## 8. Keyboard map

| Key | Action |
|---|---|
| `↑` `↓` | move row focus |
| `C` or `Enter` on the category cell | open and focus the typeahead |
| type letters | filter categories (Hebrew or Latin) |
| `↑` `↓` in the list, `Enter` | pick category and assign (and approve if the toggle is on) |
| `F` | toggle ma'aser flag for the row before assigning |
| `R` | create rule from this row |
| `S` | skip |
| `Space` | select row; `Shift+↑/↓` extend |
| `Ctrl/Cmd+Z` | undo last assignment (same as the toast) |
| `?` | shortcuts |

Focus after assigning moves to the next row's category cell, so the person can chain "C, type, Enter" for each row. This is the fast path of the whole product.

## 9. Acceptance hooks
- Count in the header = Overview tile = nav badge = number of rows with `spec.ia.unclassified` (“Unclassified”) (FR-DASH-06, FR-RUL-06).
- Assigning from the queue never opens a reason field (D-039).
- Bulk and single assignment mark rows as manual (FR-RUL-05).

## Changelog
- 2026-12-21: Rule from a row: default position right after the system rules (D-132).
- 2026-12-21: Approve while classifying is remembered per browser (D-133).
- 2026-12-17: Approve-while-classifying and the flag default decided (D-109).
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
