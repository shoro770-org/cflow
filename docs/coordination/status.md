# Coordination status and handoff

Status: accepted
Date: 2026-12-22
Owner: coordinator

Live status of the project, written so a new agent can take over. **Only the coordinator edits this file** (sub-sessions report to the coordinator); this version was written by the M10 session at the coordinator's request. Rules: [guidelines/coordinator.md](../guidelines/coordinator.md) section 4.8.

Last updated: 2026-12-22, checked against GitHub (merged PRs, open PRs, branches). `main` is at `6979ea5` (PR 175). The M10 PRs 177 to 186 are open.

---

## 0. Where we are

- The stop of 2026-12-21 is over. On 2026-12-22 the owner asked to carry out the architecture proposal (many users, one data set each) and then to continue with M5 (D-136, D-137).
- **Active: M10 user isolation** ([milestone file](../milestones/M10-user-isolation.md), [ADR 0023](../architecture/adr/0023-user-isolation.md)). All ten PRs (177 to 186) are open, stacked in that order, and wait for the owner's approval (D-115). Nothing is deployed.
- **Next: M5** (effective date, charts, cash flow), in its own thread. The code it builds on is settled: branch from `claude/user-isolation-x3x03b-10-upload-cap`, or from `main` once the stack is merged.

## 1. Milestones

Order: F0, M1, M2, M3, M8, **M10**, then M5 and M7; M6 alongside; M4 branched off early (D-121, D-122, D-123, D-137).

| Milestone | Status | Merged PRs | Left |
|-----------|--------|-----------|------|
| F0 Foundation | Closed 2026-12-20 (with waivers) | 69-80, 83, 86 (harness 85, 87, 90, 121) | Owner: restore drill on Neon and the terms re-read, before data that exists nowhere else (D-116). Off-site backup deferred (D-114); the daily "Backup trigger" workflow fails on purpose until then. |
| M1 Ledger and dashboard | Closed 2026-12-20 | 88, 89, 92-97 | none |
| M2 Import one provider (Max) | Closed 2026-12-21 | 98-101, 105, 109, 116, 134, 136, 137, 140, 142-144, 146, 161 | Exploratory session (D-099) before the first real Max file. Check the Max template against a real file: its column labels are invented. |
| M3 Classification and approval | Closed 2026-12-21 | 119, 122, 123, 129-133, 135, 138, 139, 141, 147, 149-153, 156, 161 | Exploratory session (D-099). Leftovers are in section 3. |
| M4 Charity | Closed 2026-12-20 | 107, 108, 112, 113, 118, 120 | 60-minute exploratory session by the owner on an invented file, before real data (D-134). |
| M6 Management and settings | Closed with gaps 2026-12-20 | 103, 104, 110, 111, 114, 115, 117 | Gaps listed in the milestone file. |
| M8 Migration of 2026 | **Built** 2026-12-21, Outcome notes not written | 126, 128, 155, 162-172 | Close-out (Outcome notes, traceability) and the owner's real run in the app (D-116, D-123). |
| M10 User isolation | **In progress** 2026-12-22 | none yet; open: 177-186 | Owner: approval, merge in order, release (runbook sections 7 and 8). |
| M5 Effective date, charts, cash flow | Not started | none | Can start on top of the M10 branches (D-137). |
| M7 Remaining providers | Not started | none | Isracard first (D-121), then Discount, Poalei Agudat Israel, Cal. The build plan has no task for Cal: add one. |
| M9 Hardening | Not started | none | M9-01..M9-05. |

Other merged work since the last update: docs hold translation keys instead of Hebrew (PR 160, D-135), a not-found page (PR 174), idea 17 (PR 175). PR 157 was folded into PR 160.

## 2. Waiting for the owner

1. Approval of the M10 PRs, in the order of the milestone file.
2. The M10 production release ([runbook](../operations/runbook.md)): a full copy first, the database roles, the main user, and what happens to the second user (D-138).
3. Before data that exists nowhere else: the restore drill on Neon (D-116, D-131), the M4 session (D-134), the terms re-read.
4. Later: the off-site backup (D-114), then remove `ALLOW_RELEASE_WITHOUT_BACKUP`.

Production deploys are always the owner's (Render, manual).

## 3. Leftovers, moved to Later

- Rules and categories: restore of a previous value and history panels (the server side exists, PR 152).
- Work queue: shortcuts help, "classify similar" after a new rule, recent chips, big-queue banner, "approve the month" on an empty queue, bulk undo.
- Approval: key A, who and when approved, a link from skipped rows to the queue, "approve the month" in the overview.
- Re-apply: the dialog screen and its error strings.
- "Show transactions" after an import opens the current month, so imported rows are often hidden.

## 4. Rules a new agent must know

Read `CLAUDE.md`, `docs/README.md`, `docs/CONVENTIONS.md` and the guide of your role. The ones that stop work most often:

- English only in the repository; chat with the owner in Hebrew. Run `scripts/check-english-only.py`; on a finding stop and show the owner.
- A PR that touches AUTH, RULES or HARNESS starts with `## Critical topics` and waits for the owner (D-115, D-117). The owner's short reply in the thread is the approval.
- No real data in any session, fixture or doc (D-116).
- Before committing code: `pnpm run check` and `python3 -I scripts/check-secrets.py`.
- Parallel PRs collide on `apps/server/src/http/app.ts`, `he.json`/`en.json`, `docs/architecture/overview.md` and `scripts/select-tests/automated-cases.txt`. Give one thread ownership of each.
- The account has a 5-hour usage limit that can stop a session mid-work: keep tasks small and notes current.
- From M10-04 on, every new ledger table needs `owner_id`, an owner policy and a place in the export registry, and every read route runs through the owner wrapper.

## Changelog
- 2026-12-17: First version (coordinator session-status file).
- 2026-12-20: Rewritten to the state of that day.
- 2026-12-21: Replaced by the full handoff at the owner's request; M2 and M3 marked closed.
- 2026-12-22: Rewritten: work restarted, M8 built, M10 active before M5 (D-136, D-137). The detailed stop points of 2026-12-21 were removed (they are in git history).
