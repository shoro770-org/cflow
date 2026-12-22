# 0014 Environments and how deployment happens
Status: accepted
Date: 2026-12-16
Accepted: 2026-12-16 (owner, relayed by the coordinator)
Owner: software architect
Amended by: D-097 (production-like job only on relevant PRs and in FULL)
Amended by: D-094 ("FULL run (three engines)" now means FULL on Chrome, desktop and mobile viewport)

Revised after owner decisions D-060 (no separate staging copy in V1) and D-061 (no custom domain in V1), and after the discovery that GitHub Free private repositories have no environments, required reviewers or branch protection (read 2026-12-16). Corrected 2026-12-18: the repository is public, where branch protection and required checks are available on GitHub Free (see the platform fact below). Replaces the 2026-12-15 text of this draft.

## Context
Production holds the only real data. The owner decided there is no staging copy in V1 (D-060): releases are verified by the automated tests and the owner's acceptance steps. The host-provided web address is used (D-061, ADR 0002). Every change is a branch and a pull request merged only with the owner's approval.

Platform fact (GitHub docs, read 2026-12-16; repository visibility checked 2026-12-18): protected branches, required status checks and required reviews are available for private repositories only on paid plans (Pro, Team, Enterprise). This repository is public, so rulesets and required checks are available on GitHub Free and can enforce "FULL green" and "branch up to date" on `main`; until the owner enables them the rules below are procedural, backed by what the host deploys. If the repository becomes private they stay procedural. A merge queue needs an organization-owned repository.

## Decision

### Environments
| Environment | Purpose | Data | Who sees it |
|-------------|---------|------|-------------|
| Local | development with `docker compose` Postgres | synthetic seed only | the builder session |
| CI | ephemeral, every push and PR; includes a "production-like" job (below) | synthetic seed | automation; screenshots and videos of key flows are attached to the PR for the owner (kept 3 days) |
| Production | the real service (Render Free web service + Neon Free Postgres, Frankfurt, host-provided address) | real household data | the two users |

There is no staging. Free Neon projects are used only for restore drills (throwaway, deleted afterwards).

### How risky changes are tested without staging
1. **Production-like CI job** (D-097: on pull requests that touch schema, migrations, the query layer, import, the Dockerfile or dependencies, and always in the FULL run before merge): builds the exact production Docker image, starts it against a throwaway PostgreSQL of the same major version, applies migrations starting from the PREVIOUS release's schema filled with the synthetic seed (migration rehearsal), runs the smoke and selected end-to-end tests (full set before merge, ADR 0020), the performance check (NFR-PERF-01, reference ledger and file; this replaces "measured in staging" of Q-049) and the log-residue scan.
2. **Owner preview without a running copy**: the PR carries the bot comment (ADR 0020) and screenshots/videos produced by the end-to-end run on synthetic data, so the owner sees new screens before merging.
3. **Data-rewriting or money-affecting releases** (migrations that rewrite or drop data, import, migration, charity arithmetic) additionally need: a dry run that prints the row counts and undoes everything (`release -- --dry-run`), a backup taken immediately before release (ADR 0008) and the control-total check below.
4. **Control-total check**: the release step counts the rows of every ledger table before and after the migrations, inside the same database transaction, and logs the counts (never amounts or text). A difference that the release did not declare undoes the whole transaction, so there is nothing to roll back. A migration that rewrites rows compares their content itself (0010: a hash over every column).
5. **Restore drill gate** (D-050, ADR 0008): passes before the first real file; repeated at M9 and every 6 months.

### Release flow
1. Builder pushes a branch; CI runs lint, type-check, unit, integration, build, production-like job, smoke and selected tests, secret scan, docs check.
2. Builder marks the PR ready for the owner: FULL run (Chrome, desktop and mobile viewport, D-094). The bot comment states the selected and FULL results. Until a ruleset on `main` requires the checks, the rule is procedural: the owner merges only when the comment shows green (ADR 0020).
3. The owner approves and merges. Merging changes only `main`; it deploys nothing.
4. **Production deploys only when the owner presses the deploy button** (Render manual deploy of the latest `main` commit, with the service's auto-deploy switched OFF). I could not verify the exact Render setting name in this research (the docs page returned 403 the second time); task F-07 confirms it. If the setting does not exist, the fallback is a `production` branch that Render follows and that only the owner moves in the GitHub web page (a procedural rule, not a technical lock).
5. The deploy builds the image, takes the pre-release backup, runs migrations as the release step, starts the new version, checks `/health` and the control totals, and keeps the previous image.
6. The owner runs the short **acceptance checklist** that the PR lists (for example: sign in, open the dashboard, compare the control total shown on the status page, try the changed feature with one safe action). Read-only checks first.
7. **Rollback**: redeploy the previous image (the free Render plan keeps the two most recent previous deploys, read 2026-12-16); migrations are written expand-then-contract so the previous version still runs against the new schema (an exception is named in the runbook with its own way back, as for M10-02 and M10-04); if data was damaged, restore from the pre-release backup (ADR 0008) or, within 6 hours, Neon instant restore.

### Secrets and configuration
Production values only in the hosts' secret settings; CI has none of them; GitHub holds only the harmless backup trigger token (ADR 0005, 0008). Configuration comes from environment variables validated at startup (names only in errors).

### Uptime
An external probe calls `/health` (returns no data) and emails the owner on failure.

## Why
Without a copy of the application, safety comes from a production-like automated rehearsal, a backup before every release, a control check after it, a fast rollback and small releases, at no cost.

## Consequences
- The owner's own acceptance after each release happens in production; the checklist keeps it read-only first. Anything that fails the control totals or the checklist is rolled back the same day.
- Cold starts and free-tier limits are not rehearsed anywhere; they are watched in production (R-022).
- The owner presses the deploy button after each release and merges only on green. Both are PROCESS rules until the owner enables a ruleset on `main` (available because the repository is public); on a private GitHub Free repository neither "owner-only merge" nor "FULL green before merge" could be technically enforced; the deploy button is the only technical control today.
- A staging copy can be reconsidered later (D-060); the pipeline above stays valid.

## Critical question (owner)
Is it acceptable that production deploys only when the owner presses the deploy button (about one minute per release), with a short acceptance checklist, instead of deploying automatically on merge? Owner's answer (2026-12-16): yes (Q-071).

## History
2026-12-15 text and its 2026-12-16 first revision assumed a free staging copy and GitHub environment gates; withdrawn by D-060 and by the GitHub Free limits.
2026-12-18: platform fact corrected (the repository is public; branch protection and required checks are available).
- 2026-12-22: Control totals and role logins inside the migration transaction; the production-like job also rehearses the way back.
- 2026-12-17: Body aligned with D-094 (Chrome only) and D-097 (production-like job runs on risky changes and in FULL).
