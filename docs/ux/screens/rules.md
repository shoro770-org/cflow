# Screen: Classification rules

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **`nav.rules` (“Classification rules”)** (under `spec.ia.manage` (“Manage”)). Wireframe: [rules.html](../wireframes/rules.html).

**Purpose.** Let the household see, understand and tune the ordered rules that classify transactions, and apply changes safely to existing transactions.

**PRD coverage.** FR-RUL-01..04, 07, 09, 10, FR-MGT-02, FR-MGT-05/06, FR-APR-03/04, FR-CHR-07, FR-XC-01, R-003, D-005, D-006.

## 1. Layout

```
Page header: {nav.rules} Classification rules            [{spec.rules.search_keyword_category} Search keyword / category]            [ + {rules.drawer.newTitle} New rule ]
Tabs:        ( {dash.expenses} Expenses · 301 )  ( {dash.income} Income · 6 )
Explainer (dismissible, first visit, then a ? link):
   "{spec.rules.the_first_rule_in_the_list} The first rule in the list that matches the transaction description decides. So order matters. A transaction that matches no rule stays unclassified."
Tester bar:  [ {rules.tester.label} Check a description:  ____________ ]  → result card (see §3)
Table:       ⠿ | # | {queue.rule.keyword} Keyword | {col.ledger.category} Category | {col.ledger.flag} Ma'aser flag | {rules.col.affects} Affects | ⋮
Bottom:      "{spec.rules.saved_changes_do_not_change_existing} Saved changes do not change existing transactions until you apply them."   [ {spec.rules.apply_rules_to_transactions} Apply rules to transactions... ]
```
Income and expense rules are separate ordered lists in separate tabs (FR-RUL-01). A rule is matched only within its own list; the tab explains this in the explainer.

## 2. The ordered list
Columns (all filterable and sortable, FR-XC-01; sorting by anything other than position is a **view only** and shows a notice "`spec.rules.temporary_sort_the_real_order_is` (“Temporary sort. The real order is by the column”) #" with a [`rules.viewOnly.back` (“Back to the rule order”)] link; drag and reorder are disabled while the list is sorted by another column or filtered):

