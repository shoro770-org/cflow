# Shared rules for every sub-session role
Status: draft
Date: 2026-12-16
Owner: coordinator

Rules that apply to every role (architect, QA, UX, planner, builder). Role guides ([architect.md](architect.md), [qa.md](qa.md), [ux.md](ux.md)) add only what is specific to the role. The coordinator copies the relevant lines into each sub-session prompt (see the template in [coordinator.md](coordinator.md) section 6).

## 1. Before you start

- Read `CLAUDE.md`, [../CONVENTIONS.md](../CONVENTIONS.md), your role guide, and only the accepted documents your task names.
- **Check [../decisions/log.md](../decisions/log.md) and [../risks-and-questions.md](../risks-and-questions.md) before asking anything.** Do not ask a question that already has a decision (`D-NNN`), and do not re-open one. If you disagree with a decision, say so once, as a proposal to supersede it, with the reason.
- Several sessions may work on the same topic in parallel (for example three UX templates). Questions about shared product rules are **not** repeated per variant: the variants share one question list (see section 3).

## 2. Ask the owner as little as possible

The owner's attention is the scarcest resource in the project.

- **Decide it yourself** if it is inside your role and cheap to reverse; record it as a proposed `D-NNN` or ADR with the reason.
- **Ask only** when it changes a business rule, cost, privacy, or what the owner sees and does every day.
- **Question budget:** at most **5 open questions per deliverable** unless the prompt sets another number. If you have more, rank them; keep the 5 that block the most work and decide the rest with a stated default.
- **Every question carries:** a stable ID, the question in plain language (no jargon), the options (at most 3), a **recommended default**, what it blocks, and an empty `Answer` field.
- **Open-ended freedom is not a license to return open decisions.** When the prompt says "define it yourself", return a decision, not a menu.

## 3. One place for questions, one table for comparisons

- Questions and risks live in `docs/tracker/questions.yaml` and `risks.yaml` (schema: [../tracker/SCHEMA.md](../tracker/SCHEMA.md)); [../risks-and-questions.md](../risks-and-questions.md) and `.html` are generated views. The owner answers on the HTML page; resolved questions are in `risks-and-questions-archive.md`. Role-specific input files (`ux/open-questions.md`, `qa/prd-review.md`) are inputs that the coordinator merges; do not create another list.
- When a task produces several variants, return **one comparison table** (variants as columns, criteria as rows) and **one consolidated, deduplicated question list**. Do not return one list per variant.
- The owner's answers are applied to the YAML by the coordinator; sessions read the answer from there, not from chat.
- **To raise a question or risk:** append one record to the YAML with every required field (see SCHEMA.md; pick the `group`, set `bulk_ok` only per its rules), get the ID from `python3 scripts/rq.py next-id`, then run `python3 scripts/rq.py check` and `python3 scripts/rq.py build`. Never hand-edit the generated `.md` / `.html`. Respect the question budget (section 2), use no personal names (roles only) and no real data.

## 4. Reporting

- Report only when the deliverable is done. No progress messages.
- **Report in 5 lines maximum, plus a file path.** Lines: what was done, what is open or blocking, link to the file on the branch.
- Details, warnings, notes and question text go in the file, not in the report. Never paste the file into the report.
- If you produced visual work (mockups, artifacts), report the links, not the content.

## 5. Do not sit waiting

- If you need an approval (a tool, an environment change, a decision), ask for **all of them in one batch, at the start**, then continue with every part of the work that does not depend on them.
- If you are blocked at the end, say exactly what you wait for and who must act, in one line. The coordinator lists it in its "waiting for you" line.
- A session blocked for a long time keeps its whole context alive and costs money: if the owner cannot answer soon, finish what you can, write the blocked part down in the file, and end the turn.

## 6. Quality bar for any document

- Header block, changelog for living docs, English only, sensitive-data rule, `scripts/check-docs-sensitive.sh` prints `ok` (all from CONVENTIONS).
- Stable IDs; link to requirements (`FR-...`) and decisions (`D-NNN`) instead of copying their text.
- Say what is unknown. Do not fill a gap with an invented business rule: file it as a question with a proposed default.
- Use only invented, obviously fake data.

## Changelog
- 2026-12-16: First version (shared rules extracted from the coordinator guide and the owner-communication review).
- 2026-12-16: Section 3: answer-sheet columns include `details below`; archive pointer (questions file tidy-up).
- 2026-12-16: Section 3: questions and risks are raised by appending to the tracker YAML; generated views are never hand-edited (owner-approved tracker design).
