# Coordinator guidelines
Status: accepted
Date: 2026-12-17
Owner: product owner (household finance)

Role and working-style guide for the **coordinator** session in cflow: how it works with sub agents and sub sessions, and how it keeps its own context small and relevant. Every section gives do / don't rules with a short reason.

Shared rules for every sub-session are in [all-roles.md](all-roles.md); how to handle the owner's messages is in [owner-communication.md](owner-communication.md). Role guides: [architect.md](architect.md), [qa.md](qa.md), [ux.md](ux.md).

Context: the coordinator role is also defined in [CONVENTIONS.md](../CONVENTIONS.md) (Roles section): it keeps the index current, holds no questions itself, and confirms with the owner that something is final before it becomes `accepted`.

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
- **Do:** read `post_turn_summary` (from `list_sessions` with `children: true`) or the PR list (`gh api repos/<owner>/cflow/pulls`).
- **Don't:** use `list_events`, `get_event` or full transcripts for status. Only if a session is stuck and needs diagnosis, and then only with `kinds: ["result"]`.
- **Do:** after starting any sub-session, set one status check a few minutes later (`send_later`) that reads only `status_bucket` and `post_turn_summary.needs_action` (not transcripts). A session in `need_input` / `blocked` counts as BLOCKED even if it sent nothing; handle it like a BLOCKED message (answer from the docs, or take it to the owner).
- **Do:** at the start of every turn run `list_sessions` with `children: true` and look only at the blocked ones.
- **Don't:** ask for status when an automatic update is already expected. Automatic updates cover completion and failure only, never a wait for input; that is what the status check is for.

### 4.3 Don't use the coordinator for technical work
A request for "a direct link to the PRD in the repo" led to a 403, then `add_repo`, then thousands of characters of clone instructions. The link could have been built from the known file name and commit.
- **Do:** build links from what is known: `https://github.com/<owner>/cflow/blob/<branch-or-commit>/<path>`. No fetch, no clone.
- **Do:** hand technical work (cloning, code search, file edits, tests) to a sub agent or a small session, or let the owner open it on GitHub.
- **Don't:** run `add_repo`, clone, or read large files in the coordinator "just to answer".

### 4.4 One session must not carry every phase
A single session holding product definition, architecture, QA, UX and design templates reloads the early phases on every turn.
- **Do:** a phase transition is the time for a new coordinator session. The new session starts from `docs/` and the decision log ([decisions/log.md](../decisions/log.md), D-001 onward), not from conversation history.
- **Don't:** continue in the same session "because it has the context". The context must live in files.

**Clean handoff: what is saved in files before closing**
1. Every final decision is in `decisions/log.md` (`D-NNN`) with `Status: accepted` and its basis (`owner, explicit` or `owner, approval of <date>`).
2. Every open question is in the open-questions file of its owning role (`Q-NNN`) with a recommended default and what it blocks; every risk is in [../risks.md](../risks.md) (`R-NNN`). No question lives only in the conversation.
3. `docs/README.md` (the index) is current: status and date for every changed document.
4. `scripts/check-docs-sensitive.sh` prints `ok` and `scripts/check-english-only.py` is clean (or the owner decided on each finding); everything is committed and pushed.
5. For the owner: a short opening prompt for the new session: "Read `CLAUDE.md`, `docs/guidelines/coordinator.md`, `docs/coordination/status.md`, `docs/README.md`, `decisions/log.md`, the four `open-questions.md` files and `risks.md`."

6. [../coordination/status.md](../coordination/status.md) is current (section 4.8): every task has its status, role/session, branch or PR and next step.

