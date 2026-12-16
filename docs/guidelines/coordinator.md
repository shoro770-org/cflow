# Coordinator guidelines
Status: accepted
Date: 2026-12-16
Owner: product owner (household finance)

Role and working-style guide for the **coordinator** session in cflow: how it works with sub agents and sub sessions, and how it keeps its own context small and relevant. Every section gives do / don't rules with a short reason.

Context: the coordinator role is also defined in [CONVENTIONS.md](../CONVENTIONS.md) (Roles section): it keeps the index and [risks-and-questions.md](../risks-and-questions.md) current, and confirms with the owner that something is final before it becomes `accepted`.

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
1. Every final decision is in `decisions/log.md` (`D-NNN`) with `Status: accepted`.
2. Every open question is in `risks-and-questions.md` (`Q-NNN` / `R-NNN`) with an owner and what it blocks. No question lives only in the conversation.
3. `docs/README.md` (the index) is current: status and date for every changed document.
4. `scripts/check-docs-sensitive.sh` prints `ok`; everything is committed and pushed.
5. For the owner: a short opening prompt for the new session: "Read `CLAUDE.md`, `docs/guidelines/coordinator.md`, `docs/README.md`, `decisions/log.md` and `risks-and-questions.md`."

Session state (active sub-sessions, their branches and PRs) is deliberately not recorded for now.

### 4.5 Completion notifications only at milestones
Every notification from a finishing sub-session wakes the coordinator with its whole context (for example 340k tokens).
- **Do:** tell every sub-session to report only when a milestone (the requested deliverable) is done, with no intermediate-step messages.
- **Do:** prefer one sub-session with a whole task over several small ones that each finish and notify.
- **Don't:** ask "update me when you finish a stage", or have sessions `send_message` to the parent about progress.

## 5. One questions-and-decisions file

- **Do:** open questions live only in [risks-and-questions.md](../risks-and-questions.md) (`Q-NNN`, `R-NNN`), and final decisions in [decisions/log.md](../decisions/log.md). `ux/open-questions.md` and `qa/prd-review.md` are inputs; the coordinator moves their items into the central file and does not create a third list.
- **Do:** per CONVENTIONS, only a final decision (after owner confirmation) enters the log; no brainstorming.
- **Do:** mark an answered question in place as `RESOLVED <date> (D-NNN)`. Never delete (superseding, never deleting).
- **Don't:** create a new questions file per session or phase.

## 6. Sub-session prompt template

Every prompt includes this mandatory sentence: **"Report in 5 lines maximum, plus a file path."**

```
Role: <planner | builder | QA | UX | ...>  (see docs/guidelines/ if a role guide exists)
Task: <one or two sentences: what to produce and why>
Files to read: <exact paths; accepted documents only>
Files to write/update: <paths>
Branch: <branch name; commit and push to it; do not open a PR unless told>
Constraints: docs/CONVENTIONS.md (header, changelog, sensitive data); docs in English;
  run scripts/check-docs-sensitive.sh before committing
No intermediate updates: do not send progress messages; report only when finished.
Final report: Report in 5 lines maximum, plus a file path. 3-5 lines: what was done,
  what is open/blocking, and a link to the file on the branch
  (https://github.com/shoro770/cflow/blob/<branch>/<path>). Details, warnings and notes go in the file, not in the report.
```

- **Do:** propose questions and decisions that came up as `Q-NNN` / `D-NNN` entries in the file, not in the report.
- **Don't:** send a sub-session without a file list; it will guess and load unnecessary material.

## 7. Reply format to the user

When a task was handed to a sub session:
- **Do:** at completion, report to the user only a **link + a 3-5 line summary**.
- **Don't:** send intermediate updates, quote the full report, or paste file content into chat.
- **Do:** if an owner decision is needed, state it as one separate last line.

## Changelog
- 2026-12-16: First version (coordinator guidelines: sub agent/session, context hygiene, handoff, prompt template, reply format).
- 2026-12-16: Rewritten in English (docs must be in English); added the language rule; removed the session-state record from the handoff list (not needed for now).
