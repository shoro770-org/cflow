# UX open questions and PRD issues

Status: draft
Date: 2026-12-15
Owner: UX designer

Part A: questions for the owner, in plain language, each with options and a recommendation (IDs `Q-UX-nn`, referenced from the screen specs). Part B: places where the accepted PRD was hard to use, ambiguous or in tension, each with a proposed fix (IDs `P-nn`). Nothing here changes the PRD; the coordinator decides what to move into the PRD, the decision log or `risks-and-questions.md`.

## Status after the owner decisions of 2026-12-16

The owner's decisions in PRD PR #2 (D-043..D-049) and the PRD session's disposition (`docs/risks-and-questions.md`) were applied to the UX documents. All other owner questions below stay **OPEN**; none was answered and none became a decision.

| Item | Status |
|---|---|
| Q-UX-05 (sub-category under two parents) | **Closed, obsolete**: D-045 makes re-parent apply to all transactions, approved included; no split parents; re-parent keeps an impact preview |
| P-01 | **Resolved by D-045** |
| P-02 (delete a used category vs approved protection) | **Under redesign** (D-046, FR-CAT-05 placeholder; UX screens marked pending) |
| P-10 (income vs refund when classifying a credit) | **Resolved by D-043** (kind of the category decides; unmatched credit is unclassified with "זיכוי" as a provisional hint) |
| P-03, P-05, P-06, P-09, P-14, P-15 | **Fixed editorially in the PRD** (FR-RUL-11, FR-XC-01, FR-APR-02, FR-SET-06, FR-XC-02) |
| P-04 (accounts), P-07 (bit/paybox rule), P-08 (chart b context months), P-11 (migration input), P-12 (restore previous value), P-13 (flags) | **Open as PRD questions** with proposed defaults: Q-056, Q-051, Q-043, Q-058, Q-048, Q-063 |
| Q-UX-04 (undo toast) | stays open; depends on the restore action (Q-048) |
| Q-UX-09 (one-month chart context) | stays open; PRD side is Q-043 |
| Q-UX-14 (flags) | stays open; PRD side is Q-063 |
| Q-UX-01..04, 06..08, 10..13, 15, 16 | **Open** for the owner |

New UX-side consequences of the decisions (not owner questions, listed for the record): amounts are never rounded and the display convention is the Architect's open item Q-039 (UX default: exact value, two decimals only when the value has no more); category rename/delete/merge screens are placeholders until the redesign (D-046); installments (Q-040) are pending; the migration wizard gained an owner-run ID compatibility check (FR-MIG-07, D-048); card dates are purchase dates (D-047).

## Part A. Questions for the owner

### Q-UX-01 Which visual style?
Three looks are described in [visual-direction.md](visual-direction.md) and the wireframes use the first.
- **A. Calm Paper**: warm off-white, deep teal, calm and trustworthy.
- **B. Clear Ledger**: cool grays and blue, dense, like a banking tool.
- **C. Friendly Pop**: colorful and rounded, playful.
Recommendation: **A**. It feels like a well-kept household ledger, stays professional, and leaves room for the future funny character.

### Q-UX-02 Approve automatically while classifying?
In "To classify", when you give a transaction a category you have just looked at it. Should that also mark it as approved?
- **Yes, on by default, with a switch to turn it off** (fewer clicks; approval is still recorded separately).
- **No, always two steps** (classify now, approve later in bulk).
- **Ask once and remember.**
Recommendation: yes, on by default with the switch, and the toast says "סווג ואושר" so it is never hidden.

### Q-UX-03 The ma'aser flag when classifying by hand
The flag changes the charity base, and it is deliberately different from rule to rule. When classifying by hand, what should the flag start as?
- **Same as last time in that category**, always visible, one key to flip (fast).
- **Always off until chosen** (slower, safest for the charity numbers).
- **Force a choice on every row** (slowest).
Recommendation: "same as last time", clearly displayed. If mistakes show up in the charity figures, switch to forcing a choice.

