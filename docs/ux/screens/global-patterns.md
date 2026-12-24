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

- Filters on several columns combine with AND (FR-DASH-03). Each active filter is a **chip** under the header bar: "`spec.global.provider_cal` (“Provider: Cal”) ×". `table.clearAll` (“Clear all”) clears all and restores the full list.
- A funnel with an active filter is filled and has a text label for screen readers (`table.filter.active` (“filtered”)).
- The chip row also shows the result count: "`spec.global.showing_212_of` (“Showing 212 of”) 1,840".

**Footer / totals row**: totals are of the filtered rows and say so: "`spec.global.total_for_the_filter` (“Total for the filter”): 212 `nav.transactions` (“Transactions”) · `dash.income` (“Income”) ₪..., `dash.expenses` (“Expenses”) ₪..." (FR-XC-02). With grouping on, each group shows its subtotal; group subtotals sum to the footer total (FR-DASH-04 AC).

**Row**: checkbox, content, row actions menu (kebab) on the end side. Click on the row opens the details drawer (where one exists). Focus row with arrows.

**Density**: comfortable (44 px) and dense (32 px) toggle in the table toolbar. Remembered.

**Column chooser**: `table.columns` (“Columns”) menu to show/hide columns. Hiding a column also removes its filter chip prompt but never silently keeps an invisible active filter: an active filter on a hidden column remains visible as a chip.

**Large lists**: virtualized rendering; sort and filter apply to the full set, not the visible page. A year of data (several thousand rows, NFR-PERF-01) must scroll smoothly. "Select all N matching the filter" is offered after "select all visible" (as a link: "`spec.global.select_all` (“Select all”) 1,840 `spec.global.transactions_in_the_filter` (“transactions in the filter”)").

**Empty and error states**: see §6.

**Keyboard**: Tab enters the table at the header; arrow keys move between cells in grid mode (headers and rows); `Space` selects; `Enter` on a header sorts, on a row opens the drawer; `Alt+↓` opens a header filter; `Esc` closes a popover. Home/End jump to first/last row.

**Exceptions to filter/sort** (FR-XC-01 AC "listed in the design"): the selection checkbox column, the row-actions column, the drag handle column. Nothing else.

## 2. Period and date-basis control

Placed in the page header of Overview, Transactions, Charity and Cash flow.

```
‹  {spec.dashboard.december} December 2026  ›   [ {period.month} Month ▾ ]        {col.ledger.date} Date:  ( {spec.ia.original} Original | {spec.ia.effective} Effective )
```
- Left chevrons step by period; the label opens a picker (month grid, custom range with two date fields, whole year; FR-DASH-02).
- A range boundary date belongs to exactly one period (FR-DASH-02 AC): the picker shows end-inclusive ranges ("1.12.2026 `table.filter.max` (“To”) 31.12.2026").
- The **date basis** is a two-option segmented control with text labels (never an icon only). It is always visible beside the period (FR-DASH-08, FR-DATE-04). The active option is filled and the other outlined, plus `aria-pressed`. Tooltip: "`spec.global.original_the_date_as_in_the` (“Original: the date as in the file. Effective: the date set for cash flow; if not set, same as the original”)."
- Default basis is original everywhere except Cash flow (effective). Remembered per view in the session. A small `spec.global.default` (“Default”) link restores it.
- When the basis is effective and some rows in the period have overrides, a quiet note under the header: "3 `spec.global.transactions_count_by_effective_date` (“Transactions count by effective date”)".
- The Charity page shows the control but the basis is fixed to original and disabled with the explanation `spec.charity.charity_always_uses_the_original_date` (“Charity always uses the original date”) (FR-DATE-06, D-041).

## 3. Impact preview (the one pattern for multi-row and global changes)

Used by: re-apply rules, rule edit follow-up, re-parent a sub category (all transactions, D-045), include approved (rules only), approve/unapprove many, undo import, extra percentage, migration run, delete-with-reassign.

