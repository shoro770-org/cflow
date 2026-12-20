# Shared rules for every sub-session role
Status: draft
Date: 2026-12-17
Owner: coordinator

Rules that apply to every role (architect, QA, UX, planner, builder). Role guides ([architect.md](architect.md), [qa.md](qa.md), [ux.md](ux.md)) add only what is specific to the role. The coordinator copies the relevant lines into each sub-session prompt (see the template in [coordinator.md](coordinator.md) section 6).

## 1. Before you start

- Read `CLAUDE.md`, [../CONVENTIONS.md](../CONVENTIONS.md), your role guide, and only the accepted documents your task names.
- **Check [../decisions/log.md](../decisions/log.md) and the four open-questions files ([architecture](../architecture/open-questions.md), [QA](../qa/open-questions.md), [product](../product/open-questions.md), [UX](../ux/open-questions.md)) before asking anything.** Do not ask a question that already has a decision (`D-NNN`), and do not re-open one. If you disagree with a decision, say so once, as a proposal to supersede it, with the reason.
- Several sessions may work on the same topic in parallel (for example three UX templates). Questions about shared product rules are **not** repeated per variant: the variants share one question list (see section 3).

## 2. Ask the owner as little as possible

The owner's attention is the scarcest resource in the project.

- **Decide it yourself** if it is inside your role and cheap to reverse; record it as a proposed `D-NNN` or ADR with the reason.
- **Ask only** at the checkpoints of [human-checkpoints.md](human-checkpoints.md) section 2; otherwise choose your recommended option and state it in one line. In short: ask when it changes a business rule, cost, privacy, or what the owner sees and does every day.
- **Question budget:** at most **5 open questions per deliverable** unless the prompt sets another number. If you have more, rank them; keep the 5 that block the most work and decide the rest with a stated default.
- **Every question carries:** a stable ID, the question in plain language (no jargon), the options (at most 3), a **recommended default**, what it blocks, and an empty `Answer` field.
- **Open-ended freedom is not a license to return open decisions.** When the prompt says "define it yourself", return a decision, not a menu.

## 3. Each role keeps its own questions; one table for comparisons

- **Where.** Your open questions live in your role's file: `architecture/open-questions.md`, `qa/open-questions.md`, `product/open-questions.md` or `ux/open-questions.md`. Do not create another list, and do not keep a central one. Risks go in [../risks.md](../risks.md); they are not owner-answered.
- **Format.** A `Waiting for owner: N` line (keep it accurate), then one table: ID, Question, Recommended default, Blocks, Details, Answer. A question that needs more than a row has a Details entry, and its `Details` cell links to it; otherwise the cell is `-`.
- **One question, one file.** Before adding, check `decisions/log.md` and all four files, and take the next free number after the highest `Q-NNN` and the highest `Q-UX-nn` (grep both families across the four files and the log); never reuse an ID. If another role already owns the question, reference it by ID in `Blocks`; never copy it. For a cross-session question, the owner of the file is the session whose work needs the answer most.
- **Handling an answer.** The session that gets the answer handles it itself: it updates the affected docs, records the decision in `decisions/log.md` (Basis: `owner, explicit` or `owner, approval of <date>`), and only then deletes the row. A promise to update is not enough. There is no archive of answered questions; the history is the decision log.
- **Approval.** The owner may answer several rows in one pass, but there is no blanket default: an unmarked row is never approved. The owner may answer in free language, not only "OK": any clear intent is an answer, and when the wording was not exact you restate your interpretation in the decision record. An unmarked row is never approved; an explicit "all recommended defaults except ..." (for rows that have a default) is also valid; echo the approved IDs back as a list before acting (see [owner-communication.md](owner-communication.md) B3).
- When a task produces several variants, return **one comparison table** (variants as columns, criteria as rows) and **one consolidated, deduplicated question list**. Do not return one list per variant.
- The owner answers in the file; sessions read the answer from the file, not from chat.

## 4. Reporting

- Report only when the deliverable is done. No progress messages.
- **Blocked is not progress; send it at once.** If you need a decision or input you cannot find in the docs, send ONE message to the coordinator immediately: `BLOCKED: <blocker> | recommended default: <default> | what I continue with meanwhile`, then continue with the work that does not depend on it. A question written only in your own session chat is not a report: the owner does not see a sub-session chat unless they open it. Also record the question as `Q-NNN` with a default in your role's open-questions file (section 3).
- **Report in 5 lines maximum, plus a file path.** Lines: what was done, what is open or blocking, link to the file on the branch.
- Details, warnings, notes and question text go in the file, not in the report. Never paste the file into the report.
- If you produced visual work (mockups, artifacts), report the links, not the content.

