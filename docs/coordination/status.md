# Coordination status and handoff

Status: accepted
Date: 2026-12-21
Owner: coordinator

Live status of the project, written as a handoff so a new agent (coordinator or builder) can take over with full context. **Only the coordinator edits this file** (sub-sessions report to the coordinator). Rules: [guidelines/coordinator.md](../guidelines/coordinator.md) section 4.8. Thread names below are English translations of the project's thread titles (the titles themselves are in the owner's language).

Last updated: 2026-12-21, about 15:40 UTC, from a read-only check of GitHub (PR list, branches, CI runs) and the project's threads. Where a line could not be verified it says **[UNVERIFIED]**. The previous version of this file (2026-12-20) was stale; this version replaces it at the owner's request (2026-12-21).

---

## 0. The one thing to know first

**All work is stopped by the owner.** On 2026-12-21 13:50 UTC the owner wrote: stop immediately, do not continue actions in progress, call me and we decide together how and what to continue.

- No thread is running. Three threads are paused and waiting for the owner (section 4).
- No scheduled trigger in the account resumes cflow work (checked `list_triggers`, enabled only: none belong to cflow).
- **Do not restart anything, merge, push or open PRs until the owner says which work continues and in what order.** Ask the owner first, with the resume list in section 9 as the proposal.

---

## 1. Repositories and where things stand

