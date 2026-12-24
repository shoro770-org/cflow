# cflow UX overview

Status: draft
Date: 2026-12-15
Owner: UX designer

How cflow should feel and behave, and the rules every screen follows. Product behavior lives in the [PRD](../product/PRD.md); this document never changes it. Where a UX idea goes beyond the PRD it is marked **Proposal** and listed in [open-questions.md](open-questions.md). All example data in the UX documents is invented.

Related: [information-architecture.md](information-architecture.md), [screens/](screens/), [visual-direction.md](visual-direction.md), [wireframes/](wireframes/index.html).

## 1. Users and their jobs

Each user has their own data set and works alone on it (D-136); one of them is the operator, who also invites others. Users are not technical. They use a browser on a desktop-sized screen (NFR-PLAT-01, NFR-USE-01). The UI is Hebrew, right-to-left, with language and direction as a setting (FR-SET-01/02).

A reasonable assumption for design: each person opens cflow rarely (a few times a month), for a focused session of 10 to 30 minutes, and does not remember where things are between sessions. So the product must be self-explanatory on return, and must always say "what is the next useful thing to do".

| # | Job to be done | How often | What "done" feels like |
|---|---|---|---|
| J1 | "Bring in this month's data" (upload exports from banks and cards) | monthly | I know every account is up to date and nothing was doubled or lost |
| J2 | "Sort out what the system could not classify" | monthly, 5 to 30 items | The to-classify list is empty |
| J3 | "Confirm that the month is right" (approve) | monthly | The month is locked in my head and in the data; later changes do not touch it |
| J4 | "How much charity do I still owe?" | monthly, often just this | One number, and I trust it |
| J5 | "Where did the money go?" | monthly or when curious | I see categories, drill into a category, see the actual transactions |
| J6 | "This one is wrong, fix it" (category, flag, note, effective date) | occasionally | Fixed in seconds, stays fixed, I can see what it was before |
| J7 | "I imported the wrong file, take it back" | rare, stressful | Everything from that file is gone, I was told exactly what I would lose first |
| J8 | "Teach the system" (rules, categories) | occasionally | Next month fewer items need my attention; I understand why a rule fired |
| J9 | "Is cash coming in when I think it is?" (cash flow, effective date) | occasionally | Salary shows in the month the money really was available |
| J10 | "Change a global setting safely" (extra percentage, language) | very rare | I saw what it would change before it changed |

Priority order for design effort: J2, J1, J4, J3, J5, J6 (the monthly routine), then J7 to J10.

## 2. Design principles, as concrete rules

Each principle is written so a reviewer can tell whether a screen obeys it.

### P1 Always show the next step
- The Overview opens with a "month routine" strip: imported up to which date per account, how many to classify, how many to approve, charity remaining. Each item is a link into the right screen.
- Every empty state says what to do next, with a button.
- A finished list is a success state, not a blank page (`spec.queue.nothing_to_classify` (“Nothing to classify”) plus a link to approve the month).

### P2 One screen, one job
- Each screen has exactly one primary action, drawn as the only filled button. Everything else is secondary or a text link.
- No screen needs more than 3 filter controls visible by default. More are one click away (FR-XC-01 still holds: every field is filterable, see P6).

### P3 Show the effect before it happens, and say how big it is
- Any action that touches more than one transaction opens the same **impact preview**: "N will change, M will be skipped (and why)", an expandable before/after list, then a button that repeats the size (`spec.global.apply_to_14_transactions` (“Apply to 14 transactions”)).
- Used by: re-apply rules, re-parent category (all transactions, D-045), include-approved (re-apply rules), approve many, undo import, change extra percentage, migration. (FR-MGT-06, FR-RUL-10, FR-APR-02/04, FR-IMP-13, FR-APR-09.)
- The count in the preview equals the count applied (an acceptance criterion in several FRs). The UI computes both from one source.

