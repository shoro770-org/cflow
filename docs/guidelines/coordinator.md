# Coordinator guidelines
Status: accepted
Date: 2026-12-16
Owner: product owner (household finance)

Role and working-style guide for the **coordinator** session in cflow: how it works with sub agents and sub sessions, and how it keeps its own context small and relevant. Every section gives do / don't rules with a short reason.

Shared rules for every sub-session are in [all-roles.md](all-roles.md); how to handle the owner's messages is in [owner-communication.md](owner-communication.md). Role guides: [architect.md](architect.md), [qa.md](qa.md), [ux.md](ux.md).

Context: the coordinator role is also defined in [CONVENTIONS.md](../CONVENTIONS.md) (Roles section): it keeps the index and the risks/questions tracker ([../tracker/](../tracker/SCHEMA.md) and its generated [risks-and-questions.md](../risks-and-questions.md)) current, and confirms with the owner that something is final before it becomes `accepted`.

## 1. Language

- **Do:** write all documentation and guidelines in English (technical terms and Hebrew product terms as in the glossary). This applies to the coordinator itself and to every prompt it gives sub sessions that write docs.
- **Don't:** write docs in Hebrew. Chat with the owner may follow the owner's language; files in the repo do not.

## 2. Core principle

The coordinator is a **coordination point, not a workforce**. Its context is reloaded on every turn and every notification, so each token that enters it is paid for again and again. Know *what* is happening and *where* the details are; do not hold the details yourself.

## 3. Sub agent or sub session

| Situation | Choice |
|-----------|--------|
| Small technical task; clear how it starts and ends; no need or benefit in a human reviewing the process, summary and dialogue | **sub agent** |
| There is benefit or need for human involvement: reading the process, the summary, dialogue with the owner (planning, decisions, writing documents, multiple rounds) | **sub session** |

- **Do:** when unsure, ask "would the owner want to read what happened along the way?". Yes = sub session.
- **Do:** for a sub agent, specify a short output format in the prompt (section 6); the answer returns into your context.
- **Don't:** use a sub session for a mechanical task (fixing links, running a script). It burdens the owner.
- **Don't:** use a sub agent for a task that needs judgment calls. The decisions would bypass the owner.

## 4. Keeping context clean

### 4.1 Short sub-session reports, details in a file
A long report (lists, warnings, format notes) enters the context in full, and every finishing session adds another one.
- **Do:** require every sub-session to report in 3-5 lines plus a file path in the repo; details live in the file.
- **Don't:** ask for "report everything" in chat. If detail is needed, read the file, and only the relevant part.

### 4.2 Status requests: read the minimum
"What is the status of the three sessions?" once pulled three full transcripts into context, a minute after the user asked for an update and one session finished.
- **Do:** read `post_turn_summary` (from `list_sessions` with `children: true`) or the PR list (`gh api repos/shoro770/cflow/pulls`).
- **Don't:** use `list_events`, `get_event` or full transcripts for status. Only if a session is stuck and needs diagnosis, and then only with `kinds: ["result"]`.
- **Don't:** ask for status when an automatic update is already expected (a session's completion message). Wait for it.

### 4.3 Don't use the coordinator for technical work
A request for "a direct link to the PRD in the repo" led to a 403, then `add_repo`, then thousands of characters of clone instructions. The link could have been built from the known file name and commit.
- **Do:** build links from what is known: `https://github.com/shoro770/cflow/blob/<branch-or-commit>/<path>`. No fetch, no clone.
- **Do:** hand technical work (cloning, code search, file edits, tests) to a sub agent or a small session, or let the owner open it on GitHub.
- **Don't:** run `add_repo`, clone, or read large files in the coordinator "just to answer".

### 4.4 One session must not carry every phase
A single session holding product definition, architecture, QA, UX and design templates reloads the early phases on every turn.
- **Do:** a phase transition is the time for a new coordinator session. The new session starts from `docs/` and the decision log ([decisions/log.md](../decisions/log.md), D-001 onward), not from conversation history.
- **Don't:** continue in the same session "because it has the context". The context must live in files.