| Column | Content | Filter type |
|---|---|---|
| (drag handle) | ⠿ | none (exception) |
| # | position number (this is the real order) | number range |
| `queue.rule.keyword` (“Keyword”) | keyword in a pill, `dir="auto"`, leading/trailing spaces visible as "·" | text |
| `col.ledger.category` (“Category”) | "`spec.rules.parent` (“Parent”) › `spec.rules.sub` (“Sub”)" | list |
| `col.ledger.flag` (“Ma'aser flag”) | `rules.flag.on` (“Flagged”) / `rules.flag.off` (“Not flagged”) | yes/no |
| `rules.col.affects` (“Affects”) | number of existing transactions that currently get this category from this rule (computed, links to them) | number range |
| `rules.stateFilter.label` (“State”) | tags: `rules.tag.system` (“System rule”) (the seeded bit/paybox rule), `spec.rules.shadowed` (“Shadowed”) (shadowed), `rules.tag.nothing` (“Matches nothing”) (matches nothing) | list |
| (actions) | `spec.rules.edit_duplicate_move_delete` (“Edit, duplicate, move, delete”) | none (exception) |

- **Reorder**: drag by the handle; **or** keyboard: select the row, `Alt+↑/↓` moves one step, or "`spec.rules.move_to_position` (“Move to position”)..." in the row menu opens a number field. Every reorder is saved after a short debounce and shown with `spec.rules.the_order_was_saved` (“The order was saved”). It is not applied to transactions yet (see §5).
- **Seeded rules (D-062, FR-RUL-04)**: the early payment-app rules match the **whole words** "bit" and "paybox" (case-insensitive), not substrings, so words such as "orbit" or "debit" are not caught. They carry the tags `rules.tag.system` (“System rule”) and `rules.tag.wholeWord` (“Whole word”), with the explanation "`spec.rules.deliberately_marks_transactions_from_payment_apps` (“Deliberately marks transactions from payment apps as unclassified so they are classified manually. Matches whole words only”)." They are editable like any rule, but moving one below another rule or deleting it opens a level 2 confirmation restating the purpose (**proposal, Q-051 open**). The rest of the rules are plain substring (D-005). Whether users can mark their own rules as whole word, and how the legacy sheet's own payment-app rules migrate, are open (Q-074): no control for it is designed in V1.
- **Shadowed rule** (UXD-06, **Proposal**): a rule whose keyword can never be the first match because an earlier rule's keyword is contained in it or equal to it is tagged `{spec.rules.shadowed_by} Shadowed by #12` with a link. This is the visible mitigation of R-003 (rule order sensitivity). The tag is an informational computation; it never changes behavior.
- Empty keyword is rejected (FR-RUL-03): "`spec.global.enter_a_keyword` (“Enter a keyword”)."

## 3. Rule tester and "first match" explanation
Text box `rules.tester.label` (“Check a description”): paste or type a description, with an option to pick from recent transactions (search). Result card:
```
{spec.rules.first_match} First match: #42 {spec.rules.coffee} ‘Coffee’ → {spec.ia.food} Food › {spec.categories.cafes_and_restaurants} Cafes and restaurants · {spec.rules.flag_not_marked} flag: not marked     ← this one decides
{spec.rules.also_match} Also match ({spec.rules.not_chosen} not chosen):  #118 {spec.rules.brisk_coffee} ‘Brisk Coffee’ · #203 {spec.rules.brisk} ‘Brisk’                 ← greyed, with their positions
```
- If none matches: "`spec.rules.no_match_the_transaction_will_be` (“No match. The transaction will be unclassified”)."
- Matching is case-insensitive substring (FR-RUL-02), except rules in whole-word mode (the seeded payment-app rules), which match only whole words and are tagged `rules.tag.wholeWord` (“Whole word”) in the result; the tester highlights the matched part inside the description and in the keyword.
- The same card appears in the transaction drawer ("`spec.rules.why_this_category` (“Why this category”)?").

## 4. Add / edit a rule (side drawer)
Fields:

| Field | Control | Validation |
|---|---|---|
| `queue.rule.keyword` (“Keyword”) | text, `dir="auto"` | required, non-empty after trim ("`spec.global.enter_a_keyword` (“Enter a keyword”)."); an exact duplicate of an existing keyword in the same list is blocked with "`spec.rules.a_rule_with_the_same_word` (“A rule with the same word already exists”) (#37)" and a link to it (**Proposal**, UXD-16; migration removes exact duplicates, so new ones should not appear) |
| `col.ledger.category` (“Category”) | combobox "`spec.rules.parent` (“Parent”) › `spec.rules.sub` (“Sub”)"; **active** categories of the right kind only (cancelled categories are not offered, ADR 0018) | required |
| `col.ledger.flag` (“Ma'aser flag”) | switch with text `rules.flag.on` (“Flagged”) / `rules.flag.off` (“Not flagged”); the helper text: "`spec.rules.the_flag_is_set_per_rule` (“The flag is set per rule. Rules in the same category can differ”)." (FR-CHR-07, never auto-set from the category) | - |
| `queue.rule.position` (“Position”) | `rules.drawer.placeTop` (“Top of the list”) / "`spec.rules.after_rule` (“After rule”)..." (picker) / number | UXD-12: ask with a preview; default: right after the system rules ("bit", "paybox") of its list (D-132); top, end and a number stay offered |

Live feedback panel while typing the keyword: "`spec.rules.matches_14_transactions` (“Matches 14 transactions”): 9 `dash.unclassified` (“Unclassified”), 4 `spec.rules.classified_differently` (“classified differently”), 1 `spec.approval.approved` (“Approved”)." and a **shadow warning** when an earlier rule catches the same text. Save is allowed regardless.

Save → toast `spec.rules.the_rule_was_saved` (“The rule was saved”) and a follow-up bar "`spec.ia.apply_to_existing_transactions` (“Apply to existing transactions”)?" ([`spec.rules.apply` (“Apply”)...] / [`rules.notice.notNow` (“Not now”)]).

## 5. Re-apply rules (FR-RUL-09, FR-RUL-10, FR-MGT-05)
The follow-up bar or "`spec.rules.apply_rules_to_transactions` (“Apply rules to transactions”)..." opens a scope step then the impact preview ([global-patterns §3](global-patterns.md)):
1. **Scope** (radio): `rules.reapply.scopeUnclassified` (“Transactions that are not classified”) · "`spec.rules.transactions_not_approved_in_the_period` (“Transactions not approved in the period”): [period]" · `spec.rules.transactions_by_the_current_filter_in` (“Transactions by the current filter in the transactions list”) · `spec.rules.selected_transactions` (“Selected transactions”).
2. **Preview**: `{spec.global.will_change} Will change N` · `{spec.rules.unchanged} Unchanged M` · `{spec.rules.skipped_manual_x_approved} Skipped: manual X, approved Y`. Before/after list. Tick `spec.approval.include_approved_transactions_too` (“Include approved transactions too”) is off by default; turning it on shows that N' approved transactions would change, they stay approved, and the change will be audited with before/after (FR-APR-04) and escalates to level 3 (red button).
3. **Result summary** (`spec.rules.14_changed_301_unchanged_25_skipped` (“14 changed, 301 unchanged, 25 skipped because they are manual or approved”)).
Manual transactions are always skipped (FR-RUL-05); the preview offers no way to include them (the only way is the per-transaction override or clearing its manual mark).

## 6. Delete a rule
Level 2: "`spec.rules.delete_rule_42_coffee_it_affects` (“Delete rule #42 ‘Coffee’? It affects 31 transactions. The transactions will not change, but their future classification will differ”)." The deletion changes no existing transaction by itself (FR-APR-03); applying changes is always the explicit re-apply step.

## 7. States

| State | Behavior |
|---|---|
| Empty list (new system, nothing migrated) | "`spec.rules.no_rules_yet_you_can_create` (“No rules yet. You can create a new rule or migrate the rules from the sheet”)." [`rules.drawer.newTitle` (“New rule”)] [`spec.rules.migrate_history` (“Migrate history”)] |
| No search results | `spec.rules.no_rules_match` (“No rules match”) with clear link; search finds all rules containing the text in keyword or category (FR-MGT-02 AC) |
| Loading | skeleton rows; the list is virtualized (about 300 rows) |
| Error | banner with retry |
| Partial | counts `rules.col.affects` (“Affects”) may be loading and show "..." without blocking edits |
| Save failure | inline message at the row/drawer; order unchanged |

## 8. Keyboard
`↑/↓` focus row · `Enter` edit · `Alt+↑/↓` move rule · `Delete` delete (opens confirm) · `N` new rule · `/` search · `T` focus tester.

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
- 2026-12-21: Position default: right after the system rules (D-132).