### P4 Mistakes are cheap to undo, and the severity of the confirmation matches the damage
Three levels, applied consistently (details in [global-patterns.md](screens/global-patterns.md)):
1. **Instant, with "undo" toast**: a single transaction edit (category, flag, notes, effective date, approve/unapprove). No dialog. The toast offers `queue.undo` (“Undo”) for 10 seconds, using the previous value the audit trail already keeps (NFR-AUD-01). **Proposal** (needs the "restore previous value" action to exist).
2. **Impact preview + one confirm**: multi-row changes.
3. **Impact preview + explicit tick-box + red button**: destructive and wide: undo import, include approved in a rule re-apply (category deletion is limited to never-used categories, D-056) transactions, change extra percentage across past periods.

### P5 Trust through visible provenance
- Every classified transaction can answer "why": rule number and keyword, "manual", or "migrated". Shown in the row details and as a small label in the list.
- Approval is shown as a text label with an icon, not only a color (§4).
- Original and effective dates are always labelled (FR-DATE-02).
- The audit history (who, when, before, after, reason) is one click from any transaction (NFR-AUD-01).

### P6 Every field filterable and sortable, without clutter (FR-XC-01)
- Every column header is a button: click sorts (ascending, descending, none), a small funnel opens a filter popover suited to the type (text contains, number range, date range with date basis, value list including "empty", yes/no).
- Active filters appear as removable chips under the header, plus one `table.clearAll` (“Clear all”) link. Totals always follow the filtered rows (FR-XC-02) and say so (`spec.global.total_for_the_filter` (“Total for the filter”)).
- The same component is used in every table, so people learn it once. The exceptions are action buttons and checkboxes (listed in each screen spec).

### P7 Calm, not alarming
- Money going out is not red. Red is reserved for errors and destructive buttons. Expenses use neutral ink, income uses a positive hue, always with a sign or label (§4).
- No blinking, no sirens. Warnings are plain sentences with the cause and the fix.

### P8 Keyboard-first where the work repeats
The work queue, the transaction list and the rules list are fully operable by keyboard (§4.4). Everything else is at least reachable and operable with Tab, Enter, Space, Esc.

### P9 Do not make people think about the model
- Say `spec.uxo.transaction` (“Transaction”) (transaction), `col.ledger.category` (“Category”), `spec.uxo.rule` (“Rule”), not "record", "entity", "batch ID". The word `spec.uxo.batch` (“Batch”) is never shown; use `nav.import` (“Import”) (an import) and "`spec.uxo.the_file_from_12` (“The file from 12”).11".
- Technical identifiers (transaction ID, batch reference) are shown only in the details drawer under `spec.transactions.technical_details` (“Technical details”), copyable.

### P10 Personality-ready, neutral now
See §7.

## 3. Tone of voice for UI text

Applies to Hebrew first; the English version follows the same rules.

1. **Plain and short.** Sentences a person can read at a glance. No finance jargon where a normal word exists (`charity.toDonate` (“Remaining to donate”), not `spec.uxo.commitment_balance` (“Commitment balance”)).
2. **Gender-neutral Hebrew (important).** The users may be of different genders and the product speaks to all of them. Never address a person with gendered second-person verbs or pronouns (`spec.uxo.you_masculine` (“you (masculine)”), `spec.uxo.you_feminine` (“you (feminine)”), `spec.uxo.choose_masculine_imperative` (“choose (masculine imperative)”), `spec.uxo.choose_feminine_imperative` (“choose (feminine imperative)”)). Use:
   - infinitives for buttons and commands: `spec.cash-flow.import_a_file` (“Import a file”), `approval.single.approve` (“Approve”), `spec.uxo.save` (“Save”);
   - nouns for labels: `settings.charity.cancel` (“Cancel”), `col.ledger.approved` (“Approved”), `tx.edit.save` (“Save”);
   - impersonal forms for guidance: `spec.uxo.you_can_choose` (“You can choose”), `spec.uxo.check_it` (“Check it”), `spec.import.choose_a_provider` (“Choose a provider”);
   - plural or collective for help text when unavoidable (`spec.uxo.make_sure` (“Make sure”)).