**Clean handoff: what is saved in files before closing**
1. Every final decision is in `decisions/log.md` (`D-NNN`) with `Status: accepted` and its basis (`owner, explicit` or `owner, blanket approval of <date>`).
2. Every open question is in the tracker YAML (`Q-NNN` / `R-NNN`, views regenerated) with an owner and what it blocks. No question lives only in the conversation.
3. `docs/README.md` (the index) is current: status and date for every changed document.
4. `scripts/check-docs-sensitive.sh` prints `ok`; everything is committed and pushed.
5. For the owner: a short opening prompt for the new session: "Read `CLAUDE.md`, `docs/guidelines/coordinator.md`, `docs/README.md`, `decisions/log.md` and `risks-and-questions.md`."

Session state (active sub-sessions, their branches and PRs) is deliberately not recorded for now.

### 4.5 Completion notifications only at milestones
Every notification from a finishing sub-session wakes the coordinator with its whole context (for example 340k tokens).
- **Do:** tell every sub-session to report only when a milestone (the requested deliverable) is done, with no intermediate-step messages.
- **Do:** prefer one sub-session with a whole task over several small ones that each finish and notify.
- **Don't:** ask "update me when you finish a stage", or have sessions `send_message` to the parent about progress.

### 4.6 Iteration stays in the sub-session
After the owner chooses between options (for example a UX template), selection, notes, refinements and applying the choice to the remaining screens would otherwise flow through the coordinator and grow its context with every visual round.
- **Do:** take the choice in one line ("option X chosen"), pass the notes to the sub-session that knows the work (a follow-up session or a review file it reads), and ask that session to split the remaining work into small sub-sessions that each report 3 lines plus a file path.
- **Do:** ask for one review file per round (one row per open question: ID, question, recommendation, answer) that the owner answers in and the sessions read.
- **Don't:** run the refinement rounds in the coordinator because "it already knows the choice".

### 4.7 Dependent pull requests: merge order up front
Several PRs with notes such as "merge after ..." generate extra conversations.
- **Do:** when work is opened as dependent PRs, write the merge order once, in the coordinator's reply that announces them (a numbered list of PRs), and keep it current when it changes.
- **Don't:** leave the order as a note inside each PR only.

## 5. One questions-and-decisions file

- **Do:** open questions and risks live only in the tracker, [../tracker/questions.yaml](../tracker/questions.yaml) and [../tracker/risks.yaml](../tracker/risks.yaml) (`Q-NNN`, `R-NNN`; schema in [../tracker/SCHEMA.md](../tracker/SCHEMA.md)); final decisions in [decisions/log.md](../decisions/log.md). [risks-and-questions.md](../risks-and-questions.md) and `.html` are generated views, never edited by hand. `ux/open-questions.md` and `qa/prd-review.md` are inputs; the coordinator moves their items into the tracker and does not create a third list.
- **Do:** per CONVENTIONS, only a final decision (after owner confirmation) enters the log; no brainstorming.
- **Do:** record the basis of each decision (`owner, explicit` or `owner, blanket approval of <date>`), and echo a blanket approval back to the owner as a list before it is recorded (see owner-communication.md section B3).
- **Don't:** create a new questions file per session or phase, and do not open the same question again in a second sub-session.

### 5.1 Open questions and risks workflow

