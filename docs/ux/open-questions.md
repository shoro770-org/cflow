# UX open questions

Status: draft
Date: 2026-12-16
Owner: UX designer

Waiting for owner: 13

**How to answer.** Write your answer in the `Answer` column of the row. Answer in free language: `OK` accepts the recommended default, or write your own words; any clear intent is an answer, and the owning session restates its interpretation in the decision record if the wording was not exact. Several rows may be answered in one pass, but there is no blanket default: unmarked rows are NOT approved; "all recommended defaults except ..." is also valid for rows that have a default. The owning session (this file's owner) then updates the affected docs, records the decision in [decisions/log.md](../decisions/log.md), and deletes the row. A row is deleted only after the docs are updated and the decision is logged. There is no Q&A archive. One question lives in exactly one file; other roles refer to it by ID.

| ID | Question | Recommended default | Blocks | Details | Answer |
|----|----------|---------------------|--------|---------|--------|
| Q-UX-01 | Which visual style: A Calm Paper, B Clear Ledger, C Friendly Pop or the new D Midnight Focus? | None in this round: the owner picks from the mockups (answer in [style-direction-review.md](style-direction-review.md)). | UX screen specs | [Q-UX-01](#q-ux-01) | |
| Q-UX-17 | Hebrew sample text in style mockups: English placeholders until a direction is chosen, then Hebrew for the chosen one only? | Yes; Hebrew only via an owner-approved exemption (D-087). | Hebrew mockups | [review §4](style-direction-review.md#4-questions-for-the-owner) | |
| Q-UX-18 | May the chosen direction borrow up to two traits from another? | Yes: one base plus at most two named traits. | Q-UX-01 | [review §4](style-direction-review.md#4-questions-for-the-owner) | |
| Q-UX-19 | Navigation shape: labeled side bar, top bar or icon rail? | Labeled side bar. | UX screen specs | [review §4](style-direction-review.md#4-questions-for-the-owner) | |
| Q-UX-20 | Default table density: comfortable or dense? | Comfortable with a dense option. | UX screen specs | [review §4](style-direction-review.md#4-questions-for-the-owner) | |
| Q-UX-21 | Fonts: self-hosted open-licensed family or system fonts only? | Self-host one open-licensed family (architecture confirms packaging). | UX tokens, build | [review §4](style-direction-review.md#4-questions-for-the-owner) | |
| Q-UX-22 | Is the first set of 8 components and screens right? | Yes. | Style mockups | [review §4](style-direction-review.md#4-questions-for-the-owner) | |
| Q-UX-02 | Approve automatically while classifying? | yes, on by default with the switch, and the toast says "סווג ואושר" so it is never hidden. | UX screen specs | [Q-UX-02](#q-ux-02) | |
| Q-UX-03 | The ma'aser flag when classifying by hand? | "same as last time", clearly displayed. If mistakes show up in the charity figures, switch to forcing a choice. | UX screen specs | [Q-UX-03](#q-ux-03) | |
| Q-UX-04 | "Undo the last change" button? | yes. It removes most of the fear of touching approved data. | -; depends on Q-048 (product/open-questions.md) | [Q-UX-04](#q-ux-04) | |
| Q-043 (incl. Q-UX-09) | Charity chart (c) and widget versus filters; chart (b) context months; custom range spanning several calendar years (QR-10, P-08, Q-UX-09). The widget on a custom range is decided (D-063) | Original date, not narrowed by filters; visible label; 6 context months for chart (b); a range spanning years shows the year of its end date, labelled | - | [Q-043](#q-043) | |
| Q-053 | Overlapping filters and mixed totals (QR-21) | Separate filters for category state and classification source; show income, net expenses and net separately | - | [Q-053](#q-053) | |
| Q-063 (incl. Q-UX-14) | "Flags" versus one ma'aser flag (P-13, Q-UX-14) | Only the ma'aser flag in V1 | Q-UX-14 | [Q-063](#q-063) | |

## Details

Context for the rows above. Answer in the table, not here.

### Q-UX-01
Four looks are compared, with mockups, in [style-direction-review.md](style-direction-review.md) (answer there; Q-UX-17..Q-UX-22 belong to the same round). The first three are described in [visual-direction.md](visual-direction.md) and the wireframes use the first; D Midnight Focus is new.
- **A. Calm Paper**: warm off-white, deep teal, calm and trustworthy.
- **B. Clear Ledger**: cool grays and blue, dense, like a banking tool.
- **C. Friendly Pop**: colorful and rounded, playful.
- **D. Midnight Focus**: dark-first graphite with a lime accent, icon rail, large numerals.
No recommendation in this round; the owner picks (the earlier draft leaned to A).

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
- 2026-12-17: Visual-direction round: Q-UX-01 reshaped to four directions (new D, no recommendation), Q-UX-17..Q-UX-22 added, answered in style-direction-review.md (style-directions/ mockups).
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049. Reshaped to the per-role format: one table, Q-UX-05 removed (D-045), resolved or editorially fixed P-items removed (outcomes are in the PRD and decisions/log.md), open P-items folded into the PRD questions they map to (Q-048, Q-051, Q-056, Q-058; P-08 and Q-UX-09 into Q-043; P-13 and Q-UX-14 into Q-063).
- 2026-12-16: Q-039 answered (D-053) and removed; free-language answers allowed.
- 2026-12-16: Consistency pass against D-050..D-064 and ADR 0018/0019. UX-internal questions decided by the UX designer within role and recorded as UXD-11..UXD-19 in ux-overview.md (charts right to left, new-rule position, names from Google account, one file per import, single migration save, refuse duplicate keywords, reserved categories rename in label only per D-056, dark mode, month strip). Still open: Q-UX-01 (visual template, with the owner), Q-UX-02, Q-UX-03, Q-UX-04 (needs Q-048), and the shared rows Q-043, Q-053, Q-063.