3. **Say what happened and what is next.** "`spec.uxo.212_transactions_were_added_14_are` (“212 transactions were added. 14 are left to classify”)." not `spec.uxo.the_action_was_completed` (“The action was completed”).
4. **Errors**: what happened, in plain words, then what to do, never blame, never codes in the main text. "`spec.uxo.the_file_was_not_read_because` (“The file was not read because a date column is missing. You can choose another provider or check the template”)." Technical detail goes under an expandable `queue.details` (“Details”).
5. **Confirmations name the effect and its size**, and the button repeats the verb: `spec.global.delete_3_rules` (“Delete 3 rules”), not `col.ledger.approved` (“Approved”).
6. **No exclamation marks, no emoji, no jokes, no cheerfulness** in V1 copy. Neutral and kind. (Personality arrives later via the reserved slots, §7.)
7. **Numbers carry their unit** the first time on a screen (₪, %, `nav.transactions` (“Transactions”)).
8. **Consistent verbs**: `nav.import` (“Import”) (import), `spec.ia.classification` (“Classification”) (classify), `col.ledger.approved` (“Approved”) (approve), `approval.single.unapprove` (“Remove approval”) (unapprove), `import.history.undo` (“Undo import”) (undo import), `table.filter.apply` (“Apply”) (apply). The same word for the same thing everywhere, matching the glossary.
9. **Optional fields are labelled `spec.prd.optional` (“optional”)** (reshut, as in the PRD), never "optional" asterisks or red stars. Required fields have no special mark except the Save button staying disabled with a reason on hover/focus.
10. **Do not expose the rule engine's vocabulary**: "first match wins" is explained once in plain words: "`spec.uxo.the_first_matching_rule_in_the` (“The first matching rule in the list decides. So order matters”)."

All visible strings come from a translatable catalogue (FR-SET-01). Copy in these docs is the proposed Hebrew with an English gloss; the final catalogue is a build task.

## 4. Accessibility rules

Target: WCAG 2.2 AA for everything, AAA for body text contrast where cheap. Household of two, but one of them may have weaker eyesight or color perception; and it is the right thing to do.

### 4.1 Never color alone (FR-DASH-09, FR-DATE-02)
- Approval: label `spec.ia.approved` (“Approved”) + check icon vs `spec.approval.pending` (“Pending”) + empty-circle icon. Color is a third cue.
- Effective-date override: the effective date has the text marker `spec.ia.effective` (“Effective”) and a distinct icon (calendar with arrow); the original date has the text `spec.ia.original` (“Original”) when both show.
- Income vs expense: sign (+ / −) and the column or label; refund has the chip `charity.refund` (“refund”).
- Charity: `spec.uxo.remaining` (“Remaining”) vs `charity.overpaid` (“Overpaid”) is text; progress bars carry the number.
- Charts: values on hover **and focus**, direct labels, and a `spec.uxo.show_as_a_table` (“Show as a table”) toggle on every chart (FR-DASH-09). Series differ by pattern/marker and position as well as color (see [visual-direction.md](visual-direction.md)).
- Status chips (undone, manual, migrated, unapproved) always contain text.
- Form errors: icon + text message under the field + the field border; the error summary is announced.

### 4.2 Contrast and size
- Text contrast at least 4.5:1 (normal) and 3:1 (large text and UI component boundaries, icons that carry meaning). The palette in the visual direction is checked against these in both light and dark.
- Default body size 16 px; minimum 13 px for secondary text; the interface respects browser zoom to 200% without breaking layout, and the user's text-size preference.
- Click/tap targets at least 32 x 32 px in dense mode and 40 px in comfortable mode; spacing between adjacent targets at least 4 px.
- Respect `prefers-reduced-motion`: no non-essential animation; charts do not animate in; success moments are static.

### 4.3 Structure for assistive technology
- Real headings in order, landmarks (navigation, main), a "skip to content" link first in tab order.
- Tables are real tables with header cells, sortable headers expose `aria-sort`, filter chips are a labelled list, row selection announces counts (`spec.transactions.5_transactions_selected` (“5 transactions selected”)).
- Dialogs trap focus, return focus to the trigger, close on Esc (except while a destructive request is running), and have an accessible name stating the action and its size.
- Toasts use polite live regions; errors use assertive live regions only when they block work.
- Language attribute and direction attribute are set from the setting on the root element and on any embedded text of another language (descriptions in Latin letters).