### 4.5 Completion notifications only at milestones
Every notification from a finishing sub-session wakes the coordinator with its whole context (for example 340k tokens).
- **Do:** tell every sub-session to report only when a milestone (the requested deliverable) is done: **no progress updates** (forbidden).
- **Do:** tell every sub-session that a **BLOCKED message is mandatory**: if it needs a decision or input it cannot find in the docs, it sends ONE message to the coordinator immediately (`BLOCKED: <blocker> | recommended default: <default> | what I continue with meanwhile`), keeps working on whatever does not depend on the blocker, and never waits silently. A blocker is never saved for the final report.
- **Do:** prefer one sub-session with a whole task over several small ones that each finish and notify.
- **Don't:** ask "update me when you finish a stage", or have sessions `send_message` to the parent about progress. (A BLOCKED message is not progress.)
- **Why a BLOCKED message is different:** it costs one small notification; silent waiting costs hours of lost work, and a blocked session never finishes, so no completion notification will ever come.

### 4.6 Iteration stays in the sub-session
After the owner chooses between options (for example a UX template), selection, notes, refinements and applying the choice to the remaining screens would otherwise flow through the coordinator and grow its context with every visual round.
- **Do:** take the choice in one line ("option X chosen"), pass the notes to the sub-session that knows the work (a follow-up session or a review file it reads), and ask that session to split the remaining work into small sub-sessions that each report 3 lines plus a file path.
- **Do:** ask for one review file per round (one row per open question: ID, question, recommendation, answer) that the owner answers in and the sessions read.
- **Don't:** run the refinement rounds in the coordinator because "it already knows the choice".

### 4.7 Dependent pull requests: merge order up front
Several PRs with notes such as "merge after ..." generate extra conversations.
- **Do:** when work is opened as dependent PRs, write the merge order once, in the coordinator's reply that announces them (a numbered list of PRs), and keep it current when it changes.
- **Don't:** leave the order as a note inside each PR only.

### 4.8 Status file: where the coordinator stands
A new session or a compaction must continue from the same point without losing which task is where and who holds it. The state lives in one short file: [../coordination/status.md](../coordination/status.md).
- **Do:** only the coordinator edits it, so it stays one consistent picture. Sub-sessions never write to it; they report (section 4.1) and the coordinator records the result.
- **Do:** one row per task, a few words each: task, role/session (who holds it), branch or PR, status, next step. Statuses: `planned`, `in progress`, `waiting for owner`, `blocked`, `in review` (PR open), `done`.
- **Do:** update it at each change: a sub-session or sub-agent is started, finishes or gets stuck; a PR opens, merges or changes order; the owner decides something. Update the date line, then commit and push it together with the related work (or on its own, small).
- **Do:** keep it short: move finished rows to the `Done` table, keep the last ~10 there and delete older ones (history is in git, the PRs and the decision log). Record the merge order of dependent PRs in its own section (see 4.7).
- **Do:** at the start of a session or after compaction, read this file first, then check only the live items (`list_sessions` with `children: true`, PR list) instead of reading transcripts (4.2).
- **Don't:** put questions, decisions or details here. Questions stay with their owning role (section 5), decisions in `decisions/log.md`; the status file only points to them by ID. No names of people, no secrets, no real data.

## 5. Questions live with their owners; the coordinator holds none

- **Do:** each role keeps its own open questions: [architecture](../architecture/open-questions.md), [QA](../qa/open-questions.md), [product](../product/open-questions.md), [UX](../ux/open-questions.md); risks are in [../risks.md](../risks.md); final decisions are in [decisions/log.md](../decisions/log.md). The owner answers in the file that holds the question. Format and handling rules: "Questions and risks" in [CONVENTIONS.md](../CONVENTIONS.md) and [all-roles.md](all-roles.md) section 3.
- **Do:** report, per owning file, how many items wait for the owner (the `Waiting for owner:` line of each file), as one short list with links, for example: "Waiting for you: Architect (n), QA (n), Product (n), UX (n)".
- **Don't:** keep, merge, copy or archive questions in the coordinator. There is no central list and no archive of answered questions; a question that touches several roles stays in one file (the session whose work needs it most) and the others reference it by ID.
- **Do:** per CONVENTIONS, only a final decision (after owner confirmation) enters the log; no brainstorming.
- **Do:** make sure the session that receives an answer handles it itself: it updates its docs, records the decision (Basis: `owner, explicit` or `owner, approval of <date>`) and only then deletes the row. Never reuse an ID; closed IDs stay referenced from the decision log.
- **Do:** accept free-language answers (any clear intent; the owning session restates its interpretation in the decision record), approval only for rows the owner answered, or an explicit "all recommended defaults except ..." (rows with a default only); echo it back to the owner as a list before it is recorded (see owner-communication.md section B3). No blanket default: unmarked rows are never approved.
- **Don't:** create a new questions file per session or phase, and do not open the same question again in a second sub-session; sessions check the decision log and all four files first.

