# Screen: Settings

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **`nav.settings` (“Settings”)** (under `spec.ia.manage` (“Manage”)). Wireframe: [settings.html](../wireframes/settings.html).

**Purpose.** Change the few global settings, and see what a change would do before it does it.

**PRD coverage.** FR-SET-01..06, FR-MGT-04, FR-CHR-03, FR-CHR-10, FR-APR-09, D-022, D-033, FR-XC-01.

## 1. Layout
Single column, section cards with a left (end side) mini index; each section saves independently (no giant Save button).

Sections, in order:
1. `settings.language.title` (“Language and direction”) (Language and direction)
2. `nav.charity` (“Charity”) (Charity)
3. `spec.settings.opening_balances` (“Opening balances”) (Opening balances), collapsed, labelled `spec.prd.optional` (“optional”)
4. `spec.settings.flags` (“Flags”) (Flags), informational
5. `spec.settings.display` (“Display”) (Display: density, dark/light/system)

## 2. Language and direction (FR-SET-01/02)
- **Language**: select (`language.nativeName` (“English”); English appears when available). V1 offers Hebrew only; the control is present and shows `language.nativeName` (“English”) with the note `spec.settings.more_languages_will_be_added_later` (“More languages will be added later”) so the setting is visible (FR-SET-01).
- **Direction**: radio "`spec.settings.by_language` (“By language”) (`spec.settings.recommended` (“recommended”))" · `settings.language.rtl` (“Right to left”) · `settings.language.ltr` (“Left to right”). Changing applies instantly to the whole interface (preview in place, no reload), with a banner `spec.settings.the_direction_changed_revert` (“The direction changed. Revert”) for 10 seconds. A mini live preview card shows a sample table and chart mirrored. Direction is per household setting; saved in app settings (FR-SET-05).
- Number/date formats follow the language (FR-SET-03) and are shown as a read-only sample: "15.12.2026 · 1,234.56 ₪".
- Mixed text sample: "`spec.ia.coffee` (“Coffee”) PAYBOX 4412 · ‎−120.00 ₪" shown so the person sees correct bidirectional display (FR-SET-04).

## 3. Charity: the extra percentage (FR-CHR-03, FR-APR-09)

```
{nav.charity} Charity
 {spec.ia.ma_aser} Ma'aser ({spec.settings.fixed} fixed)            10%   (text, lock; not editable)
 {spec.ia.surcharge} Surcharge ({spec.ia.chomesh} chomesh)           [ 10 ]%    ← editable number, 0 to 100, **at most two decimals** (D-054), exact as typed
 {spec.settings.total_required_from_the_base} Total required from the base       20%   (live: 10% + the field)
 [ {settings.charity.view} View the impact ]  (appears only when the value differs from the saved one; primary)
```
- The save button does not save directly. It opens the **impact preview** (level 3):
  - Title "`spec.settings.changing_the_surcharge_percent_from_10` (“Changing the surcharge percent from 10% to 12”)%".
  - Table by period: month rows grouped by year, with the year row first: columns `charity.colPeriod` (“Period”) · `settings.charity.beforeCol` (“Required before”) · `settings.charity.afterCol` (“Required after”) · `settings.charity.diffCol` (“Difference”) (FR-APR-09 AC: required before and after per affected period). Also the running balance at the end of the latest period before and after. Sortable and filterable (FR-XC-01).
  - Plain warning: "`spec.settings.the_change_is_recalculated_for_all` (“The change is recalculated for all periods, even periods already approved. Transactions do not change, only the required charity amount”)." (D-033, only the charity figures change.)
  - Tick `settings.charity.ack` (“I understand the calculation changes for approved periods too”), This is level 3 but not destructive, so the button uses the primary color, not red, together with the tick box. The primary button repeats the change: `spec.ia.change_to_12_and_recalculate` (“Change to 12% and recalculate”).
  - `settings.charity.cancel` (“Cancel”) leaves the value unchanged and restores the field to the saved value (FR-APR-09 AC).
- Note below: "`spec.settings.setting_a_different_percent_per_period` (“Setting a different percent per period will be possible later”)." (Later, D-033.)
- Validation: number only; more than two decimals rejected `spec.settings.up_to_two_digits_after_the` (“Up to two digits after the point”); empty is rejected `settings.charity.empty` (“Enter a percentage.”); negative rejected; over 100 warns "`spec.settings.the_percent_is_above_100_make` (“The percent is above 100. Make sure it is correct”)." (non-blocking, **Proposal**).
- Success: toast "`spec.ia.the_percent_was_updated_recalculated_for` (“The percent was updated. Recalculated for all periods”)." and a link to the Charity page.
- Charity period default: calendar year (FR-CHR-08) shown as read-only info.