| Repo | Role | State |
|------|------|-------|
| `shoro770-org/cflow` | The product (household income/expense dashboard, Hebrew RTL UI). All milestones below are here. | `main` at `693cbbf` (PR 156, 2026-12-21 09:34 UTC). CI on main green (lint/types/tests/build, E2E Chrome, secret/docs checks). One open PR: 157. |
| Legacy POC repository (the owner's, private; configured in the project, name not written in this public repo) | Older, separate personal POC (Node, `israeli-bank-scrapers`, writes to a Google Sheet; local dashboard, insights, email alerts). Also holds the legacy Google Apps Script code. | Last commit 2026-11-24. Not part of cflow's milestones. It has its own handoff file of open items (in the owner's language) and one stale open PR from 2026-11-15 (the old loop code; its own CLAUDE.md says never delete that branch). |

For cflow, the legacy code matters only as the source of the **legacy sheet structure** used by the M8 migration spec. It scrapes bank sites directly, so it does not show the downloadable file formats the cflow importer reads. Automatic bank pull is deferred in cflow (ADR 0005).

---

## 2. Milestone status (verified against merged PRs)

Order and dependencies: `docs/milestones/README.md`. Owner-decided order: F0, M1, M2, M3, **M8**, then M5 and M7; M6 alongside; M4 branched off early (D-121, D-122, D-123). Task lists per milestone live in `docs/architecture/build-plan.md`.

| Milestone | Status | Merged PRs | Left |
|-----------|--------|-----------|------|
| F0 Foundation | **Closed** 2026-12-20 (with waivers) | 69-80, 83, 86 (and harness 85, 87, 90, 121) | Restore drill TC-BAK-002 on Neon and TC-HOST-002 terms re-read: owner, before data that exists nowhere else (D-116). Off-site backup deferred (D-114); the daily "Backup trigger" workflow fails every day on purpose (no `APP_URL`/`BACKUP_TRIGGER_TOKEN` secrets). Production runs with `ALLOW_RELEASE_WITHOUT_BACKUP=true`. |
| M1 Ledger and dashboard core | **Closed** 2026-12-20 | 88, 89, 92-97 | Nothing blocking. |
| M2 Import one provider (Max) | **Closed** 2026-12-21 (close-out PR) | 98-101, 105, 109 (M2-06 UI), 116 (M2-07a), 134 + 137 (M2-07b), 136 (M2-08), 140, 142, 143, 144, 146 | Exploratory session (D-099) still to run; folded into the owner's real-data checks after M8, before the first real Max file. |
| M3 Classification and approval | **Closed** 2026-12-21 (close-out PR) | 119, 122, 123, 129, 130-133, 135, 138, 139, 141, 147, 149-153, 156 | Exploratory session (D-099) as for M2. Leftovers of section 3.2 moved to Later. |
| M4 Charity | **Closed** 2026-12-20 | 107, 108, 112, 113, 118, 120 | 60-minute exploratory session by the owner (D-134: in production, invented file, undo the import afterwards). Coordinator still owes the invented file. Must happen before real data enters production. |
| M6 Management and settings | **Closed with gaps** 2026-12-20 (file still says `draft` on purpose) | 103, 104, 110, 111, 114, 115, 117 | Acceptance gaps listed in `M6-management-settings.md` Outcome notes (no template save, categories extras, TC-E2E-020 needs a clock, TC-E2E-016 not automated). Owner or QA moves it to accepted. |
| M8 Migration of 2026 | **In progress, nothing built** | 126 (legacy structure, fixtures), 128 (M8-00 spec), 155 (D-130 confirms the 4 assumptions) | M8-00 is done. M8-01..M8-06 not started (section 4.3). |
| M5 Effective date, charts, cash flow | **Not started** | none | Starts after M8 (D-122). Tasks M5-01..M5-06. |
| M7 Remaining providers | **Not started** | none (Max template already built in M2-03) | Starts after M8. Samples for all five providers exist (Isracard and Max 2026-12-16; Cal, Discount, Poalei 2026-12-20). Order: Isracard first (D-121), then Discount, Poalei, Cal. **Gap found:** the build plan has tasks M7-01 Discount, M7-02 Poalei, M7-03 Isracard, M7-04 Max (identity profile only) but **no task for Cal**; add one before starting. Follow-up from the night log: the Bank Hapoalim template must turn off the reference check (repeating references) [the night log says "Bank Hapoalim"; it may mean Poalei Agudat Israel, UNVERIFIED]. |
| M9 Hardening | **Not started** | none | M9-01..M9-05 (full restore drill, security review, performance on 10k seed, full E2E, household acceptance). |

MVP scope reminder (D-112): F0, M1 to M4, part of M6 and M7, and a light M9.

---

## 3. M2 and M3: close-out (done)

Both milestones were closed on 2026-12-21: gate cases have tests, Outcome notes and the R-009 re-check are written, traceability is regenerated. What the close-out found and fixed is in the Outcome notes of `M3-classification-approval.md`. The text below is the earlier plan, kept for the record.

### 3.1 Close-out thread (interrupted)
- Thread: "Close M2 and M3 and update status.md" (thread id `cmsg_01U93wMhp9YUbVujMsiHqo9vSPZDXYgsjSqwYt9q67EHe2`), paused, waiting for the owner.
- **Exact stop point:** step 1 of 5, "check M2 and M3 done criteria against main", partly done. No branch, no edits, no PR. The two helper sessions that checked the other cases stopped mid-way on the 5-hour usage limit; their results are lost.
- Findings so far (from the thread, not re-checked here):
  - No test yet: **TC-RUL-031** (clear the manual mark), **TC-APR-015** (edit of an approved row).
  - Have tests but missing from `scripts/select-tests/automated-cases.txt`: **TC-RUL-015**, **TC-CHR-030**.
  - Not gaps: TC-IMP-039 and TC-APR-022 not needed for V1 (D-066); TC-IMP-012 and TC-RUL-014 are conditional on QR-12 and QR-19; TC-IMP-004 and TC-RUL-028 are covered by E2E journeys.
- Planned remaining steps: (2) fix small gaps in a separate PR, (3) write Outcome notes and Changelog in both milestone files, (4) update `docs/coordination/status.md` (done since by this handoff; refresh it at close), (5) green CI, merge, report.
- Exit rules still to satisfy per `docs/qa/acceptance-plan.md` section 1 (not seen done anywhere): traceability regenerated, R-009 scope re-check recorded, overview/ADRs refreshed, and the **exploratory session before close** for M2 and for M3 (D-099) [UNVERIFIED whether the owner wants these sessions before close or waives them; ask].

### 3.2 M3 small leftovers (follow-ups named in PRs 150, 151, 153 and the night log; none started)
- Rules and categories: restore of a previous value and history panels on their screens (server history endpoints exist, PR 152).
- Work queue: keyboard `?` shortcuts help, "classify similar" after creating a rule, recent chips, big-queue banner, "approve the month" when the queue is empty, bulk undo.
- Approval: key A shortcut, who/when approved, link skipped rows to the queue, "approve the month" in the overview.
- Re-apply: its error-code strings when its dialog screen is built; the re-apply dialog screen itself.
- Later: "show transactions" after import opens the current month (imported rows are often hidden).
- QA notes: TC-PERF-002 uses a bank file; refunds counted as expense (check).
Decide with the owner which of these are needed to close M3 and which move to Later.

---

## 4. Interrupted work: exact stop points

### 4.1 PR 157 (open, not merged)
- Title: "Screen specs: a new rule's default place in the Hebrew-label lines (D-132)". Branch `claude/project-thread-1bgjme`, 1 commit ahead of main, 0 behind.
- Changes 3 lines: `docs/ux/information-architecture.md` line 157, `docs/ux/screens/rules.md` line 63, `docs/ux/screens/transactions.md` line 80 (new rule goes right after the system rules "bit"/"paybox"; removes PR 155's separate English notes).
- CI: all green except **English-only check (red)**, because the edited lines contain Hebrew UI labels. It passes only when the owner adds the `hebrew-approved` label. The owner approved editing these lines in chat, but has not added the label.
- Plan at stop: fold PR 157 into the translation-keys job (4.2) instead of labelling it. Not done. Options for the owner: add the label and merge 157 now, or close it once the 4.2 job carries the same change.
- It touches RULES docs, so it carries a `## Critical topics` section and cannot be merged by the coordinator alone (D-115).

### 4.2 Translation-keys job (replace Hebrew in docs with keys plus English)
- Owner decision (2026-12-21 09:43 UTC, "switch to keys"): replace all Hebrew in docs with translation keys plus English; Hebrew text stays only in `apps/web/.../he.json`. **This is not yet written in the decision log** (no D-number); record it when work resumes.
- Thread: "Docs: replace Hebrew labels with translation keys" (`cmsg_01U93wMhp9YUbVujMsiHqo9vVbxtgmWMJ9NQqM373fYaSm`), paused.
- **Exact stop point:** step 1 of 6 done: scope mapped, about **520 lines** with Hebrew in `docs/ux` (screen docs) and about **180 lines** in the HTML mockups. Step 2 (map each screen label to a key in he.json/en.json) not started. No file in the repo changed. The PR 157 change was copied to that session's local branch only, never pushed (treat it as lost; PR 157 still holds it).
- Helpers hit the 5-hour usage limit before editing anything.
- Remaining steps: map labels to keys; replace in docs (including PR 157's lines); update `docs/guidelines/english-only.md` and the doc rules; open PR(s) green except the English-only check; tell the owner which PRs need `hebrew-approved` (one label per PR; after that, doc edits stop needing approval).
- Note: `/mnt/project-files/m2-07b/locale-strings.json` is an older scratch file from the M2-07b strings work (2026-12-21 02:14), not part of this job.
- This touches HARNESS (guidelines) so it needs a Critical topics section.

### 4.3 M8 first task
- Thread: "M8: the first task" (`cmsg_01U93wMhp9YUbVujMsiHqo9vWHcMv19nSQG1gyzfDyBvEo`), paused.
- **Exact stop point:** only read docs (milestone file, `docs/architecture/migration-spec.md`, build plan). No branch, no edits, no PR.
- Proposal waiting for the owner's yes: a first small server-side slice of **M8-01** (legacy-sheet reader): read the legacy data tab (dates dd/mm/yyyy, amounts with the shekel sign, direction only from the expense/income column, D-129; nine columns A to I, I = notes, D-130); produce a report: rows read, rows outside 2026 by month, rows not read (row number and reason), sources in the sheet with counts. Tests only on invented fixtures (`docs/qa/fixtures/legacy-sheet-real.csv` and friends). Rules, mapping, upload screen and the migration itself come in later tasks.
- M8 tasks: M8-01 reader, M8-02 rule/mapping migration with clean-up report, M8-03 history as a `migration` batch (classified rows approved), M8-04 reconciliation report on the original-date basis (**must show 0.00 difference per category and month**), M8-05 owner-run compatibility check, M8-06 adoption step in the import preview (ADR 0021). Journey TC-E2E-018. Budget MIG cap 18.
- Hard rule: no real data in any session or the repo; the owner runs the real migration in the app (D-116, acceptance plan section 5).
- Dependency note: the milestone README says M8 needs M3 **closed** (D-122). M3 is merged but not formally closed. Ask the owner whether M8 may start before the M3 close-out PR lands.

### 4.4 Other threads
- "Open decisions in cflow" (`cmsg_01U93wMhp9YUbVujMsiHqo9vCxtTXKhfVfrTSrvkaue2gN`): done in substance (owner approved decisions 1-8, recorded as D-130..D-134 in PR 155). Shows as waiting only because it never closed. Its notes: `/mnt/project-files/.task-notes/cmsg_01U93wMhp9YUbVujMsiHqo9vCxtTXKhfVfrTSrvkaue2gN/working-notes.md` (partly outdated: the TC-E2E-007 fix and the migration-spec update it lists as "proposed" were done in PR 155).
- Other branches on the remote with no open PR are old (2026-12-16 to 2026-12-20, up to 238 commits behind main): UX template drafts, old coordinator status branches, an rq-tracker draft, etc. None is active work. Do not delete without the owner.

---

## 5. Open PRs and CI

- Open PRs in cflow: **only #157** (section 4.1).
- main CI: green on `693cbbf`. Known flakiness: login E2E can hit the 10 sign-ins per 10 minutes limit when flaky reruns pile up (night log, PR 149). TC-E2E-007 menu race fixed in PR 155.
- "Backup trigger" (scheduled) fails daily by design until the off-site backup exists (F0 outcome notes, D-114).

---

## 6. Decisions waiting on the owner

1. **Resume order** of the stopped work (section 9), the main open question right now.
2. **PR 157:** add `hebrew-approved` and merge now, or let the translation-keys job replace it.
3. **M3 close scope:** which leftovers (3.2) must be in before closing, and whether the M2/M3 exploratory sessions run or are waived.
4. **M8 start:** before or after the M3 close-out merges; and yes/no on the M8-01 first slice proposal (4.3).
5. **Owner-only tasks** (not decisions, but blocking later gates):
   - Real restore drill into a throwaway Neon project (D-116, D-131, `docs/runbooks/restore.md`), before the app holds data that exists nowhere else. PR 145's restore was tested only on PostgreSQL 16, not on Neon.
   - M4 60-minute exploratory session (D-134), before the first real data in production.
   - Off-site backup set-up later (D-114), then remove `ALLOW_RELEASE_WITHOUT_BACKUP`.
   - Production deploys are always the owner's (Render, manual).
6. Not recorded yet: the translation-keys decision (4.2) needs a D-number in `docs/decisions/log.md`.

Decisions already settled today (do not ask again): D-130 (legacy sheet columns A-I with notes, no stored percentage, legacy id not kept, whole amounts are a label only), D-131 (restore turns off guard triggers for the restore transaction only), D-132 (new rule goes right after the system rules), D-133 ("approve while classifying" kept per browser), D-134 (M4 session in production on an invented file).

---

## 7. Rules a new agent must know

Read first: `CLAUDE.md` (repo root), `docs/README.md` (index), `docs/CONVENTIONS.md`, `docs/guidelines/README.md`, then by role `coordinator.md` or `builder.md`, plus `human-checkpoints.md`, `pr-owner-brief.md`, `lean-testing.md`, `english-only.md`, `all-roles.md`.

- **English only** for everything official: docs, code comments, commits, PR title and description. Only invented Hebrew test strings in tests and fixtures, and the real UI strings in `he.json`. CI (`English-only check`) enforces it. Before committing run `scripts/check-english-only.py`; if it finds Hebrew, **stop and show the owner**. Never add the `hebrew-approved` label or allowlist words yourself; a label added by a session is removed automatically. Only the owner adds it.
- **Critical topics:** a PR touching AUTH, RULES or HARNESS (paths in `scripts/critical-paths.txt`) must start with `## Critical topics` (what changed, why it matters, what to verify) and its brief is never "No need to look". CI runs `scripts/check-critical-topics.py`.
- **Owner brief** in every PR description (English), per `docs/guidelines/pr-owner-brief.md`; tick its section 6 checklist for critical PRs.
- **Who merges (D-115, D-117):** the coordinator may merge only a PR that touches none of AUTH/RULES/HARNESS, has brief level "No need to look", and has required checks and FULL green. Everything else waits for the owner. The owner's short reply in the thread (for example "approved") is merge approval for the PRs that thread asked about (D-117).
- **When to ask the owner (D-117):** pick the recommended option and continue, stating it in one line; ask only for: irreversible steps, real data/money/permissions, external cost, scope or goal changes, contradicting a recorded decision, weakening a safeguard, secrets or new outside services, and AUTH/RULES/HARNESS PRs.
- **No real data, ever,** in any session, fixture or doc (D-116; `scripts/check-docs-sensitive.sh` must print `ok` before committing docs; `python3 -I scripts/check-secrets.py` before committing anything).
- **Before committing code:** `pnpm run check` (lint, format, type-check, tests, build). `pnpm select-tests --base origin/main` shows the test selection (ADR 0020). Each test names its case id (`TC-...`); `scripts/select-tests/automated-cases.txt` lists the cases that must have a test.
- **Run-to-completion mode** (`coordinator.md` section 8): at most 3 active builder sessions, stop thresholds and token budget, close-out in a new coordinator session per milestone. Coordinator never edits code; only the coordinator edits `docs/coordination/status.md`.
- **Shared-file ownership:** parallel PRs collide on `apps/server/src/http/app.ts`, the locale files `he.json`/`en.json`, `docs/architecture/overview.md` and `scripts/select-tests/automated-cases.txt`. Give one thread ownership of each at a time.
- **5-hour usage limit:** the account's Claude plan pauses all sessions when the five-hour window runs out (it happened several times overnight and at 09:47-14:11 UTC today, and killed helper sessions mid-work). Keep tasks small, write notes as you go (`/mnt/project-files/.task-notes/<thread id>/working-notes.md`), and expect to resume from notes.
- **Git in cloud sessions:** after a `--depth 1` clone run `git config remote.origin.fetch '+refs/heads/*:refs/remotes/origin/*'` (see `docs/guidelines/all-roles.md` section 7). Never edit `~/.claude/stop-hook-git-check.sh`.
- **Questions and risks** live with their owning role, one question per file: `docs/architecture/open-questions.md`, `docs/qa/open-questions.md`, `docs/product/open-questions.md`, `docs/ux/open-questions.md`; risks in `docs/risks.md`; decisions in `docs/decisions/log.md` (latest D-134).
- Chat with the owner in Hebrew; everything in the repo in English.

---

## 8. Where key docs live (cflow)

| What | Path |
|------|------|
| Doc index, conventions | `docs/README.md`, `docs/CONVENTIONS.md` |
| Milestone slices (one file each) | `docs/milestones/*.md` (README has order and dependencies) |
| Task list per milestone | `docs/architecture/build-plan.md` |
| Architecture, ADRs, data model, code map | `docs/architecture/overview.md`, `adr/`, `data-model.md`, `code-area-map.md` |
| Migration spec (M8) | `docs/architecture/migration-spec.md` |
| Decision log | `docs/decisions/log.md` |
| Coordination status and handoff (this file) | `docs/coordination/status.md` |
| Acceptance plan, test cases, traceability, fixtures | `docs/qa/acceptance-plan.md`, `docs/qa/test-cases/`, `docs/qa/traceability.md`, `docs/qa/fixtures/` |
| Import formats per provider | `docs/reference/import-formats.md` |
| UX screens | `docs/ux/screens/*.md` (Hebrew labels live here today) |
| Restore runbook | `docs/runbooks/restore.md` |
| Risks | `docs/risks.md` |
| Overnight log of 2026-12-21 | `/mnt/project-files/coordinator/night-log.md` (shared folder, not in the repo) |

---

## 9. How to resume (proposed order; get the owner's yes first)

1. Ask the owner which work restarts and in what order (section 6, item 1). Propose this list.
2. Record the translation-keys decision in the decision log (with the owner's wording) when that job resumes.
3. ~~**M2 + M3 close-out** (one thread)~~ done 2026-12-21 (see section 3): re-run the done-criteria check from scratch (the earlier partial results are in 3.1), add TC-RUL-031 and TC-APR-015 tests, add TC-RUL-015 and TC-CHR-030 to `automated-cases.txt`, regenerate traceability, write Outcome notes and Changelog in both milestone files, record the R-009 scope re-check, and **update this file** to the new state. Agree with the owner which M3 leftovers (3.2) are in or Later.
4. **PR 157 / translation keys:** either the owner labels and merges 157 now (fastest), or the keys job runs (big: ~700 lines) and 157 is closed. Run it in a separate thread that owns `docs/ux/**` and the locale files, so it does not collide with code threads.
5. **M8**, starting with the M8-01 reader slice (4.3) on invented fixtures only; then M8-02, M8-03, M8-04 (0.00 reconciliation), M8-05, M8-06. Owner runs the real migration in the app.
6. Owner-only gates in parallel: M4 exploratory session (coordinator prepares the invented file first), Neon restore drill (before data that exists nowhere else).
7. **M5** and **M7** after M8 (M7: add a Cal task to the build plan; Isracard first). M6 gaps can be picked up alongside.
8. **M9** last.

## Unverified or uncertain items
- Close-out findings in 3.1 come from the interrupted thread; not re-checked here.
- "Bank Hapoalim template" follow-up in the night log: provider name not confirmed.
- Whether the owner wants M2/M3 exploratory sessions before closing.
- No status of the Render production service was checked (no access from here); F0 notes say it was deployed and signs in.

## Changelog
- 2026-12-17: First version (coordinator session-status file).
- 2026-12-20: Rewritten to the state of that day (M2-06, M2-07a, M3-02 active).
- 2026-12-21: Replaced by the full handoff (milestone status, exact stop points, open decisions, rules, resume order), at the owner's request.
- 2026-12-21: M2 and M3 marked closed by the close-out PR (exploratory sessions deferred to the owner's real-data checks after M8; M3 leftovers moved to Later).
