# 0014 Environments and how deployment happens
Status: draft
Date: 2026-12-16
Owner: software architect

## Decision
| Environment | Purpose | Data | Who sees it |
|-------------|---------|------|-------------|
| Local | development with `docker compose` Postgres | synthetic seed only | the builder session |
| CI | ephemeral, every push and PR | synthetic seed | automation |
| Staging | clickable preview for the owner and builders, deploys from `main` automatically | synthetic seed only, never real data | owner, builders; started only when needed (recommended, Q-026) |
| Production | the real service | real household data | the two users |

Flow:
1. A builder pushes a branch; CI runs lint, typecheck, unit, integration, build, E2E on three engines, secret scan, docs check.
2. Merge to `main` (CI green) deploys automatically to staging.
3. Production deploys only from a commit that the owner approved: every change reaches `main` through a pull request that the owner approves, and nobody merges without that approval (project workflow rule). Production is a separate service that follows a protected `production` branch; moving that branch to a tested `main` commit is done by the owner in the GitHub web page (a fast-forward button on a small release pull request). GitHub environments and required reviewers are NOT available for private repositories on the Free plan (read 2026-12-16), so the control point is the owner's approval of the release pull request and branch protection, not an environment gate. Claude sessions cannot approve or merge.
4. The deploy builds the Docker image, runs database migrations as the release step (a pre-migration dump first when the migration rewrites data), starts the new version, checks `/health`, and rolls back to the previous image if the health check fails. Migrations are forward-only and written so the previous version still runs against the new schema (expand, then contract in a later release).
5. Rollback = redeploy the previous image; data-destructive migrations are avoided or paired with a restore plan.

Secrets: production values only in the host's secret settings; staging has its own unrelated values; CI has none of the production ones; GitHub holds only the harmless backup trigger token (ADR 0005, 0008). Hosting is free-first (ADR 0002): both staging and production run on free tiers; the production release step also runs a pre-migration backup. Configuration is read from environment variables, validated at startup (the server refuses to start with missing or malformed settings, printing names only).

Uptime: an external probe calls `/health` (returns no data) and emails the owner on failure.

## Why
Separating "merge" from "ship" gives the owner the control point without asking a non-engineer to run commands.

## Consequences
On the free-first hosting plan staging costs nothing; on the paid fallback it costs a few dollars and can be suspended between milestones. Zero-downtime deploys are not a goal (a few seconds of restart; open previews are lost, ADR 0006).