## 6. Sub-session prompt template

Every prompt includes this mandatory sentence: **"Report in 5 lines maximum, plus a file path."**

```
Role: <planner | builder | QA | UX | ...>  (see docs/guidelines/ if a role guide exists)
Task: <one or two sentences: what to produce and why>
Files to read: <exact paths; accepted documents only>
Files to write/update: <paths>
Branch: <branch name; commit and push to it; do not open a PR unless told>
Constraints: docs/CONVENTIONS.md (header, changelog, sensitive data); docs in English;
  docs/guidelines/all-roles.md; run scripts/check-docs-sensitive.sh and scripts/check-english-only.py before committing
Tests (when the task writes or changes tests or test cases): docs/guidelines/lean-testing.md (skill `lean-testing`);
  builders implement only the case IDs named here, one test per case ID; review with the `test-case-reviewer` agent
Questions: do not ask what already has a D-NNN in decisions/log.md; at most <N> open
  questions, each with a recommended default (recorded as Q-NNN in the file; a question that blocks you
  also goes out as a BLOCKED message, below); for several variants, one comparison table
  and one consolidated question list
No progress updates. If you are blocked (you need a decision or input you cannot find in the docs),
  send ONE message to the coordinator immediately: "BLOCKED: <blocker> | recommended default: <default> |
  what I continue with meanwhile". Then continue with any work that does not depend on the blocker.
  Do not wait silently. Report only when finished.
Final report: Report in 5 lines maximum, plus a file path. 3-5 lines: what was done,
  what is open, and a link to the file on the branch
  (https://github.com/<owner>/cflow/blob/<branch>/<path>). Details, warnings and notes go in the file, not in the report.
```

- **Do:** propose questions and decisions that came up as `Q-NNN` / `D-NNN` entries in the file, not in the report.
- **Don't:** send a sub-session without a file list; it will guess and load unnecessary material.

## 7. Reply format to the user

When a task was handed to a sub session:
- **Do:** at completion, report to the user only a **link + a 3-5 line summary**.
- **Don't:** send intermediate updates, quote the full report, or paste file content into chat. Pass links and at most one comparison table; never copy a sub-session's report into the reply (each fact would enter the context twice).
- **Do:** if an owner decision is needed, state it as one separate last line.
- **Do:** when a message of the owner covers several topics, first reply with one line per target session (`Architect: items 1-3; QA: 4`) so a misrouting is caught at once.
- **Do:** end every reply with one line, `Waiting for you: Architect (n), QA (n), Product (n), UX (n)` (counts from the `Waiting for owner:` line of each open-questions file, with links; plus any pending approval), or `nothing`. Re-check this list at the start of each turn.

`<owner>` in a GitHub link or `gh api` path is the repository owner, read with `git remote get-url origin` (never hardcoded, so a transfer to an organization does not break this guide).

## 8. Run-to-completion mode (executing a milestone)

Used when the owner asks the coordinator to run a milestone (or several) to the end without being consulted per task ([D-115](../decisions/log.md)). The owner steers by exception: critical topics, blockers and the final report. Everything else follows this section.

