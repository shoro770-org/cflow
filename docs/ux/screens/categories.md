# Screen: Categories

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **`nav.categories` (“Categories”)** (under `spec.ia.manage` (“Manage”)). Wireframe: [categories.html](../wireframes/categories.html).

**Purpose.** Maintain the two-level category tree (parent / sub) for income and expenses, understand where each is used, and change structure without surprises.

**PRD coverage.** FR-CAT-01..04, FR-CAT-05, FR-MGT-01, FR-MGT-06, FR-XC-01, FR-APR-03; D-045, D-046, D-056; ADR 0018 (parent derived at read time, cancel with replacement), BR-18.

## 1. Layout

```
Page header: {nav.categories} Categories                [{spec.categories.search} Search]                    [ + {col.ledger.parent_category} Parent category ]  [ + {categories.action.addSub} Add sub ]
Tabs:        ( {dash.expenses} Expenses )  ( {dash.income} Income )
Tree table:  ⠿ | {categories.col.name} Name | {col.ledger.type} Type | {nav.transactions} Transactions | {categories.col.rules} Rules | {categories.col.approved} Approved | ⋮
   ▾ {spec.ia.food} Food                                   expense   1,204    38     1,100
        {spec.ia.groceries} Groceries                                         812      21     760
        {spec.categories.cafes_and_restaurants} Cafes and restaurants                                   392      17     340
   ▸ {spec.categories.housing} Housing
   ▾ {spec.ia.unclassified} Unclassified  🔒  ({spec.categories.system} System)
   ▾ {spec.categories.internal_transfer} Internal transfer 🔒 ({spec.categories.system} System)  "{spec.categories.not_included_in_totals} Not included in totals"
   ▾ {nav.charity} Charity 🔒 ({spec.categories.system} System)  "{spec.categories.used_to_calculate_the_amount_donated} Used to calculate the amount donated"
```
- Parents expand to subs (`←/→` follow the RTL visual direction). A flat table view toggle (`spec.categories.flat_view` (“Flat view”)) lists every sub category with its parent as a column, which makes sorting and filtering by any column possible (FR-XC-01). Tree view still sorts/filters at each level.
- Columns: name, kind (income/expense), transaction count, rule count, approved-transaction count; each filterable and sortable. Counts link to Transactions or Rules filtered by this category.
- Reserved categories (unclassified, internal transfer, charity) carry a lock icon and the text `spec.categories.fixed` (“Fixed”); they can be renamed (label only; their function is tied to an internal marker, D-056) but cannot be cancelled, deleted, or used as a replacement; trying to delete or cancel shows the message of FR-CAT-03 ("`spec.categories.the_category_is_a_fixed_system` (“The category ... is a fixed system category and cannot be deleted”)."). Adding sub categories under reserved parents is not offered (UXD-17).

## 2. Actions

### Add
Parent: name (required, unique within kind). Sub: name, parent (picker), kind inherited. Inline row creation; `Enter` saves, `Esc` cancels. Duplicate names get `spec.categories.a_category_with_this_name_already` (“A category with this name already exists”).

### Rename (D-056, ADR 0018 section 6)
Always allowed, inline (`F2`). It relabels the category everywhere; no totals change. Effect text beside the field: "`spec.categories.the_change_renames_only_everywhere_amounts` (“The change renames only, everywhere. Amounts do not change”)." The name must be unique among siblings of the same kind, case-insensitive: `spec.categories.a_category_with_this_name_already` (“A category with this name already exists”). Level 1 (undo toast), audited.

### Re-parent a sub category (D-045, ADR 0018 section 1)
Always possible; applies to **all** transactions of the sub category, approved ones included; a sub category has exactly one parent in every view (the parent is derived at read time, no transaction is rewritten).
- Drag a sub onto another parent, or "`categories.action.reparent` (“Move to another parent”)..." → **impact preview** ([global patterns §3](global-patterns.md)) with explicit confirmation. Because past reports change retroactively, the preview shows **per year** the totals of the old parent and of the new parent, before and after, plus "`spec.categories.the_parent_of_392_transactions_will` (“The parent of 392 transactions will change”) (52 `spec.categories.not_approved` (“Not approved”), 340 `categories.col.approved` (“Approved”))". There is no "include approved" option: it always applies to all.
- Primary button repeats the size: `spec.categories.move_392_transactions` (“Move 392 transactions”). Approved transactions stay approved; the change is audited (old parent, new parent, optional reason, number of transactions affected).
- Result: "`spec.categories.the_parent_of_392_transactions_was` (“The parent of 392 transactions was changed”)."

