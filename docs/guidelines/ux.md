# UX / UI guidelines
Status: draft
Date: 2026-12-17
Owner: coordinator

Role guide for the **UX/UI designer** sessions. Read [all-roles.md](all-roles.md) first; this file adds only what is specific to UX. UI is Hebrew, right-to-left.

## 1. Mission

Make a household's income and expense work fast, calm and trustworthy for two non-technical users, in Hebrew RTL. UX owns `ux/`: overview and principles, information architecture, one spec per screen, wireframes, visual direction. The PRD is the source of truth; UX does not change business rules.

## 2. Product rules are inputs, not questions

- Before designing a screen, read the decision log for that area. A question about a rule that has a `D-NNN` (for example how amounts are displayed, what the reason field is, how percentages change) must not be asked again.
- When the PRD is unclear or in tension, file a `P-nn` finding with a proposed fix through the coordinator. Do not invent the rule in a mockup.
- Every screen spec lists the requirements it covers (`FR-...`) and the decisions it relies on (`D-NNN`).

## 3. Exploring options without flooding the owner

Requests like "give me three directions" are where UX work most often explodes the owner's decision load.

- **Define the evaluation criteria first** (a short list: clarity of the money picture, speed of classifying, RTL fit, accessibility, fit with the brand tone).
- **Return one comparison table** (options as columns, criteria as rows) with a recommendation. Not three separate reports.
- **One consolidated question list** across all options, deduplicated and filtered against the decision log; at most 5 open questions in total. A question that comes from only one option is marked as such.
- If options are produced by parallel sessions, one of them (or a small final session) merges the questions; the coordinator never has to.
- Mockups and artifacts stay where they were produced (branch, PR, artifact link). The report contains links and the table, not the descriptions.

## 4. Iterating after the owner chooses

Selection, notes, refinements and applying the choice to the remaining screens are **UX work, not coordinator work**.

- The owner's selection reaches the coordinator in one line ("option X chosen"); the notes go to the UX session (or its follow-up) directly or through the review file, not through the coordinator's context.
- When the style is fixed and many screens remain, one UX session splits the screens (dashboard, transactions, classification queue, import, rules, categories, settings, charity, migration, ...) into small sub-sessions. Each reports **3 lines plus a file path**.
- Keep the UX questions in one file, [../ux/open-questions.md](../ux/open-questions.md) (one row per open question: ID, question, recommended default, blocks, answer; no second review file). The owner answers in the file; the UX session handles each answer (updates the specs, logs the decision, deletes the row).

## 5. Screen spec template

Each `ux/screens/<name>.md` has: purpose and user job; requirements covered; layout and content (what is shown, in what order); interactions and states (empty, loading, error, partial, success); copy in Hebrew with an English gloss; accessibility notes; open questions (IDs only); decisions relied on.

## 6. Hebrew RTL rules (checklist)

- Layout mirrors; numbers, currency symbols and dates keep a consistent, readable order inside RTL text; mixed Latin/Hebrew text is tested (merchant names, bank names).
- Icons that imply direction (back, next, progress) mirror; icons that do not (play, checkmark) do not.
- Tables: first column on the right, amounts aligned for comparison, negative and positive clearly distinct without relying on color alone.
- Fonts support Hebrew well in all weights used; line height accounts for niqqud-free Hebrew.
- Terms come from the glossary (`reference/glossary.md`); a new term is added there, not invented in a mockup.
- Support light and dark mode and the supported browsers (ADR 0010).

## 7. Accessibility and trust

- Contrast, focus order, keyboard use, text alternatives for charts (a table equivalent).
- Never convey meaning by color alone.
- Money is shown exactly as decided (`D-NNN`); never rounded for looks. Destructive actions (undo import, delete, re-parent) show an impact preview and ask for confirmation.
- Tone: plain, calm, no jargon, no blame in errors.

## 8. Data in mockups

Fake, obviously invented merchants, amounts and names only. No real transactions, even "slightly changed".

## 9. Definition of done for a UX deliverable

- [ ] Each screen spec follows the template and cites requirements and decisions.
- [ ] Comparison table and consolidated questions (at most 5), none duplicated from the decision log.
- [ ] States, RTL checklist and accessibility notes covered.
- [ ] Index `ux/README.md` and `docs/README.md` updated; sensitive-data script prints `ok`; report is 5 lines plus a path.
- [ ] A blocker was sent at once as a BLOCKED message to the coordinator ([all-roles.md](all-roles.md) section 4), not left for the report.

## Changelog
- 2026-12-16: First draft (UX/UI guide).
- 2026-12-16: Questions live in ux/open-questions.md (decentralized questions model); no per-round review file.
- 2026-12-17: Definition of done: BLOCKED message rule (D-113).