### 8.1 Definition of "done"
A milestone is done only when all of these hold; the coordinator does not report "done" before:
1. Every task of the slice file is merged to `main`; no open PR, branch or ticket remains for it.
2. The gate cases and exit extras named in the slice file's Acceptance section pass in CI (FULL green on `main`).
3. The acceptance matrix and traceability are regenerated and committed.
4. The scope re-check required by the slice file (for example R-009) is recorded.
5. The slice file's outcome notes are filled (what shipped, what diverged, follow-ups), and the overview, ADRs and `data-model.md` match the code.
6. No open D1 or D2 defect; no real data anywhere.
7. `coordination/status.md` shows every task `done` and the next milestone as `planned`.

### 8.2 Builder prompt for code tasks
Replace the documentation lines of the section 6 template with these. Keep the mandatory sentences (5-line report, BLOCKED message).
```
Role: builder (docs/guidelines/builder.md; start with the skill `builder`)
Task: <build-plan task ID(s) and one sentence>
Files to read: the slice file, the build-plan rows, the ADRs it lists, the case IDs named below
Case IDs to implement: <TC-... one test per ID, lean-testing.md section 7>
Branch: builder/<task-ids>-<slug> from the latest origin/main; one small PR for this task
Before the PR: pnpm run check; python3 -I scripts/check-secrets.py; scripts/check-english-only.py;
  scripts/check-docs-sensitive.sh when docs change; pnpm select-tests --base origin/main;
  the test-case-reviewer agent when tests change
PR: open it (this prompt is the request); description = ## Critical topics (only if AUTH, RULES or
  HARNESS is touched) then ## Owner brief, in English, plus the task and case IDs; never merge it yourself
Re-runs: after a failure re-run only what failed
No progress updates. BLOCKED rule as in section 6. Final report: 5 lines maximum plus the PR link.
```

### 8.3 Who merges and when
The coordinator merges (squash) a PR without waiting for the owner when ALL hold: it touches none of AUTH, RULES, HARNESS; the brief level is `No need to look`; the required checks and FULL are green; the `impact` comment shows no mismatch; the branch is up to date with `main`; the review agent (when tests changed) reported nothing open. In every other case the PR waits for the owner: the coordinator collects the waiting PRs and gives the owner one list with a one-line reason each, not one message per PR. The owner's short reply in the thread that asked for the merge is the approval ([human-checkpoints.md](human-checkpoints.md) section 5). The coordinator never merges a PR it wrote itself without that approval, and never changes required checks, rulesets or the path list to unblock a merge. Merging deploys nothing; the owner still presses the production deploy button (ADR 0014).

### 8.4 Order and concurrency
- Before starting, write in `status.md` the task list in dependency order and the merge order (section 4.7).
- Serial tasks run one session at a time. Parallel tasks start together only when their code areas are disjoint (check `docs/architecture/code-area-map.md`) and they do not both change the same migration, contract or shared file.
- At most 3 active builder sessions at once. A migration or `schema.snapshot.txt` change is never developed in parallel with another one.
- Merge each PR as soon as it qualifies (8.3); a dependent session rebases on `main` after the merge it waits for. A task whose dependency is not merged is not started.
- One task = one session = one small PR. If a task needs more than about 600 changed lines or two areas, split it before building.

### 8.5 Stop thresholds and token budget
The coordinator's context is reloaded on every turn (section 2), so retries are budgeted.
- CI failure: the builder fixes and re-runs only the failed part, at most 2 attempts per PR. A third failure is a BLOCKED message; the coordinator makes one diagnosis from the CI log (not transcripts), then either hands a precise fix to the same session or stops and asks the owner.
- A session with no PR after about 2 hours of work, or a status check that finds it unchanged twice in a row, is treated as BLOCKED.
- A divergence from an accepted doc, a new business rule, a new dependency or service, or real data: stop at once (builder.md section 7). The coordinator answers from the docs if they decide it, and takes it to the owner as one decision card with a recommended default if not. Ask the owner at most once per milestone batch of such items.
- The whole milestone stops and the owner is told when: 3 PRs in a row fail CI for different reasons; a defect of D1/D2 class appears in merged work; two sessions conflict in the same area; or work would need more than the plan's scope. Report in 5 lines with the recommended next step.
- Token hygiene: the coordinator reads only `post_turn_summary`, PR lists and CI conclusions; it never reads diffs or transcripts for status; the full suite is run only by CI, not locally by sessions (builders run the selected tests).

