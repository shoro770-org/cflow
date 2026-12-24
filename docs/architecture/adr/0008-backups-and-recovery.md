# 0008 Backups and recovery
Status: accepted
Date: 2026-12-16
Accepted: 2026-12-16 (owner answers relayed by the coordinator)
Owner: software architect
Amended by: ADR 0023 (the in-app copy holds one user's data; the whole-database copy is the backup job's; a deleted user stays in the monthly copies for up to 12 months, `operations/runbook.md` section 9)

Revised after owner feedback round 1 (free backup, free-first hosting). Replaces the 2026-12-15 text of this draft.

## Amendment 2026-12-20 (D-114): off-site backup deferred, temporary
Layers 2 (scheduled encrypted off-site copy) and 4 (pre-migration dump through layer 2) are **deferred** by the owner (D-114); the rest of this ADR is unchanged. For the first production deploys the release step may run without a backup when the environment flag `ALLOW_RELEASE_WITHOUT_BACKUP=true` is set (off by default; the release step logs a warning; without the flag production refuses to release without a backup). Meanwhile layers 1 (monthly manual download) and 3 (Neon 6-hour restore) apply. **Exit condition:** layer 2 must exist and a restore from an off-site copy must have passed before the first real file is imported; then the flag is removed. The restore-drill gate (D-050) is unchanged. Reversal cost: low (turn layer 2 on; the full-copy format does not change).

## Amendment 2026-12-24 (D-144): the off-site copy is made outside the web server
Layer 2 no longer runs as an endpoint of the web server. A separate process, started once a day by the host, reads the rows as `cflow_backup`, encrypts and uploads. The web server's process gets neither `BACKUP_DATABASE_URL` nor the storage key. Not built yet; it comes before the off-site backup is switched on (D-114, D-141). What it needs:
- **Code:** a command that runs the backup once and ends with an error when it fails (today only the route `/jobs/backup` calls `runBackup`); the route, its trigger token and the backup connection leave the server; the start command of the image drops the backup settings before the server starts, as it already does with `RELEASE_DATABASE_URL`; the daily workflow in GitHub is removed or only checks that a copy arrived; TC-BAK-001 follows.
- **Hosting:** one more service that runs the same image with the backup command on a schedule and holds the backup settings. A Render cron job costs at least 1 USD a month (Render's documentation, read 2026-12-24). The database address does not go to GitHub (ADR 0005).
- **Unchanged:** the format, the encryption to the owner's key, the banner in the application after 36 hours without a copy, and layer 4, which runs in the release step before the server starts.

## Context
NFR-BAK-01: automatic backups at least daily, documented and TESTED restore, the user can retrieve a full copy. On the free database (ADR 0002) the provider's own recovery is only a 6-hour window, so the independent backup is the real protection.

## Facts (read from the providers' pages on 2026-12-16)
- Neon Free: 6-hour instant restore window, 1 manual snapshot.
- Cloudflare R2 free tier: 10 GB-month storage, 1 million Class A and 10 million Class B operations per month, free egress to the Internet (standard storage only).
- Backblaze B2: "First 10GB storage is always free."
- GitHub Free: environments, environment secrets and required reviewers are NOT available for private repositories (they exist only for public ones); artifact storage 500 MB; compute allowance is a dollar amount ($12 per month on Free; Linux minutes cost $0.006 each).
- A cflow database is a few MB per year, so a year of daily backups is far below any of these caps.

## Decision
Four layers, all free:
1. **In-app full copy** (`backup.download`): authenticated action producing a ZIP of CSV files (exact money strings) plus a manifest, built in memory and streamed, never stored (Q-031). The owner downloads one monthly and after big imports; the app shows the age of the last download.
2. **Scheduled encrypted off-site copy produced by the app itself**: an endpoint `/api/jobs/backup`, callable only with a dedicated trigger token, builds the same export, encrypts it with `age` to the owner's PUBLIC key and uploads it to a free object-storage bucket (Cloudflare R2 or Backblaze B2, owner's choice) with a WRITE-ONLY key stored in the host's secret settings. Retention in the bucket: lifecycle rule keeps 30 daily and 12 monthly copies.
   - The trigger is a free scheduler (a GitHub Actions scheduled workflow, or any free cron pinger) that sends the trigger token once a day. The token can only start a backup; leaking it cannot read data. No database URL, no storage key and no decryption key is ever placed in GitHub, so the boundary of ADR 0005 holds even though private-repository environments are unavailable on the Free plan.
   - The trigger also wakes the sleeping free service; the run is a few seconds.
   - The job records only the result and size in the audit/log; failure shows a banner in the app on next login.
3. **Provider recovery**: Neon instant restore (6 hours on Free; up to 7 days on the paid Launch plan) for "I just broke something" cases.
4. **Pre-migration dump**: before any migration that rewrites or drops data, the release step creates a backup through layer 2.

Restore: runbook `docs/runbooks/restore.md` (created in task F-08): decrypt with the owner's private key, create an empty database, run the importer of the full-copy format (the same code that powers the drill). The restore DRILL into a throwaway Neon project is a hard gate: it must pass before any real file is uploaded, again at M9, and every 6 months. The drill checks row counts and a checksum of ledger, rules, categories, settings and audit.

Owner's answer (2026-12-16): Cloudflare R2 for the bucket, decryption private key on paper and in a password manager. Owner responsibilities (Q-028): create the age key pair (a small guided script), keep the private key on paper and in a password manager, and never put it on the host or in GitHub. Losing it makes off-site copies unreadable (R-018); the in-app downloads (unencrypted ZIP the owner stores on their own computer) remain as the second path.

## Why
It is free, needs no secret in a place Claude can modify, and uses one export format for backup, restore, drill, portability and the Later data export.

See also ADR 0022 (recovery targets RPO and RTO, backup after each import).

## Consequences
The full-copy format becomes a tested contract (`packages/contracts`), versioned by the manifest. A scheduler outage means no daily copy; the banner and the monthly manual download cover it. If the host moves to a paid always-on plan, layer 2 can move into a native cron job without changing the format.

## History
2026-12-15 text: nightly pg_dump to a second paid-tier provider (about 1 to 3 USD per month); replaced by the free design above.
2026-12-20: amendment for D-114 (off-site layers deferred, temporary).