### Q-UX-04 "Undo the last change" button
After changing one transaction (category, flag, note, date, approval) a small message could offer "ביטול פעולה" for 10 seconds. Everything is recorded anyway, so this is only a quicker way back. It needs a "restore previous value" action in the build.
- **Yes, include in V1.**
- **Later; for now use the History tab to restore manually.**
Recommendation: yes. It removes most of the fear of touching approved data.

### Q-UX-05 (closed 2026-12-16, resolved by D-045)
Was: a sub-category left under two parents after re-parenting. The owner decided (D-045) that re-parenting always applies to all transactions, approved ones included, so there are no split parents and the question disappears. The UX keeps an impact preview for re-parenting (how many transactions and which totals move) but no "include approved" prompt.

### Q-UX-06 Which way do charts run in Hebrew?
- **Right to left**: January at the right, like the table next to it and like reading Hebrew.
- **Left to right** like most charts you may have seen.
Recommendation: right to left, mirrored automatically if English is added.

### Q-UX-07 Where does a new rule go in the list?
Order matters (first match wins).
- **Top of its list**: a new, specific rule wins (but may override older general rules).
- **Bottom of its list**: safe, but the new rule may never fire.
- **Ask every time with a preview** ("it would change 14 transactions").
Recommendation: ask, with the preview, defaulting to the top. A new rule usually exists because the existing ones were not specific enough.

### Q-UX-08 Names for the two users
Changes are recorded with who made them. The two people need display names inside the app (docs and tests will only say owner and spouse). Options: first name, a nickname, or initials. Recommendation: whatever each person types in their own profile, shown with a small colored initial circle plus the text.

### Q-UX-09 One month selected: what does the monthly chart show?
"Income vs expenses per month" with a single month would be just two bars.
- **Show that month and the 5 before it** (labelled "6 חודשים אחרונים") for context.
- **Show strictly the selected period** (one pair of bars).
Recommendation: the 6 months for context; the table below still follows the selected period only.

### Q-UX-10 Import several files at once?
Each month there are up to six files (two banks, four cards).
- **One file at a time in V1** (simple, the preview stays clear).
- **Drop all files together, then go through the previews one by one** (faster monthly routine).
Recommendation: one at a time in V1, a multi-file queue as the first improvement after V1. The summary on the Overview already shows which accounts are still missing.

### Q-UX-11 Migration: save in one step or per step?
- **One save at the end**, after previewing rules, categories and history together.
- **Save after each step** (rules first, then history).
Recommendation: one save at the end; easier to explain and re-run.

### Q-UX-12 Two rules with exactly the same keyword
Migration removes exact duplicates. Should the app also refuse to create new ones?
- **Refuse, and link to the existing rule.**
- **Allow but warn.**
Recommendation: refuse. The second one can never apply anyway.

