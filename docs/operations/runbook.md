# Operations runbook (deploy, rollback, sign-in set-up, gates)
Status: draft
Date: 2026-12-17
Owner: builder

How the owner deploys and rolls back, what the release step does, how to set up Google sign-in, and the gate record that must be filled before any real file is imported. Facts are linked: [ADR 0002](../architecture/adr/0002-hosting-and-deployment.md), [ADR 0014](../architecture/adr/0014-environments-and-deployment.md), [ADR 0004](../architecture/adr/0004-authentication-and-access-control.md), [ADR 0005](../architecture/adr/0005-secrets-and-unattended-bank-pull-boundary.md). No secret ever goes into this file or the repository.

## 1. What the owner enters (secrets and settings)
Only in the host's secret settings (Render), never in chat or the repository:

| Name | Meaning |
|------|---------|
| `DATABASE_URL` | connection string of the running server: the role `cflow_app`, which owns no table (section 7) |
| `RELEASE_DATABASE_URL` | connection string of the role that owns the tables (the original Neon role); used only by the release step, never by the server |
| `BACKUP_DATABASE_URL` | connection string of the role `cflow_backup`; only when the off-site backup is set up (D-114) |
| `PUBLIC_BASE_URL` | the exact public address of the app (host-provided address, D-061) |
| `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | Google OAuth client (section 4) |
| `BOOTSTRAP_EMAIL` | the first user's e-mail; also the owner's break-glass way in (ADR 0004) |
| `ALLOW_RELEASE_WITHOUT_BACKUP` | `true` while the off-site backup (R2 or B2, task F-08) is deferred; without it a production release refuses to start when the backup is not configured |

**Owner decision of 2026-12-20 (D-114):** the off-site backup is deferred to a later version. Until then the protection is the 6-hour Neon restore window plus a monthly manual full-copy download from the app (kept on the owner's own computer). The restore drill gate (section 5) still applies before the first real file; the drill can use such a downloaded copy. Remove the flag and configure the `BACKUP_*` settings when real data accumulates.

`NODE_ENV=production` makes cookies `Secure` (`__Host-` prefix), sends HSTS and redirects plain HTTP to HTTPS.

## 2. Deploy
1. Merge the pull request (the owner merges; merging deploys nothing).
2. Press the deploy button of the Render service (manual deploy of the latest `main`; auto-deploy must be OFF). NOT verified: the exact name of the Render setting; confirm it when the service is created. Fallback: a `production` branch that Render follows and only the owner moves.
3. The container command runs the **release step** and then the server: the pre-release backup (wired with task F-08; until the off-site backup exists, D-114 allows `ALLOW_RELEASE_WITHOUT_BACKUP=true`, which is off by default, logs a warning and skips only the backup; remove it before the first real file), all pending migrations in ONE transaction (a failure leaves the database as it was), control totals before and after (counts only; a change the release did not declare is reported and the process exits with an error so the new version does not start).
4. Check `/health` and the short acceptance checklist of the pull request.

## 3. Roll back
Redeploy the previous image from the Render dashboard (the free plan keeps the most recent previous deploys). Migrations are written expand-then-contract so the previous version still runs on the new schema. If data was damaged: restore from the pre-release backup (runbook of F-08) or, within 6 hours, Neon instant restore.

## 4. Google sign-in set-up (owner input, about 20 minutes)
1. Create a free Google Cloud project; create an OAuth client of type "Web application".
2. Authorized redirect URI: `<PUBLIC_BASE_URL>/api/auth/google/callback`, exactly.
3. Consent screen in **Testing** status; add the two household Google accounts as test users. Turn on 2-Step Verification or passkeys on both accounts.
4. Put the client ID and secret in the host's secret settings (section 1). Rotating them is a settings change only.
5. NOT verified in ADR 0004: whether a billing account is needed to create the client and the test-user cap; confirm at this step and note the answer here.

## 5. Gate record (before the first real file; NFR-HOST-01, D-050)
Filled by the owner or the coordinator; counts and dates only, no data.

| Gate | Recorded (date, result) |
|------|-------------------------|
| Restore drill passed (TC-BAK-002) | not yet; owner moved it to before the first real file (2026-12-20) |
| Hosting provider terms re-read (Render) | not yet; owner skipped it for now (2026-12-20) |
| Database provider terms re-read (Neon) | not yet; owner skipped it for now (2026-12-20) |
| Backup provider terms re-read (R2 or B2) | deferred (D-114): required before the first real file |
| Off-site backup exists and a restore from it passed; `ALLOW_RELEASE_WITHOUT_BACKUP` removed | not yet (D-114 exit condition) |

## 6. Setup status and what is left (2026-12-20)
Done by the owner in Render: the web service `cflow` (Docker, `main`, auto-deploy off), `DATABASE_URL` (Neon, direct connection, `?sslmode=require` only), `PUBLIC_BASE_URL`, `BOOTSTRAP_EMAIL`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `BACKUP_AGE_PUBLIC_KEY` (private key kept by the owner). The R2 bucket was deliberately not created (off-site backup deferred, D-114).

Left to bring the first deploy up:
1. Merge the pull request that adds `ALLOW_RELEASE_WITHOUT_BACKUP` (needs the owner's approval), then add `ALLOW_RELEASE_WITHOUT_BACKUP=true` in Render.
2. Google OAuth client: authorized redirect URI `<PUBLIC_BASE_URL>/api/auth/google/callback` exactly; consent screen in Testing status; the two household accounts as test users; 2-Step Verification on both.
3. Manual Deploy in Render; check `<PUBLIC_BASE_URL>/health` returns `ok`; sign in with Google as the owner.
4. Invite other users in the application (Settings, users): only the operator can, who is the main user of section 8 or the first user of a new installation. Each gets an empty data set of their own (D-136). Up to 10 active users; the setting `MAX_ACTIVE_USERS` changes that. The application sends no e-mail.

Left before the first real file (gates of section 5): restore drill from a copy downloaded in the app into a throwaway Neon project, and the provider terms re-read for Render and Neon with the dates recorded.

Deferred (a later version): the off-site encrypted backup (R2 or B2 bucket with a write-only key, `BACKUP_S3_*`, `BACKUP_TRIGGER_TOKEN`, the repository secrets `APP_URL` and `BACKUP_TRIGGER_TOKEN` for the daily workflow), then remove `ALLOW_RELEASE_WITHOUT_BACKUP`. Until then: a monthly manual full-copy download from the app, stored on the owner's computer.

## 7. Database roles (ADR 0023)
The server connects as a database role that owns nothing, so that the database can refuse it another user's rows. The release step creates the roles and sets their passwords from the settings; there is no SQL to type.

1. In Render, copy the current value of `DATABASE_URL` into a new setting `RELEASE_DATABASE_URL`.
2. Change `DATABASE_URL`: the same address, with the user name `cflow_app` and a new long random password (at least 20 characters, letters and digits only, made in the password manager). Everything after the `@` stays as it is.
3. Deploy. The release step migrates, then lets `cflow_app` sign in with that password; the server starts as `cflow_app`. With any role that could see every user's rows the new version refuses to start (`DATABASE_URL must sign in as cflow_app`) and the previous one keeps running.

To change the password later, change it in `DATABASE_URL` and deploy again.

Both connection strings should end with `?sslmode=verify-full` instead of `?sslmode=require`, so that the server also checks the identity of the database. NOT verified on Neon from here: if the deploy cannot connect, go back to `require` and tell the coordinator.

## 8. The release that gives the existing data an owner (M10-04, once)
Until this release every signed-in user worked on the same data. It moves all existing data to one main user. Nothing is deleted and nothing is guessed: without the settings below the release stops, the previous version keeps running and the database is unchanged.

Before:
1. Download a full copy in the application (Settings) and keep it. A copy from before this release does not restore into the new version; it restores only with the version that made it.
2. In Neon, note the current time: "Restore" can bring the database back to this moment (limited history on the free plan).
3. Do section 7 (database roles) first, if it is not done yet.
4. In Render, add `MAIN_USER_EMAIL`: the Google address with which the person who owns the existing data signs in.
5. If another user is active, add `OTHER_USERS`, one of:
   - `empty-ledger`: they keep their access and start with an empty data set of their own;
   - `deactivate`: they can no longer sign in and their sessions end. Nothing of theirs is deleted and the user can be invited again later.

Deploy. The release adds the owner, compares every existing row before and after inside the same database transaction (count and a hash over all columns of all nine tables) and rolls everything back when anything differs.

After:
1. Sign in as the main user and compare with what was there before: number of transactions, the totals of two months, the number of approved transactions, the charity balance.
2. Download a new full copy.
3. Remove `MAIN_USER_EMAIL` and `OTHER_USERS` from Render; they are not read again.

To go back: restore the Neon database to the noted time and redeploy the previous version.

| Message in the deploy log | Meaning |
|---|---|
| `MAIN_USER_EMAIL is required` or `names no active user` | step 4 is missing, or the address is not the one that signs in |
| `OTHER_USERS is required` | step 5 is missing |
| `the move changed the rows of ...` | the comparison found a difference; nothing was saved; send the message to the coordinator |

## 9. Delete or restore one user (operator commands)
Both run on a computer with the repository and `RELEASE_DATABASE_URL` set to the role that owns the tables; there is no button for them in the application. Each is one database transaction: it finishes completely or changes nothing. While it runs (seconds), other users wait. Take a Neon restore point (note the time) first.

The address in `RELEASE_DATABASE_URL` holds the most powerful password of the database. Paste it at a prompt, so that it stays out of the shell history, and close the window afterwards: `read -rs RELEASE_DATABASE_URL && export RELEASE_DATABASE_URL` (macOS, Linux) or `$env:RELEASE_DATABASE_URL = Read-Host` (PowerShell).

**Delete**
1. Remove the user in the application (Settings, users). That ends their sessions, so nothing is saved while they are deleted; the command refuses an active user.
2. `pnpm --filter @cflow/server owner -- delete <e-mail> --yes-delete-everything`. Removes the user and every row of their data set, the audit trail included. This cannot be undone without a copy. If another user's history names this user as the author of a change, an empty row stays, without name, e-mail or Google id. The operator cannot be deleted. If the command says that rows were saved during the deletion, run it again with the user id that it printed.
3. Write down the user id and the date that the command prints, outside the database (with the backup key, for example), and nothing else. Copies and backups made before still hold the data, and a restore of one brings the user back ([restore runbook](../runbooks/restore.md) step 3). Off-site backups are kept for up to 12 months ([ADR 0008](../architecture/adr/0008-backups-and-recovery.md)), so that is how long a deleted user's data can still exist there; copies kept by hand exist until someone deletes them. The note can go after that.

**Restore**
1. Invite the user again if needed, with the same e-mail address as in the copy. Someone who comes back with another Google address cannot be restored yet.
2. `pnpm --filter @cflow/server owner -- restore <e-mail> <file> [--identity-file <file>]`, with the user's own copy or a backup of the whole database. If the user has data now, the command changes nothing and prints the date of the copy and the number of rows now and in the copy.
3. If that is what you want, run it again with `--yes-replace`: everything the user has now, the audit trail included, is replaced by what is in the file. An entry in the user's trail and one in the operator's say so.

A copy that a user hands over is not proof of anything: whoever holds the file can change it, also the amounts and the name of who made a change. The restore keeps such a file inside that user's own data.

A message that starts with `failed:` holds no data of a user and can be passed on. `the application is busy` means that nothing was changed: run it again.

Removing a user in the application (Settings, users) only stops the sign-in and deletes nothing.

## Changelog
- 2026-12-17: First draft (builder, F-07).
- 2026-12-20: Owner decision to defer the off-site backup; flag `ALLOW_RELEASE_WITHOUT_BACKUP`; setup status (builder).
- 2026-12-20: First production deploy up: `/health` is ok and owner sign-in works; deferrals recorded (builder).
- 2026-12-22: Section 9: remove before deleting, note the deletion, confirm a restore that replaces data (review of M10-07).
- 2026-12-22: Section 9, delete or restore one user (M10-07).
- 2026-12-22: Section 8, the release that gives the existing data an owner (ADR 0023, M10-04).
- 2026-12-22: Database roles and their connection settings (ADR 0023, M10-02).
- 2026-12-20: Release without off-site backup allowed temporarily by flag; exit gate row (D-114).