Layout (modal dialog, wide):
1. **Title** with the verb and scope: `spec.global.applying_rules_to_340_transactions` (“Applying rules to 340 transactions”).
2. **Summary line with counts** in large type, each count is a button that filters the list below:
   `{spec.global.will_change} Will change 14` · `{spec.global.will_not_change} Will not change 301` · `{spec.ia.will_be_skipped} Will be skipped 25` (with a reason label per skipped group: "`spec.global.manual` (“Manual”) 9", "`categories.col.approved` (“Approved”) 16").
3. **Expandable before/after list** (data table, filterable and sortable like any table, FR-XC-01): description, date, amount, before → after for the changed fields.
4. **Options** (only when relevant): `spec.approval.include_approved_transactions_too` (“Include approved transactions too”) (off by default; turning it on recomputes the counts live and highlights that approved rows will change but stay approved, FR-APR-04).
5. **Footer**: secondary `settings.charity.cancel` (“Cancel”) (default focus for destructive actions) and primary button that repeats the effect size: `spec.global.apply_to_14_transactions` (“Apply to 14 transactions”). The primary is disabled while the preview is recalculating, and when the count is zero it reads `spec.global.nothing_to_apply` (“Nothing to apply”) and is disabled.
6. If the data changed since the preview opened (e.g. the user imported in another tab), the dialog says `spec.global.the_data_changed_refresh_the_preview` (“The data changed. Refresh the preview”) and disables apply until refreshed (preview count must equal applied count).
7. After apply: a **result summary** (not only a toast): "`spec.global.14_changed_301_unchanged_skipped` (“14 changed, 301 unchanged, skipped”) 25" with a link to the changed rows.

Severity: "level 3" variant adds a tick box that states the consequence in one sentence, and a red primary button.

## 4. Confirmation levels

| Level | When | Pattern | Examples |
|---|---|---|---|
| 0 | harmless, reversible | none | sort, filter, density, open drawer |
| 1 | single-row data edit | applies instantly, **undo toast** (10 s), audit entry | category, flag, note, effective date, approve, unapprove (single) |
| 2 | multiple rows, or a setting with limited reach | impact preview + one confirm | approve selection or month, re-apply rules, re-parent a sub category (applies to all, D-045), reorder rules (after save, offers re-apply) |
| 3 | destructive or touches approved/past figures | impact preview + tick box + red button | undo import, delete a rule with usage (category delete is pending, D-046), include approved, extra percentage, migration re-run |

"Undo toast" (level 1) restores the previous values from the audit trail and is itself audited. It is included in V1 (D-109; needs a restore action in the build). Without it, level 1 falls back to the history tab in the drawer, which shows "previous value" with a "restore" link per change.

Dialog rules: the dialog title is the action, never "Are you sure?"; the body states the effect and size; buttons use verbs (`spec.global.delete_3_rules` (“Delete 3 rules”)); focus lands on the safest control (cancel) for level 3; Esc and the X close it as "cancel".

## 5. Toasts and inline feedback

- Position: bottom, centered in the content area, stacked max 3, auto-dismiss after 6 s (10 s with an action), never auto-dismissed while hovered or focused; `role="status"`, announced politely.
- Content: what happened with a number, and at most one action (`queue.undo` (“Undo”), `spec.global.show` (“Show”)). Example: `spec.global.classification_updated_to_groceries_undo` (“Classification updated to ‘Groceries’. Undo”).
- Errors never use auto-dismiss toasts; they appear as an inline banner at the top of the content (or dialog) and stay until resolved or dismissed. Fields show errors under the field.
- Success slots (`slot.success.*`, [ux-overview §7](../ux-overview.md)): after import, after the last unclassified item, after month approval, after migration reconciliation with zero differences. V1: a static check icon and one factual sentence inside the page, not a toast.
- Saving state: buttons show "`spec.global.saving` (“Saving”)..." and are disabled; the page never loses typed text on failure.

