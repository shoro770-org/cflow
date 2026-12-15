# 0014 Environments and how deployment happens
Status: draft
Date: 2026-12-15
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
3. Production deploys only by a manual "Deploy to production" workflow that targets a specific `main` commit and requires the owner's approval (GitHub environment protection with a required reviewer, or, if the plan lacks it, a workflow only the owner is allowed to dispatch). Claude sessions cannot trigger or approve it.
4. The deploy builds the Docker image, runs database migrations as the release step (a pre-migration dump first when the migration rewrites data), starts the new version, checks `/health`, and rolls back to the previous image if the health check fails. Migrations are forward-only and written so the previous version still runs against the new schema (expand, then contract in a later release).
5. Rollback = redeploy the previous image; data-destructive migrations are avoided or paired with a restore plan.

Secrets: production values only in the host's secret settings; staging has its own unrelated values; CI has none of the production ones (ADR 0005). Configuration is read from environment variables, validated at startup (the server refuses to start with missing or malformed settings, printing names only).

Uptime: an external probe calls `/health` (returns no data) and emails the owner on failure.

## Why
Separating "merge" from "ship" gives the owner the control point without asking a non-engineer to run commands.

## Consequences
A staging service costs about 10 to 15 USD per month while it exists; it can be suspended between milestones. Zero-downtime deploys are not a goal (a few seconds of restart; open previews are lost, ADR 0006).