**Charity tracking (D-139, FR-SET-07):** a switch above this section, "`settings.charityTracking.label` (“Show the charity screen and figures”)". Off hides the menu entry, the Charity page (its address explains that tracking is off), the overview widget, the surcharge field and the ma'aser flag everywhere: the table column with its filter, the queue (switch, key F, bulk, new rule), the transaction and rule forms, their histories, the description check, the re-apply preview and the history match. No screen then sends a flag and the server keeps it right (FR-SET-07). A new user sees the question `charity.choice.title` (“Do you want to track ma'aser (charity)?”) above every screen until they answer; two equal buttons, nothing preselected. For a new user the surcharge starts at 0. The text under the switch says that the balance runs from the first month, also over months when tracking was off, and which income counts; after switching on, a message says that all income counts, the past included (for the user of before: only flagged income, so the flag of past income is worth a check). While tracking is on, the flag of a new income rule or an income category starts on where all income counts. While a choice is being saved the control is disabled and says so. The menu waits for the choice, which comes with the session answer, so it is drawn once.

## 4. Opening balances (optional, FR-SET-06, FR-CHR-10, D-022)
Collapsed card titled "`spec.settings.opening_balances` (“Opening balances”) (`spec.prd.optional` (“optional”))" with the sentence "`spec.settings.not_needed_to_use_the_system` (“Not needed to use the system. All balances start at zero”)." Expanded:
- **Opening charity balance**: amount field with a `spec.settings.owed_overpaid` (“Owed / overpaid”) choice (sign explicit in words), default 0.00. Helper: "`spec.settings.affects_the_cumulative_balance_of_all` (“Affects the cumulative balance of all later periods. You can change it any time”)." Changing it shows a small preview "`spec.settings.the_cumulative_balance_at_the_end` (“The cumulative balance at the end of the last period will change from”)-₪600 `spec.settings.to` (“to”)-₪900" (derived; level 2 confirm).
- **Opening balance per account**: a table (all columns sortable/filterable): account/card nickname, provider, balance (default 0.00), last changed. Inline editable; each saves on blur with a toast. Helper: "`spec.settings.opening_balances_do_not_change_income` (“Opening balances do not change income, expenses or charity amounts. They will be used later for a cash-flow forecast”)." (FR-SET-06 AC).
- **Correct a mistake** (FR-MGT-07#2): each account in the list has "`settings.balances.rename` (“Rename”)", which opens the nickname in place, and a switch "`settings.balances.inUse` (“In use”)". A switched-off account takes no new file; its transactions and figures stay, and it can be switched on again. The company cannot be changed and there is no delete.
- An empty accounts list: "`settings.balances.empty` (“No accounts yet. Add the first one above.”)".
- **Add an account or card** (FR-MGT-07, M10-08), a card above the balances: provider, nickname, optional opening balance. The hint asks not to write the card or account number, and a nickname with six digits or more in a row, in any script and whatever stands between them, is refused with a reason at the field. A company whose files cannot be imported yet is marked as such, before and after adding. No field for the identifier in the provider's files: nothing reads it yet.

## 5. Flags (informational)
The PRD defines one flag, the ma'aser flag (`col.ledger.flag` (“Ma'aser flag”)). This section explains it and shows how it is used; it has no switches in V1:
- Plain definition: "`spec.settings.ma_aser_flag_on_income_it` (“Ma'aser flag: on income it means it counts in the base. On an expense it means it is deducted from the base”)."
- Counts: flagged income rules / flagged expense rules / unflagged; links to the rules list filtered by flag.
- Reminder that flags are per rule (FR-CHR-07).
- (Decided, D-110: V1 has only the ma'aser flag; if a second flag is ever needed, this section is the home for managing them.)

## 6. Display
- Density default (comfortable/dense), theme (system/light/dark), stored per browser.

## 7. States

| State | Behavior |
|---|---|
| Loading | skeleton cards |
| Save error | inline banner in the section; value kept |
| Unsaved changes | the section shows `spec.settings.there_are_unsaved_changes` (“There are unsaved changes”) and warns before leaving the page |
| Impact preview loading | table skeleton; the primary disabled |
| Stale preview | refresh message (global patterns §3.6) |
| Success | toast + the section shows "`spec.settings.saved_at` (“Saved at”)-<time> `tx.edit.by` (“by”) <user>" |

## 8. Keyboard
Standard form navigation; `Enter` in the percentage field opens the preview; dialog traps focus.

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