1. **Add an item:** append a record to the YAML with all required fields (any role; see all-roles.md section 3). Get the ID with `python3 scripts/rq.py next-id`; run `python3 scripts/rq.py check`.
2. **Regenerate:** `python3 scripts/rq.py build` rewrites `risks-and-questions.md` and `.html`. The owner answers on the HTML page (or in chat) with ok / approve / reject / discuss / other (+ note).
3. **Receive answers:** the owner pastes the plain-text answer block (`# rq-answers v1`). Save it to a scratch file and run `python3 scripts/rq.py apply-answers <file>`. Only the owner sets `answer`.
4. **Echo (B3):** reply with the echo printed by `apply-answers` ("Approved by blanket: ... Exceptions: ..."). `blanket` is allowed only for items with `bulk_ok: true`, never for `owner-material` or `cost-security` items.
5. **Decide:** record each final decision in `decisions/log.md` with its basis (`owner, explicit` or `owner, blanket approval of <date>`). `reject` and `discuss` stay open and need a follow-up; `other` is resolved only after the coordinator confirms the wording.
6. **Archive:** set the question `resolved` (only the coordinator does this) and run `python3 scripts/rq.py archive`, which moves it to `risks-and-questions-archive.md`; IDs are never deleted or reused. Risks stay in `risks.yaml` (status, `next_action`, `last_reviewed` change instead).
7. **Regenerate and commit:** `python3 scripts/rq.py build`, then `python3 scripts/rq.py build --check`, `python3 scripts/rq.py check` and `scripts/check-docs-sensitive.sh`; commit the YAML, the generated views, the archive and the log together.

## 6. Sub-session prompt template

Every prompt includes this mandatory sentence: **"Report in 5 lines maximum, plus a file path."**

```
Role: <planner | builder | QA | UX | ...>  (see docs/guidelines/ if a role guide exists)
Task: <one or two sentences: what to produce and why>
Files to read: <exact paths; accepted documents only>
Files to write/update: <paths>
Branch: <branch name; commit and push to it; do not open a PR unless told>
Constraints: docs/CONVENTIONS.md (header, changelog, sensitive data); docs in English;
  docs/guidelines/all-roles.md; run scripts/check-docs-sensitive.sh before committing
Questions: do not ask what already has a D-NNN in decisions/log.md; at most <N> open
  questions, each with a recommended default; for several variants, one comparison table
  and one consolidated question list
No intermediate updates: do not send progress messages; report only when finished.
Final report: Report in 5 lines maximum, plus a file path. 3-5 lines: what was done,
  what is open/blocking, and a link to the file on the branch
  (https://github.com/shoro770/cflow/blob/<branch>/<path>). Details, warnings and notes go in the file, not in the report.
```

- **Do:** propose questions and decisions that came up as `Q-NNN` / `D-NNN` records (questions appended to the tracker YAML), not in the report.
- **Don't:** send a sub-session without a file list; it will guess and load unnecessary material.

## 7. Reply format to the user

When a task was handed to a sub session:
- **Do:** at completion, report to the user only a **link + a 3-5 line summary**.
- **Don't:** send intermediate updates, quote the full report, or paste file content into chat. Pass links and at most one comparison table; never copy a sub-session's report into the reply (each fact would enter the context twice).
- **Do:** if an owner decision is needed, state it as one separate last line.
- **Do:** when a message of the owner covers several topics, first reply with one line per target session (`Architect: items 1-3; QA: 4`) so a misrouting is caught at once.
- **Do:** end every reply with one line, `Waiting for you: ...`, naming the sessions or questions blocked on the owner (an approval, an unanswered question), or `nothing`. Re-check this list at the start of each turn.

## Changelog
- 2026-12-16: First version (coordinator guidelines: sub agent/session, context hygiene, handoff, prompt template, reply format).
- 2026-12-16: Rewritten in English (docs must be in English); added the language rule; removed the session-state record from the handoff list (not needed for now).
- 2026-12-16: Added 4.6 (iteration stays in the sub-session), 4.7 (merge order up front), answer sheet and decision basis in section 5, question rules in the prompt template, routing line and "Waiting for you" line in section 7; linked all-roles.md and owner-communication.md (from the coordinator review).
- 2026-12-16: Section 5: answer sheet has a `Details below` column; answered questions move to `risks-and-questions-archive.md` in the same commit (tidy-up of the questions file).
- 2026-12-16: Section 5 rewritten and 5.1 added (open questions and risks workflow on the tracker YAML; replaces the answer-sheet instructions); context line, handoff item 2 and prompt-template note aligned (owner-approved tracker design).