### 4.4 Keyboard use
- Everything reachable by Tab in visual order, which in RTL runs right to left, top to bottom. Focus ring is always visible (2 px, high contrast, offset).
- Global: `/` focus the search/filter box of the current list; `?` open the shortcut list; `Esc` close dialog/drawer/popover.
- Lists: `↑`/`↓` move the row focus, `Space` toggles selection, `Shift+↑/↓` extends selection, `Enter` opens the details drawer, `A` approve/unapprove the focused row (or the selection), `C` focus the category picker (see the work queue spec).
- Arrow keys in RTL: `←` and `→` follow the visual direction of the layout (in RTL, `→` moves to the previous item), for tabs, steppers and tree expand/collapse. Up/down never change.
- Shortcuts are optional accelerators, never the only way; letter shortcuts are disabled while typing in a field.
- Detailed key maps are in each screen spec.

## 5. RTL, mixed text and formatting rules

### 5.1 Layout mirroring
- The whole layout is mirrored in RTL: navigation on the right, the details drawer opens on the left, table columns run right to left (first column at the right), primary button at the left end of a button row (the end of reading order), "back" arrows point right.
- Build with logical properties (start/end, not left/right) so that switching direction (FR-SET-02) mirrors everything with no per-screen rework. Wireframes in `wireframes/` demonstrate this and have an RTL/LTR toggle.

### 5.2 Direction-aware icons
| Mirror in RTL | Do not mirror |
|---|---|
| back/forward arrows, chevrons, "next/previous", breadcrumb separators, expand/collapse carets, undo/redo arrows, list-indent, progress and stepper direction, "send/export" arrows with a direction | check marks, clock, search (magnifier), plus/minus, warning triangle, info "i", calendar, trash, funnel (filter), lock, logos, play, currency symbols, **numerals and charts' value ordering** |

### 5.3 Mixed Hebrew, Latin and numbers
- Free text from providers (descriptions, notes, rule keywords) is rendered inside an element with `dir="auto"` (or a bidirectional isolate), so a description like `{spec.ia.coffee} Coffee PAYBOX 4412` or `AMZ Mktp IL` keeps its own order and does not scramble neighbouring cells.
- Numbers, amounts, dates, percentages and IDs are always isolated left-to-right (`dir="ltr"` isolate) inside RTL text, so "−1,250.00 ₪" never flips its sign or digits.
- Currency, dates and numbers are formatted by the platform's locale formatter for the current language, never by hand-built strings (FR-SET-03): Hebrew locale puts the shekel sign after the number; dates read day.month.year; thousands separator comma, decimal point. Digits are Western digits in V1.
- **Amounts are exact, never rounded (D-044, D-053, NFR-MONEY-01).** Display convention (decided, option A): as many decimals as needed, at least 2 and at most 6, no trailing zeros beyond 2. Transaction amounts always show 2 decimals; a non-zero fraction is never hidden; totals, balances and charity figures show their exact value under the same rule. Never round, truncate or "approximate", and never show a total that is a sum of rounded parts. Fixed-width (tabular) figures, aligned on the decimal point; amount columns aligned to the end side. A provider file amount with more than two decimals is rejected (reason `amount_precision`) and listed as unparseable in the import preview; the UI never rounds it. The extra percentage accepts at most two decimals (D-054). Percentage labels (shares, progress) are display-only ratios, never inputs to any calculation, with exact figures beside them.
- Truncation: single-line ellipsis at the end of the text in its own direction; the full text in a tooltip and in the details drawer; never truncate numbers or dates.
- Search and filter text boxes use `dir="auto"` so typing Latin letters in a Hebrew UI works; the keyword field of a rule shows its trailing/leading spaces visibly (a small "·" marker) because spaces change matching. **Proposal**: trim on save and tell the user (`spec.uxo.the_spaces_at_the_edge_of` (“The spaces at the edge of the word were removed”)).
- Sorting text uses the locale's collation (Hebrew letters sort in alphabet order; Latin after/before consistently, one rule for the whole app).
- Category names and rule keywords may be Hebrew, Latin or mixed; never assume the first letter is Hebrew (for example for avatar initials or alphabet jump).

