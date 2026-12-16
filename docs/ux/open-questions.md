# UX open questions

Status: draft
Date: 2026-12-16
Owner: UX designer

Waiting for owner: 16

**How to answer.** Write your answer in the `Answer` column of the row. Answer in free language: `OK` accepts the recommended default, or write your own words; any clear intent is an answer, and the owning session restates its interpretation in the decision record if the wording was not exact. Several rows may be answered in one pass, but there is no blanket default: unmarked rows are NOT approved; "all recommended defaults except ..." is also valid for rows that have a default. The owning session (this file's owner) then updates the affected docs, records the decision in [decisions/log.md](../decisions/log.md), and deletes the row. A row is deleted only after the docs are updated and the decision is logged. There is no Q&A archive. One question lives in exactly one file; other roles refer to it by ID.

| ID | Question | Recommended default | Blocks | Details | Answer |
|----|----------|---------------------|--------|---------|--------|
| Q-UX-01 | Which visual style? | **A**. It feels like a well-kept household ledger, stays professional, and leaves room for the future funny character. | UX screen specs | [Q-UX-01](#q-ux-01) | |
| Q-UX-02 | Approve automatically while classifying? | yes, on by default with the switch, and the toast says "סווג ואושר" so it is never hidden. | UX screen specs | [Q-UX-02](#q-ux-02) | |
| Q-UX-03 | The ma'aser flag when classifying by hand? | "same as last time", clearly displayed. If mistakes show up in the charity figures, switch to forcing a choice. | UX screen specs | [Q-UX-03](#q-ux-03) | |
| Q-UX-04 | "Undo the last change" button? | yes. It removes most of the fear of touching approved data. | -; depends on Q-048 (product/open-questions.md) | [Q-UX-04](#q-ux-04) | |
| Q-UX-06 | Which way do charts run in Hebrew? | right to left, mirrored automatically if English is added. | UX screen specs | [Q-UX-06](#q-ux-06) | |
| Q-UX-07 | Where does a new rule go in the list? | ask, with the preview, defaulting to the top. A new rule usually exists because the existing ones were not specific enough. | UX screen specs | [Q-UX-07](#q-ux-07) | |
| Q-UX-08 | Names for the two users? | whatever each person types in their own profile, shown with a small colored initial circle plus the text. | UX screen specs | [Q-UX-08](#q-ux-08) | |
| Q-UX-10 | Import several files at once? | one at a time in V1, a multi-file queue as the first improvement after V1. The summary on the Overview already shows which accounts are still missing. | UX screen specs | [Q-UX-10](#q-ux-10) | |
| Q-UX-11 | Migration: save in one step or per step? | one save at the end; easier to explain and re-run. | UX screen specs | [Q-UX-11](#q-ux-11) | |
| Q-UX-12 | Two rules with exactly the same keyword? | refuse. The second one can never apply anyway. | UX screen specs | [Q-UX-12](#q-ux-12) | |
| Q-UX-13 | Can the permanent categories be renamed? | no in V1 (the product's texts refer to them by name); revisit with the English version. | UX screen specs | [Q-UX-13](#q-ux-13) | |
| Q-UX-15 | Dark mode? | include both; the design is done and it costs little if built with role-based colors from the start. | UX screen specs | [Q-UX-15](#q-ux-15) | |
| Q-UX-16 | How much "next step" guidance on the Overview? | show it. It is the answer to "what should I do now". | UX screen specs | [Q-UX-16](#q-ux-16) | |
| Q-043 (incl. Q-UX-09) | Charity chart (c) and widget versus filters; chart (b) context months; custom range spanning several calendar years (QR-10, P-08, Q-UX-09). The widget on a custom range is decided (D-063) | Original date, not narrowed by filters; visible label; 6 context months for chart (b); a range spanning years shows the year of its end date, labelled | - | [Q-043](#q-043) | |
| Q-053 | Overlapping filters and mixed totals (QR-21) | Separate filters for category state and classification source; show income, net expenses and net separately | - | [Q-053](#q-053) | |
| Q-063 (incl. Q-UX-14) | "Flags" versus one ma'aser flag (P-13, Q-UX-14) | Only the ma'aser flag in V1 | Q-UX-14 | [Q-063](#q-063) | |

## Details

Context for the rows above. Answer in the table, not here.

### Q-UX-01
Three looks are described in [visual-direction.md](visual-direction.md) and the wireframes use the first.
- **A. Calm Paper**: warm off-white, deep teal, calm and trustworthy.
- **B. Clear Ledger**: cool grays and blue, dense, like a banking tool.
- **C. Friendly Pop**: colorful and rounded, playful.
Recommendation: **A**. It feels like a well-kept household ledger, stays professional, and leaves room for the future funny character.

### Q-UX-02
In "To classify", when you give a transaction a category you have just looked at it. Should that also mark it as approved?
- **Yes, on by default, with a switch to turn it off** (fewer clicks; approval is still recorded separately).
- **No, always two steps** (classify now, approve later in bulk).
- **Ask once and remember.**
Recommendation: yes, on by default with the switch, and the toast says "סווג ואושר" so it is never hidden.

### Q-UX-03
The flag changes the charity base, and it is deliberately different from rule to rule. When classifying by hand, what should the flag start as?
- **Same as last time in that category**, always visible, one key to flip (fast).
- **Always off until chosen** (slower, safest for the charity numbers).
- **Force a choice on every row** (slowest).
Recommendation: "same as last time", clearly displayed. If mistakes show up in the charity figures, switch to forcing a choice.

### Q-UX-04
After changing one transaction (category, flag, note, date, approval) a small message could offer "ביטול פעולה" for 10 seconds. Everything is recorded anyway, so this is only a quicker way back. It needs a "restore previous value" action in the build.
- **Yes, include in V1.**
- **Later; for now use the History tab to restore manually.**
Recommendation: yes. It removes most of the fear of touching approved data.

### Q-UX-06
- **Right to left**: January at the right, like the table next to it and like reading Hebrew.
- **Left to right** like most charts you may have seen.
Recommendation: right to left, mirrored automatically if English is added.

### Q-UX-07
Order matters (first match wins).
- **Top of its list**: a new, specific rule wins (but may override older general rules).
- **Bottom of its list**: safe, but the new rule may never fire.
- **Ask every time with a preview** ("it would change 14 transactions").
Recommendation: ask, with the preview, defaulting to the top. A new rule usually exists because the existing ones were not specific enough.

### Q-UX-08
Changes are recorded with who made them. The two people need display names inside the app (docs and tests will only say owner and spouse). Options: first name, a nickname, or initials. Recommendation: whatever each person types in their own profile, shown with a small colored initial circle plus the text.

### Q-UX-10
Each month there are up to six files (two banks, four cards).
- **One file at a time in V1** (simple, the preview stays clear).
- **Drop all files together, then go through the previews one by one** (faster monthly routine).
Recommendation: one at a time in V1, a multi-file queue as the first improvement after V1. The summary on the Overview already shows which accounts are still missing.

### Q-UX-11
- **One save at the end**, after previewing rules, categories and history together.
- **Save after each step** (rules first, then history).
Recommendation: one save at the end; easier to explain and re-run.

### Q-UX-12
Migration removes exact duplicates. Should the app also refuse to create new ones?
- **Refuse, and link to the existing rule.**
- **Allow but warn.**
Recommendation: refuse. The second one can never apply anyway.

### Q-UX-13
"לא מסווג", "העברה פנימית" and "צדקה" cannot be deleted. May they be renamed (for example "צדקה" to "תרומות")?
- **Allow rename, label stays tied to its function.**
- **No, fixed names.**
Recommendation: no in V1 (the product's texts refer to them by name); revisit with the English version.

### Q-UX-15
- **Light and dark, following the computer's setting, with a switch** (designed).
- **Light only in V1.**
Recommendation: include both; the design is done and it costs little if built with role-based colors from the start.

### Q-UX-16
The "month routine" strip (imported up to which date per account, how many to classify, how many to approve, charity left) is derived from existing data and adds no new concept.
- **Show it at the top (designed).**
- **Hide it, only the numbers and charts.**
Recommendation: show it. It is the answer to "what should I do now".

### Q-043
PARTLY RESOLVED 2026-12-16: the widget is shown on a custom date range with the containing month or year and a label (D-063); what remains is below.

(QR-10, P-08, Q-UX-09, OQ-8): The charity widget and chart (c) versus dashboard filters, custom range and chart (b) context months. PROPOSED DEFAULT: the widget and chart (c) always use the original date, are not narrowed by the dashboard filters, and show the month or year containing the selected period with a visible label; chart (b) may show 6 months of context while the table follows the selected period.

QA finding QR-10 (S2) Charity widget and chart (c) versus filters, custom range and date basis

- **Where:** FR-DASH-07, FR-DASH-09 AC#1/#2 ("every chart value equals the corresponding table total for the same filters and date basis"; "charts respond to the dashboard filters and the date basis"), FR-CHR-08 (period = month or calendar year), FR-DATE-06 (charity uses original date).
- **Problems:** chart (c) must use the original date and must not be filtered by category/provider (or the required amount becomes meaningless) - this contradicts the literal AC. The dashboard period may be a custom range but the charity period is a month or a year.
- **Fix:** amend FR-DASH-09 ACs: "chart (c) and the charity widget always use the original date and are not narrowed by the dashboard filters; they show the month or year containing the selected period, and say so". Also state what the widget shows for a custom range. UX Q-UX-09 (6-month context in chart b) also needs a decision against "equals the table". Tests TC-DASH-026, TC-CHR-035/036.

UX finding P-08 Monthly charts for a one-month period (FR-DASH-09b)

"Income vs expenses per month in the selected period" is a single pair of bars for a month selection. Proposed fix: allow the chart to show the preceding months for context while totals and the table follow the selected period (Q-UX-09), and keep the AC "every chart value equals the corresponding table total" for the selected period only, or relax it explicitly for context months.

Smaller QA note (QA PRD review, section 4): FR-DASH-09 (b) with a one-month period: decide whether the chart shows context months; if yes the AC "equals the table" needs an exception. UX question Q-UX-09 (one month selected: what does the monthly chart show?) is the same question and is folded into this row; UX options: show that month and the 5 before it (labelled "6 חודשים אחרונים"), or strictly the selected period (one pair of bars). UX recommendation: the 6 months for context; the table below still follows the selected period only. QA OQ-8: charity widget on a custom dashboard range: show the whole month/year containing it, labelled? Recommendation: yes.

### Q-053
QA finding QR-21 (S3) Filter values, totals of mixed sets, indicator scope

- **Where:** FR-DASH-03 ("classified/unclassified/manual"), FR-DASH-04 AC, FR-DASH-06, FR-RUL-06.
- **Problems:** "manual" overlaps "classified"; classification source (rule, default, manual, migrated) is a separate dimension; a "total" of a filtered set that mixes income and expenses is undefined (sum? net? two totals?); the text filter semantics; the queue is not period-bound while the indicator is, so "queue count matches FR-DASH-06" holds only for periods covering all unclassified rows; the date basis for the indicator.
- **Fix:** two filters (category state: classified/unclassified; source: rule/default/manual/migrated); define displayed totals as income, expenses (net) and net separately; reword the queue AC. Tests TC-DASH-011/012/015.

### Q-063
UX finding P-13 "Flags" wording (FR-MGT-04, owner brief)

"Settings, flags" appears in the brief while the PRD defines one flag. Proposed fix: clarify per Q-UX-14.

UX question Q-UX-14 is the same question and is folded into this row. Brief lists "flags" in settings; the PRD has one flag (ma'aser). Options: only ma'aser in V1 (the Settings section explains it and links to the rules that use it, as designed), or a list of flags you can manage (more design needed). UX recommendation: only ma'aser in V1; design the list when a second flag is needed.

## Changelog
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049. Reshaped to the per-role format: one table, Q-UX-05 removed (D-045), resolved or editorially fixed P-items removed (outcomes are in the PRD and decisions/log.md), open P-items folded into the PRD questions they map to (Q-048, Q-051, Q-056, Q-058; P-08 and Q-UX-09 into Q-043; P-13 and Q-UX-14 into Q-063).
- 2026-12-16: Q-039 answered (D-053) and removed; free-language answers allowed.
