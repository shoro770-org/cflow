# 0008 Backups and recovery
Status: draft
Date: 2026-12-15
Owner: software architect

## Context
NFR-BAK-01: automatic backups at least daily, documented and TESTED restore, the user can retrieve a full copy of their data.

## Decision
Three layers:
1. Provider backups: managed Postgres automatic daily snapshots with point-in-time recovery where the plan offers it (ADR 0002).
2. Independent encrypted off-platform copy: a scheduled job (platform cron) runs `pg_dump` nightly through a read-only database role, encrypts it with `age` using the owner's PUBLIC key (the private key is held by the owner offline, never by the platform or Claude), and uploads it with write-only credentials to object storage at a different provider in the EU. Retention: 30 daily, 12 monthly. The job logs sizes and result only.
3. In-app full copy: an authenticated action `backup.download` produces a ZIP of CSV files (one per table) plus a JSON manifest (schema version, row counts). It satisfies "retrieve a full copy" and doubles as a portability export; it is produced in memory and streamed, not stored (Q-031).

Recovery: a written runbook (`docs/runbooks/restore.md`, created in the foundation task) covers restoring the managed snapshot and restoring an age-encrypted dump into a fresh database. A restore drill into a throwaway database is run before real data is loaded (M2 gate), at M9 and then every 6 months; the drill checks row counts and the checksum of the ledger, rules, categories and settings. Before every migration that rewrites data an extra dump is taken.

Owner responsibilities: keep the age private key safe (paper copy plus password manager); losing it makes the off-platform copies unreadable (R-018). Q-028.

## Why
Provider backups protect against our mistakes only if the provider is healthy; a second provider with an encrypted copy protects against account loss and vendor failure.

## Consequences
About 1 to 3 USD per month extra. The restore drill is part of the definition of done for M9.