## 6. States every screen must define

| State | Pattern |
|---|---|
| **Loading** | Page skeleton of the real layout (same positions), text "`spec.global.loading` (“Loading”)..." for assistive tech; for long tasks (parsing, reconciliation) a determinate or stepwise message ("`spec.global.reading_file_classifying` (“Reading file... classifying”)..."). Slot `slot.loading.*`. After 10 s, a line `spec.global.taking_longer_than_usual` (“Taking longer than usual”) and the option to cancel where cancel is safe. |
| **Empty (no data yet)** | A neutral illustration area (`slot.empty.*`), one sentence on what this screen is for, and one primary button for the next step. Example (Transactions, no imports): "`spec.global.no_transactions_yet_start_by_importing` (“No transactions yet. Start by importing a file”)." [`spec.cash-flow.import_a_file` (“Import a file”)]. |
| **Empty (no results for filter)** | "`spec.dashboard.no_transactions_match_the_filter` (“No transactions match the filter”)." with the active chips and [`spec.dashboard.clear_filter` (“Clear filter”)]. Distinct from the empty state above. |
| **Error (load)** | Inline banner "`spec.global.we_could_not_load_the_data` (“We could not load the data”)." with [`table.retry` (“Try again”)] and `queue.details` (“Details”) expandable. The rest of the shell remains usable. |
| **Error (action)** | Banner or field-level message with cause and fix; the user's input is kept. |
| **Partial** | Some parts loaded, some failed: each widget fails on its own with its own retry; totals that depend on a failed part show `charity.unavailable` (“Not available”) and never a wrong number. Import reports partial success explicitly (some rows unparseable). |
| **Success** | See §5. |
| **Offline / session expired** | Banner `spec.global.the_connection_was_lost` (“The connection was lost”) / `spec.global.sign_in_again` (“Sign in again”) with a sign-in dialog that keeps the page state; nothing typed is lost. |

## 7. Audit and history display (NFR-AUD-01)

A **History** timeline appears as a tab in the transaction drawer, in the details of an import batch and of a rule/category.

Each entry: icon for the action, one sentence (`spec.global.category_changed_from_unclassified_to_groceries` (“Category changed from ‘Unclassified’ to ‘Groceries’”)), who (display name of the user who made the change), when (relative and absolute on hover), previous value → new value, the optional reason in quotes ("`import.col.reason` (“Reason”): ..." only if given). Entries are never edited or deleted. Newest first. A `tx.history.restore` (“Restore previous value”) link on reversible entries (**Proposal**, same restore action as the undo toast). The filter and sort component applies (type of action, user, date).

Provenance label vocabulary used in lists: `{tx.edit.source_value.rule} By rule #42`, `tx.edit.source_value.manual` (“Manual”), `tx.edit.source_value.migrated` (“Migrated”) (migrated). Approval vocabulary: `spec.ia.approved` (“Approved”), `spec.approval.pending` (“Pending”). Dates: `spec.ia.original` (“Original”), `spec.ia.effective` (“Effective”) (§2 of the overview, FR-DATE-02).

## 8. Messages catalogue (shared, proposed Hebrew with gloss)