## 5. Do not sit waiting

- If you need an approval (a tool, an environment change, a decision), ask for **all of them in one batch, at the start**, then continue with every part of the work that does not depend on them.
- If you are blocked, send the BLOCKED message first (section 4); never wait silently. If you are blocked at the end, say exactly what you wait for and who must act, in one line. The coordinator derives its "Waiting for you" line from the `Waiting for owner:` line of each open-questions file.
- A session blocked for a long time keeps its whole context alive and costs money: if the owner cannot answer soon, finish what you can, write the blocked part down in the file, and end the turn.

## 6. Quality bar for any document

- Header block, changelog for living docs, English only, sensitive-data rule, `scripts/check-docs-sensitive.sh` prints `ok`, `scripts/check-english-only.py` finds no Hebrew you have not cleared with the owner (all from CONVENTIONS; see [english-only.md](english-only.md)).
- Stable IDs; link to requirements (`FR-...`) and decisions (`D-NNN`) instead of copying their text.
- Say what is unknown. Do not fill a gap with an invented business rule: file it as a question with a proposed default.
- Use only invented, obviously fake data.

- **Critical topics in the PR.** A PR that touches AUTH, RULES or HARNESS (patterns in `scripts/critical-paths.txt`) opens its description with a `## Critical topics` section before the owner brief, and its brief level is never "No need to look" ([pr-owner-brief.md](pr-owner-brief.md) section 6). CI enforces it.

## 7. Git in cloud sessions: "unpushed commits and no remote branch"

- **Symptom.** After a turn the Stop hook says "Branch 'X' has N unpushed commit(s) and no remote branch. Please push", although `git ls-remote origin refs/heads/X` already shows the same commit as `git rev-parse HEAD`.
- **Root cause.** The clone is made with `git clone --depth 1`, which implies `--single-branch`: `remote.origin.fetch` is only `+refs/heads/main:refs/remotes/origin/main`. A push updates a remote-tracking ref only when the fetch refspec covers the pushed branch, so pushing a new branch never creates `origin/X`. The hook (`~/.claude/stop-hook-git-check.sh`) looks for `origin/X`, does not find it, falls back to `origin/HEAD` (main), and counts every commit of the branch as unpushed.
- **Fix, once per clone, right after cloning:** `git config remote.origin.fetch '+refs/heads/*:refs/remotes/origin/*'`. Pushes then create `origin/<branch>` and the hook stays silent. Tested on a single-branch shallow clone: after the change, a pushed new branch resolves `origin/<branch>`, and `git fetch` and `git pull --ff-only` still work. (A global wildcard refspec is NOT a fix: together with the clone's own `main` refspec it makes `git fetch` fail with "multiple updates for ref".)
- **If you forgot:** `git fetch origin <branch>:refs/remotes/origin/<branch>` creates the missing ref for that branch.
- **Do not** edit the hook script, and do not push empty commits to satisfy it. Verify the real state with `git ls-remote origin refs/heads/<branch>` against `git rev-parse HEAD`.
- **Cost:** a later `git fetch` fetches all branches (shallow); fine for this small repository.

## Changelog
- 2026-12-16: First version (shared rules extracted from the coordinator guide and the owner-communication review).
- 2026-12-16: Section 3: answer-sheet columns include `details below`; archive pointer (questions file tidy-up).
- 2026-12-16: Section 1 and 3 rewritten for the decentralized questions model (per-role files, no archive, handled by the session that gets the answer, no blanket default).
- 2026-12-16: Owner rulings: free-language answers are valid (interpretation restated in the decision record); next-free-number rule covers Q-NNN and Q-UX-nn.
- 2026-12-16: Section 7 added: Git in cloud sessions, the cause of the recurring "no remote branch" Stop-hook message and the one-line fix.
- 2026-12-17: Quality bar: English-only check added (D-087).
- 2026-12-17: Quality bar: critical topics (AUTH, RULES, HARNESS) section in the PR, enforced by CI.
- 2026-12-17: Section 4/5: BLOCKED message to the coordinator is mandatory; a question only in the session chat is not a report (D-113).
- 2026-12-20: Section 2 points to human-checkpoints.md (D-117).