### Cancel "from now on" with a replacement (D-046, D-056, ADR 0018 sections 2-4)
Menu item "`categories.action.cancel` (“Cancel from now on”)..." on a **sub** category (not on reserved categories; not on parents).
```
{spec.categories.cancel_groceries_from_now_on} Cancel ‘Groceries’ from now on
{spec.categories.new_transactions_cannot_use_it_old} New transactions cannot use it. Old transactions keep the original category, but reports and charts show them under the replacement category.
{categories.cancel.replacement} Replacement category  [ picker: {spec.categories.active_subcategories_of_the_same_type} Active subcategories of the same type, without fixed categories ]
{spec.categories.rules_that_will_move_automatically_to} Rules that will move automatically to the replacement category (21):  [expand: table: #, keyword, flag]
{spec.categories.effect_on_reports} Effect on reports ({import.steps.preview} Preview): {spec.categories.for_each_year_the_totals_of} for each year, the totals of "{spec.ia.groceries} Groceries" {spec.categories.and} and-"{spec.categories.shopping} Shopping" {spec.categories.before_and_after} before and after    [table]
{import.col.reason} Reason ({spec.prd.optional} optional)  [__________]
☐ {categories.cancel.understood} I understand that past reports will change
[ {settings.charity.cancel} Cancel ]                                  [ {spec.categories.cancel_groceries_and_move_21_rules} Cancel ‘Groceries’ and move 21 rules ]
```
- Replacement is required; options are active, non-reserved sub categories of the same kind, not the category itself. A chain is allowed (if the replacement is cancelled later, reports follow the chain to the first active category).
- The confirmation lists the rules that will be **retargeted** to the replacement (count and rows, FR-RUL), each audited (D-056).
- Level 3 (past reports change retroactively): preview + tick box; the button is the primary color (not red: nothing is deleted).
- After confirming: the category row shows the tag `{spec.categories.cancelled_reported_under} cancelled, reported under <replacement>`; it is hidden from every picker used for new assignment, but still shown on old rows. In Transactions both the stored category and the **rolled-up** category are columns, each filterable and sortable (ADR 0018 section 2.5); Overview, charts, matrix and cash flow use the rolled-up category.
- **Reactivate**: `categories.action.reactivate` (“Reactivate”) on a cancelled category → same retroactive-report preview; offer `spec.categories.also_restore_the_21_rules_that` (“Also restore the 21 rules that were moved”) from the same operation; blocked with a message if an active sibling has the same name.
- **Re-point** the replacement: `spec.categories.change_replacement_category` (“Change replacement category”) with the same preview.

### Delete (D-056)
`categories.action.delete` (“Delete”) is offered only for a category that was **never used** (no transactions, no rules, not a replacement). Level 2 confirm: "`spec.categories.delete_pets_the_category_is_not` (“Delete ‘Pets’? The category is not in use”)." For a used category the menu item is replaced by "`categories.action.cancel` (“Cancel from now on”)..." with the explanation "`spec.categories.a_category_in_use_cannot_be` (“A category in use cannot be deleted. You can cancel it and choose a replacement category”)." There is no merge feature: cancel with replacement is the non-destructive merge; physically moving transactions is an ordinary bulk classification (approved rows only through the explicit option of FR-APR-04).

## 3. Fields (add / edit drawer)

| Field | Control | Validation |
|---|---|---|
| `categories.col.name` (“Name”) | text, `dir="auto"` | required, unique under the same parent |
| `col.ledger.parent_category` (“Parent category”) | picker | required for sub categories; one parent only (FR-CAT-01) |
| `col.ledger.type` (“Type”) | read only after creation (income/expense) | - |

## 4. States

| State | Behavior |
|---|---|
| Fresh install | The reserved categories exist; hint "`spec.categories.you_can_migrate_the_categories_from` (“You can migrate the categories from the sheet or start creating”)." |
| Search no results | standard |
| Loading / error / partial | standard, counts column may show "..." |
| Reserved action attempted | message of FR-CAT-03 inline |
| Cancelled category | tag `{spec.categories.cancelled_reported_under} cancelled, reported under <replacement>`; counts remain; not selectable for new assignment |
| Used category, delete attempted | replaced by the cancel dialog |
| Success | `spec.categories.the_category_was_added` (“The category was added”) toast; changes appear in the dashboard immediately (FR-MGT-01 AC, no refresh) |

## 5. Keyboard
`↑/↓` focus · `←/→` collapse/expand (visual direction) · `F2` rename · `Enter` open edit · `Alt+↑/↓` reorder within parent (order is for display only; sorting alphabetically is available as a toggle).

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