| Situation | Message (he) | Gloss |
|---|---|---|
| Approve an unclassified row (refused, FR-APR-01) | "`spec.global.a_transaction_that_is_not_classified` (“A transaction that is not classified cannot be approved. Classify it first”)." | Cannot approve an unclassified transaction. Classify it first. |
| Delete a reserved category (FR-CAT-03; other category delete/rename pending, D-046) | "`spec.global.the_category_unclassified_is_a_fixed` (“The category ‘Unclassified’ is a fixed system category and cannot be deleted”)." | Reserved category; cannot be deleted. |
| Unsupported file type (FR-IMP-01) | "`spec.global.only_xlsx_or_csv_files_can` (“Only xlsx or csv files can be imported. No data was changed”)." | Only xlsx or csv; no data was changed. |
| Empty keyword (FR-RUL-03) | "`spec.global.enter_a_keyword` (“Enter a keyword”)." | A keyword is required. |
| Category in use (FR-CAT-05) | PENDING UX text: the earlier "reassign first" message is withdrawn (D-046); the rule is decided (D-056: cancel with a replacement, delete only if never used), the message text is still to be written by UX | |
| Approved row edit (FR-APR-06) | "`spec.approval.approved_transaction_the_change_is_recorded` (“Approved transaction. The change is recorded and it stays approved”)." | Approved. The change will be recorded and it stays approved. |
| Duplicate skipped (FR-IMP-06) | "38 `spec.global.transactions_already_exist_and_were_skipped` (“transactions already exist and were skipped. The existing transactions were not changed”)." | Existing transactions were not touched. |
| Stale preview | "`spec.global.the_data_changed_since_the_preview` (“The data changed since the preview was opened. Refresh it before applying”)." | Data changed; refresh preview before applying. |

## 9. Sign-in, session and "who am I"

Required by NFR-PRIV-01/SEC-01; the mechanism is the Architect's choice. UX requirements only:
- A single sign-in screen (D-051, NFR-AUTH-01): calm, Hebrew, product name and one sentence, one button "`spec.global.sign_in_with` (“Sign in with”) Google". cflow stores no passwords. Only invited Google accounts are allowed (D-136): another account sees "`spec.global.this_account_is_not_allowed_to` (“This account is not allowed to access. You can sign in with another Google account”)." (no hint about who is allowed). A cancelled Google consent or an error shows a plain message and the same button. The two-step verification of the Google accounts is outside the screen. The fallback sign-in with own passwords is not designed unless it is built (ADR 0004). Sign-in parameters (session length, throttling: Q-073) are not UX decisions.
- No page of the app is visible before sign-in.
- Session expiry never loses unsaved input (dialog over the page).
- The user menu shows the display name of the current user. Audit entries show that display name (NFR-AUD-01, NFR-EXT-01).
- Every user action in the UI is a distinct, named command (import, undo import, classify, approve, change rule, change settings, set effective date) so a permission can later hide or disable its control. Disabled-by-permission controls will use the same pattern as disabled-with-reason (the reason is stated in a tooltip and in text).

## 10. Error pages

| Page | Content | Actions |
|---|---|---|
| Not found (404) | "`spec.global.the_page_was_not_found` (“The page was not found”)." plus the nav stays | [`spec.global.to_the_overview` (“To the overview”)] |
| Server error (500) | "`spec.global.something_went_wrong_on_our_side` (“Something went wrong on our side. The data is safe and unchanged”)." (only if true for the action; otherwise `spec.global.the_last_action_may_not_have` (“The last action may not have been saved. Check it”)) | [`table.retry` (“Try again”)] [`spec.global.to_the_overview` (“To the overview”)] |
| No permission (future) | "`spec.global.you_do_not_have_permission_for` (“You do not have permission for this action”)." | [`import.back` (“Back”)] |
| Offline | "`spec.global.no_internet_connection` (“No internet connection”)." | auto-retry, [`spec.global.try_now` (“Try now”)] |
| Session expired | sign-in dialog over the page | [`spec.global.sign_in` (“Sign in”)] |
| Browser unsupported (D-040) | "`spec.global.this_browser_is_not_supported_use` (“This browser is not supported. Use a current version of a common browser”)." | list of supported browsers |

All error pages include the reserved `slot.error.*` area; copy neutral.

## 11. Shortcuts overview (the "?" dialog)

Global: `/` search, `?` shortcuts, `Esc` close. Lists: `↑↓` focus, `Space` select, `Shift+↑↓` extend, `Enter` open, `A` approve/unapprove, `C` category picker. To classify queue extras in its spec. The dialog lists only the shortcuts of the current screen first, then the global ones.

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
- 2026-12-24: Sign-in is for invited accounts, not for two household accounts (D-136).
