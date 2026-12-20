Status: accepted
Date: 2026-12-20
Owner: coordinator

# Coordination status

Live status of the work the coordinator is running, so a new or compacted coordinator session can continue from the same point without reading old conversations. **Only the coordinator edits this file** (sub-sessions report to the coordinator, never write here). Keep every line short: a few words per task. Rules: [guidelines/coordinator.md](../guidelines/coordinator.md) section 4.8.

Status values: `planned`, `in progress`, `waiting for owner`, `blocked`, `in review` (PR open), `done`.

Last updated by the coordinator: 2026-12-20

## Active tasks

| ID | Task (few words) | Role / session | Branch / PR | Status | Next step / note |
|----|------------------|----------------|-------------|--------|------------------|
| T-004 | F0 close, then start M1 | coordinator | n/a | waiting for owner | needs the owner items below |

## Waiting for owner

- Hebrew string and baseline screenshot review
- Render/Neon and Google OAuth setup (guide delivered; runbook section 6 after #83)
- Break-glass BOOTSTRAP_EMAIL decision
- Discount export sample

## Merge order (dependent PRs)

- none (#84 then #83 merged 2026-12-20)

## Done (keep the last ~10; delete older lines)

| ID | Task | Role / session | Result (PR or file) | Date |
|----|------|----------------|---------------------|------|
| T-002 | D-114: off-site backup deferred | Architect | #84 merged | 2026-12-20 |
| T-003 | F-07: release without off-site backup (flag), setup status | Builder | #83 merged | 2026-12-20 |

## Changelog
- 2026-12-20: Repo moved to shoro770-org/cflow; #61-#80 merged; active rows for #83/#84; owner items listed.
- 2026-12-17: First version (coordinator session-status file).