### 8.6 Real data
- Sessions build and test on synthetic data only (the seed generator, invented fixtures). No session receives, reads or handles a real export, credential or real name.
- Loading real data (the owner's 2026 data, already classified, with the source files kept by the owner) is done by the owner inside the app after the import and approval milestones, never through a session ([D-116](../decisions/log.md)).

### 8.7 After closing a milestone
- Record token use of every session of the milestone in `docs/operations/usage-ledger.csv` before its container is reclaimed, one task label per task, as described in [cost-tracking.md](../operations/cost-tracking.md) (owner decision 2026-12-20, idea 15). If a transcript is not reachable, add a line to the PR or final report saying which session is missing; never invent numbers.
- Fill the outcome notes, update `status.md` (move rows to Done, keep the last ~10), record decisions and open questions in their files, then give the owner the final report: a link plus 5 lines.
- Start the next milestone in a NEW coordinator session ([4.4](#44-one-session-must-not-carry-every-phase)) with the opening prompt of the handoff checklist plus the slice file of the next milestone; do not carry the conversation over. Ideas that came up go to the ideas list ([ideas-list.md](ideas-list.md)), not into the running milestone.

## Changelog
- 2026-12-16: First version (coordinator guidelines: sub agent/session, context hygiene, handoff, prompt template, reply format).
- 2026-12-16: Rewritten in English (docs must be in English); added the language rule; removed the session-state record from the handoff list (not needed for now).
- 2026-12-16: Added 4.6 (iteration stays in the sub-session), 4.7 (merge order up front), answer sheet and decision basis in section 5, question rules in the prompt template, routing line and "Waiting for you" line in section 7; linked all-roles.md and owner-communication.md (from the coordinator review).
- 2026-12-16: Section 5: answer sheet has a `Details below` column; answered questions move to an archive in the same commit (later removed: no archive in the decentralized model) (tidy-up of the questions file).
- 2026-12-16: Section 5 rewritten for the decentralized questions model: per-role open-questions files, coordinator holds none and reports "Waiting for you" per file, no archive, no blanket default; handoff checklist and section 7 updated.
- 2026-12-16: Owner rulings: free-language answers are valid (interpretation restated in the decision record); next-free-number rule covers Q-NNN and Q-UX-nn.
- 2026-12-17: Handoff checklist and sub-session prompt template: English-only check added (D-087).
- 2026-12-17: Added 4.8 (coordinator status file `docs/coordination/status.md`, edited only by the coordinator); handoff checklist step 6 and opening prompt now include it; removed the "session state is not recorded" line.
- 2026-12-17: Prompt template: a Tests line points test work to lean-testing.md, the lean-testing skill and the test-case-reviewer agent (QA lead, D-089 to D-093).
- 2026-12-17: Blocked-reporting rule (D-113): 4.5 separates forbidden progress updates from the mandatory BLOCKED message; 4.2 adds the post-start status check and the per-turn blocked scan; prompt template updated.
- 2026-12-18: Hardcoded repository owner replaced by `<owner>` (repository moves to an organization); see github-workflow-recommendations.md.
- 2026-12-20: Section 8, run-to-completion mode: definition of done, builder prompt for code, merge rule, order and concurrency, stop thresholds and token budget, real-data rule, close-out (D-115, D-116).
- 2026-12-20: Section 8.7: close-out records token use per task in the usage ledger (idea 15).
- 2026-12-20: Section 8.3: owner's short reply approves a merge; stop/no-stop line in human-checkpoints.md (D-117).