### 5.4 Charts in RTL
- Time runs right to left on horizontal time axes (January at the right) so the chart reads in the same direction as the table next to it; the value axis sits on the right; legends align to the right.
- Numbers on axes and in tooltips stay left-to-right isolated; labels inside bars follow rule 5.3.
- Horizontal bar charts (expenses by category) grow from the right edge toward the left; category labels sit at the right.
- A direction switch to LTR mirrors all of this. See [visual-direction.md](visual-direction.md) §7.

### 5.5 Dates and the date basis
- Period selector shows month names in Hebrew, Gregorian ("`spec.dashboard.december` (“December”) 2026"). The Hebrew calendar is not used (charity year is the Gregorian year, FR-CHR-08).
- Dates in lists: `15.12.2026` (locale), year omitted only in a heading where the period is already stated.
- A transaction with an effective date shows two dates on two lines (original and effective) with the labels of §4.1.

### 5.6 Text length
Hebrew is short, English is 20 to 40% longer; all buttons, chips and column headers must tolerate that growth (no fixed-width labels) so adding English does not need redesign.

## 6. Layout and density rules (summary; details in the visual direction)

- Desktop-sized first: design width 1280 to 1920 px; usable at 1024 px. No mobile layout in V1 (NFR-USE-01), but components should reflow gracefully, since a narrow window must never break.
- App frame: a persistent navigation column (right in RTL), a page header with the page title, the period and date-basis controls where relevant, then content on a 12-column grid with a maximum content width of about 1440 px.
- Density switch `spec.uxo.compact_view` (“Compact view”) in tables (comfortable 44 px rows, dense 32 px rows), remembered in the browser.
- Whitespace separates groups; lines and boxes are used sparingly.

## 7. Making room for personality later (no mascot designed now)

The owner plans a humorous character later (PRD 3.2). V1 does not design it and keeps copy neutral. V1 does these things so the character can be added without redesign:

1. **Reserved slots.** Every place where personality can live is a named, empty-by-default component with a stable key:

   | Slot key | Where | V1 content | Later |
   |---|---|---|---|
   | `slot.empty.*` | empty states (no data yet, no results, nothing to classify, no imports) | one neutral line + the next-step button, a neutral line illustration area (200 x 140) | the character in a pose, a one-liner |
   | `slot.loading.*` | page and long-task loading (import parsing, preview, reconciliation) | skeletons + "`spec.uxo.one_moment_loading` (“One moment, loading”)..." | character animation, rotating one-liners |
   | `slot.success.*` | after import, after the last unclassified item, after approving a month, after migration reconciliation with zero differences | a static check icon and one factual sentence | celebration, joke |
   | `slot.tip.*` | a "tip of the day"/hint rail at the bottom of the Overview and on first visit to a screen | hidden in V1 (no tips) | character tips; tips can point at features |
   | `slot.error.*` | 404, server error, offline, session expired, import failed | neutral message + actions | apologetic character |
   | `slot.greeting` | top of the Overview | the page title only | a greeting that varies with the time of day or month state |
   | `slot.assistant` | a persistent, dismissible help button area at the end of the navigation column | nothing | entry point to the character and, later, to AI suggestions (PRD 3.2) |

2. **Copy is data.** Each of those strings has its own catalogue key and a `tone` attribute (neutral, friendly, humorous) so a later "voice" setting can switch the whole set. V1 ships only `neutral`.
3. **Space is reserved, not decorated.** The slot containers exist in layout with a fixed size so adding an illustration does not shift anything. In V1 they hold small neutral line art in the product's icon style.
4. **Moments are already identified.** The "month finished" moment (all accounts imported, nothing to classify, month approved) is a first-class state in the Overview (see [dashboard](screens/dashboard.md)) and is the natural home for the first bit of personality.
5. **Behavior is not personality.** The character must never be needed to understand a screen, and never covers data. Motion obeys reduced-motion. Humor never appears on error messages about money or destructive confirmations (rule for the later designer).
6. **Future AI suggestions** (PRD 3.2, NFR-AI-01) get a reserved visual pattern: a "suggestion" chip on a transaction row and in the work queue with accept/ignore, using a reserved neutral color role (`accent-suggest` in the visual direction). Nothing is shown in V1.