### Q-UX-13 Can the permanent categories be renamed?
"לא מסווג", "העברה פנימית" and "צדקה" cannot be deleted. May they be renamed (for example "צדקה" to "תרומות")?
- **Allow rename, label stays tied to its function.**
- **No, fixed names.**
Recommendation: no in V1 (the product's texts refer to them by name); revisit with the English version.

### Q-UX-14 "Flags" in settings
Your brief lists "flags" in settings. The PRD has one flag (ma'aser). Is anything else planned (for example a "tax-relevant" or "review later" flag)?
- **Only ma'aser in V1**: the Settings section just explains it and links to the rules that use it (as designed).
- **A list of flags you can manage** (more design needed).
Recommendation: only ma'aser in V1; design the list when a second flag is needed.

### Q-UX-15 Dark mode
- **Light and dark, following the computer's setting, with a switch** (designed).
- **Light only in V1.**
Recommendation: include both; the design is done and it costs little if built with role-based colors from the start.

### Q-UX-16 How much "next step" guidance on the Overview?
The "month routine" strip (imported up to which date per account, how many to classify, how many to approve, charity left) is derived from existing data and adds no new concept.
- **Show it at the top (designed).**
- **Hide it, only the numbers and charts.**
Recommendation: show it. It is the answer to "what should I do now".

## Part B. PRD issues found

Each item: where, what, why it matters for the experience, proposed fix.

### P-01 Split parent after re-parenting (FR-APR-03, D-032)
**Status 2026-12-16: RESOLVED by D-045 (re-parent applies to all, no split parents).**

Approved transactions keep the old parent while unapproved ones follow the new one, so one sub-category can appear under two parents in totals. Technically consistent but confusing in the Overview and reports. Proposed fix: keep the rule; add to the requirement that the UI must flag a split sub-category and offer the preview-based "include approved" step at the moment of the move (see Q-UX-05). Add an AC: "a sub-category whose transactions sit under more than one parent is visibly marked in categories and in the Overview table".

### P-02 Delete a used category versus approved protection (FR-CAT-05 vs FR-APR-03)
**Status 2026-12-16: UNDER REDESIGN (D-046; FR-CAT-05 is a placeholder; Architect owns the design). The UX screens for delete, rename and merge are pending.**

FR-CAT-05 says a used category can be deleted after reassigning its usages; FR-APR-03 says removing a category must not change approved transactions. Both cannot hold unless reassigning approved transactions counts as the explicit "include approved" choice. Proposed fix: state in FR-CAT-05 that reassigning approved transactions happens only through the FR-APR-04 explicit option (preview, audit); the UX implements that (level 3 dialog).

### P-03 When is the override reason offered? (FR-RUL-11, D-039)
**Status 2026-12-16: FIXED editorially in the PRD (FR-RUL-11).**

The reason field is offered when overriding an "automatic" category, and not when the previous category is "unclassified". Unspecified: the previous category is manual (changing a manual category again) or migrated. Proposed fix: offer the optional reason whenever the previous category is a real category (manual, rule or migrated), never for "unclassified". The UX specs assume this.

### P-04 Accounts are missing from the PRD's UI scope (FR-IMP-02/03, FR-SET-06)
**Status 2026-12-16: OPEN in the PRD as Q-056 (proposed FR-MGT-07).**

Opening balances (FR-SET-06) and the Architect's import design (account chosen on upload, ADR 0017) assume the household's accounts and cards exist as named things, but no requirement says where they are created, renamed or deactivated, or that a nickname is shown instead of a number. Proposed fix: add a small requirement "FR-MGT-07 Accounts and cards: list, nickname, provider, active flag, opening balance", shown in Settings. The UX specs already place a nickname per account in the Import screen and an accounts table in Settings. Account and card numbers are never displayed, in full or in part.

### P-05 Date filters in tables that have no effective date (FR-XC-01, FR-DATE-04)
**Status 2026-12-16: FIXED editorially in the PRD (FR-XC-01).**

FR-XC-01 requires date filters "with the date basis" in every table, but import history, audit lists and the reconciliation have only one meaningful date. Proposed fix: say that the date-basis selector applies only to lists of transactions and aggregates of transactions; other lists filter by their own date.

### P-06 Sort and the meaning of order in ordered lists (FR-XC-01 vs FR-RUL-03)
**Status 2026-12-16: FIXED editorially in the PRD (FR-XC-01).**

The rules list is ordered by position, and order is meaning. FR-XC-01 requires sorting by every field. Sorting the rules by keyword must not change the real order. Proposed fix: add that in ordered lists sorting is a temporary view; reordering is disabled while a different sort or a filter is active (as designed in the Rules spec).

### P-07 The early "bit"/"paybox" rule: editable or not? (FR-RUL-04, FR-RUL-03)
**Status 2026-12-16: OPEN in the PRD as Q-051 (proposed: whole-word matching, system-rule label, confirmation to move or delete).**

The seeded rule is "ahead of all other rules", but every rule is editable and reorderable. Unspecified: may it be deleted or moved? Proposed fix: it is a normal rule with a "system rule" label; moving or deleting it needs a level 2 confirmation restating its purpose (as designed). If the owner wants it locked, say so in FR-RUL-04.

### P-08 Monthly charts for a one-month period (FR-DASH-09b)
**Status 2026-12-16: OPEN in the PRD as Q-043 (proposed: chart b may show 6 months of context; widget and chart c use the original date and are not narrowed by dashboard filters).**

"Income vs expenses per month in the selected period" is a single pair of bars for a month selection. Proposed fix: allow the chart to show the preceding months for context while totals and the table follow the selected period (Q-UX-09), and keep the AC "every chart value equals the corresponding table total" for the selected period only, or relax it explicitly for context months.

### P-09 Period approval and the date basis (FR-APR-02, FR-DATE-04)
**Status 2026-12-16: FIXED editorially in the PRD (FR-APR-02).**

"Approve a month, by original date" while the screen may display the effective basis. Proposed fix: none needed in the PRD beyond confirming that approval periods always use the original date (the dialog states it, as designed).

### P-10 Income versus refund when classifying a credit (FR-IMP-14)
**Status 2026-12-16: RESOLVED by D-043 (the kind of the category decides; an unmatched credit is unclassified; "זיכוי" is only a provisional hint).**

"A credit that no rule resolves ... follows the user's choice (income or refund)". In the UI the choice is made by the category (an income category makes income, an expense-side category makes a refund), not by a separate switch. Proposed fix: state this in FR-IMP-14 so no additional field is needed, and the UI shows the resulting type ("יירשם כהחזר") next to the picker.

### P-11 How does migration data reach the app? (FR-MIG-01..03)
**Status 2026-12-16: OPEN in the PRD as Q-058 (proposed: in-app upload).**

The wizard needs a defined input: files exported from the legacy sheets, or a prepared dataset. Unspecified in the PRD and a UX dependency (the first step of the wizard). Proposed fix: the Architect defines it; the UX wizard follows the same file-preview pattern as the import.

### P-12 Whole-product "undo" expectations (NFR-AUD-01)
**Status 2026-12-16: OPEN in the PRD as Q-048 (proposed: restore action in V1).**

The audit trail records previous values "to allow undoing mistakes", but no requirement defines a user-facing restore action. Proposed fix: add FR "Restore a previous value from the history" (single field), which also enables the undo toast of Q-UX-04.

### P-13 "Flags" wording (FR-MGT-04, owner brief)
**Status 2026-12-16: OPEN in the PRD as Q-063 (proposed: only the ma'aser flag in V1).**

"Settings, flags" appears in the brief while the PRD defines one flag. Proposed fix: clarify per Q-UX-14.

### P-14 Charity running balance sign and opening balance (FR-CHR-10, FR-SET-06)
**Status 2026-12-16: FIXED editorially in the PRD (FR-SET-06).**

The balance is "positive = still owed, negative = overpaid". The opening charity balance input needs an unambiguous way to enter it. Proposed fix: UI uses two words (חייבים / שולם ביתר) with a positive number, and stores the sign internally (as designed).

### P-15 Totals tiles versus drill-down for internal transfers (FR-CAT-04, FR-XC-02)
**Status 2026-12-16: FIXED editorially in the PRD (FR-XC-02).**

Internal transfers are excluded from totals but must stay visible and filterable. In lists "totals follow the filtered rows" (FR-XC-02), but a filter that shows transfers would then total them. Proposed fix: state that totals always exclude internal transfers, even when the list shows them, with the label "לא כולל העברות פנימיות" (as designed).

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049: Q-UX-05 closed, P-01 and P-10 resolved, P-02 under redesign, other P-items mapped to the PRD session's dispositions; all other Q-UX questions kept open.