## 8. Key UX decisions (referenced as UXD-nn)

| ID | Decision | Why |
|---|---|---|
| UXD-01 | The Overview leads with a **month routine strip** derived from existing data (last imported date per account, count to classify, count to approve, charity remaining). No new data or states. | Turns four separate jobs into one guided habit; always shows the next step (P1). |
| UXD-02 | **"To classify" is a top-level navigation item with a live badge**, and is a focused keyboard-driven queue, not just a filter of the ledger. It offers "approve as I classify" (**Proposal**, default on). | It is the most repeated work; speed here decides whether the product is pleasant. |
| UXD-03 | One **period + date basis control** in the page header of Overview, Transactions, Charity, Cash flow; the basis is a visible two-option control, never hidden in a menu. | FR-DASH-08, FR-DATE-04: the active basis must always be visible. |
| UXD-04 | One **impact preview** pattern for every multi-row or global change. | Consistency; satisfies FR-RUL-10, FR-APR-04, FR-APR-09, FR-IMP-13, FR-MGT-06 with one learned behavior. |
| UXD-05 | **Details drawer** (opens on the end side) for a transaction, with tabs: Classification, Dates, Notes, History. Editing happens there or inline in the list, never on a separate page. | Keeps context; mirrors in RTL. |
| UXD-06 | **Rule tester and "why this category"** in the rules screen and the drawer, with shadowed-rule warnings. | R-003 (order sensitivity) and trust (P5). |
| UXD-07 | **Expenses are neutral ink, income is positive-hue, nothing money-related is red**; signs and labels always present. | Calm (P7), accessible (4.1). |
| UXD-08 | **Charts: ranked single-hue bars for categories, no legend needed**; paired bars with a net line for income/expense; a table toggle on every chart. | Many categories (about 19 parents) make a color-per-category chart unreadable and inaccessible. |
| UXD-09 | **Gender-neutral Hebrew** (infinitives, nouns, impersonal forms) across the UI. | Users of different genders; Hebrew imperatives are gendered. |
| UXD-10 | **Personality slots** reserved with stable keys; V1 copy neutral. | Later mascot with no redesign (§7). |
| UXD-11 | **Charts run right to left** in Hebrew (time axis, value axis on the right), mirrored in LTR. | Reads in the same direction as the adjacent table (UX decision, 2026-12-16; was Q-UX-06). |
| UXD-12 | **A new rule asks where to go with a preview**, default right after the system rules ("bit", "paybox") of its list (D-132; was the top of the list). | Order is meaning; the preview shows what it would change (was Q-UX-07). A new rule does not win over the payment-app rules unless it is moved above them on purpose. |
| UXD-13 | **User display names come from the Google account** (D-051), editable in the profile, shown as initial circle plus text. | No separate profile setup (was Q-UX-08). |
| UXD-14 | **One file per import in V1**; a multi-file queue is the first post-V1 improvement. | Keeps the preview clear (was Q-UX-10). |
| UXD-15 | **Migration saves once at the end of the previews** (the owner-run checks stay separate steps). | Easier to explain and re-run (was Q-UX-11). |
| UXD-16 | **Exact duplicate rule keywords are refused**, with a link to the existing rule. | The second could never apply (was Q-UX-12). |
| UXD-17 | **Permanent categories can be renamed in label only** (D-056); never cancelled or deleted. | Decided by D-056 (was Q-UX-13). |
| UXD-18 | **Light and dark themes** are both specified (role-based tokens), following the system with a switch. | Cheap if built role-based from the start (was Q-UX-15). |
| UXD-19 | **The month routine strip is shown** on the Overview. | Derived data only; answers "what now" (was Q-UX-16). |

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
- 2026-12-21: UXD-12: a new rule's default place is right after the system rules (D-132).
