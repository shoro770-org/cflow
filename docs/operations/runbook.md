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
| `BACKUP_DATABASE_URL` | connection string of the role `cflow_backup`. **Leave it empty for now:** the backup job still runs inside the server, which would then hold a login that reads every user's rows. The owner decided that the job moves to a process of its own first (D-144) |
| `PUBLIC_BASE_URL` | the exact public address of the app (host-provided address, D-061) |
| `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | Google OAuth client (section 4) |
| `BOOTSTRAP_EMAIL` | the first user's e-mail in a new installation. Works only while there is no active operator, and then makes this user the operator (ADR 0004). Remove it after the first sign-in |
| `MAX_ACTIVE_USERS` | how many users may be active at once; empty or absent means 10 |
| `ALLOW_RELEASE_WITHOUT_BACKUP` | `true` while the off-site backup (R2 or B2, task F-08) is deferred; without it a production release refuses to start when the backup is not configured |

**Owner decision of 2026-12-20 (D-114):** the off-site backup is deferred to a later version. Until then the protection is the 6-hour Neon restore window plus a monthly manual full-copy download from the app (kept on the owner's own computer). Since M10 that download holds only the data of the user who downloads it, so it protects everyone only while the owner is the only user (D-141). The restore drill gate (section 5) still applies before the first real file; the drill can use such a downloaded copy. Remove the flag and configure the `BACKUP_*` settings when real data accumulates.

`NODE_ENV=production` makes cookies `Secure` (`__Host-` prefix), sends HSTS and redirects plain HTTP to HTTPS.

## 2. Deploy
1. Merge the pull request (the owner merges; merging deploys nothing).
2. Press the deploy button of the Render service (manual deploy of the latest `main`; auto-deploy must be OFF). NOT verified: the exact name of the Render setting; confirm it when the service is created. Fallback: a `production` branch that Render follows and only the owner moves.
3. The container command runs the **release step** and then the server. The release step first checks the connection settings and stops on a wrong one before it touches anything. Then: the pre-release backup (wired with task F-08; until the off-site backup exists, D-114 allows `ALLOW_RELEASE_WITHOUT_BACKUP=true`, which is off by default, logs a warning and skips only the backup; remove it before the first real file), and ONE database transaction with all pending migrations, the control totals before and after (counts only; a change that the release did not declare stops it) and the logins of the database roles. If anything in it fails, the database is as it was, the log ends with `Release stopped: ...` and the previous version keeps running.
4. Check `/health` and the short acceptance checklist of the pull request.

To see beforehand what a release would do: on a computer with the repository, the same settings as in Render and Node, run `pnpm --filter @cflow/server release -- --dry-run`. It does all the steps except the backup, prints the row count of each table before and after, and undoes everything. It holds the tables for the seconds that it runs.

## 3. Roll back
**To a version from before the database roles or before the owner of the data (M10-02, M10-04), redeploying alone is not a way back: follow "To go back" in section 8.** On the new database that version cannot sign anybody in or save, and it would show every user's data to everybody.

Between later versions: redeploy the previous image from the Render dashboard (the free plan keeps the most recent previous deploys). Migrations are written expand-then-contract so the previous version still runs on the new schema; the pull request says so when one is not. If data was damaged: restore from the pre-release backup (runbook of F-08) or, within 6 hours, Neon instant restore.

## 4. Google sign-in set-up (owner input, about 20 minutes)
1. Create a free Google Cloud project; create an OAuth client of type "Web application".
2. Authorized redirect URI: `<PUBLIC_BASE_URL>/api/auth/google/callback`, exactly.
3. Consent screen in **Testing** status; add as a test user the Google account of the owner, and later of every person before they are invited: in this status Google may refuse an account that is not on its list (NOT tried; check it at the first invitation). Turn on 2-Step Verification or passkeys on the operator's account, and ask every person to do the same in their own Google account before you invite them (D-148). It is done once, in Google; cflow cannot check it.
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

### Before the first other person (NFR-HOST-01, D-141)
Nobody except the owner is invited before the owner has gone through this list and written the go-ahead in its last row. The application does not check this: the operator can invite from the day M10 is released.

| Item | Recorded (date, result) |
|------|-------------------------|
| M10 is released and checked (section 8) | not yet |
| Off-site backup runs every day, outside the web server (D-144), and `ALLOW_RELEASE_WITHOUT_BACKUP` is removed | not yet; the separate process is not built |
| A restore drill from an off-site copy passed on Neon, with the time it took ([restore runbook](../runbooks/restore.md)) | not yet |
| One-page incident plan: how to cut access, which secrets to replace, whom to tell and how fast | not written |
| A lawyer's check of holding other people's financial data, and the user statement that people accept (D-140) | not yet |
| The person has said that 2-Step Verification is on in their Google account (D-148). Ask again for every later invitation, not only the first | not yet |
| **The owner's go-ahead** | not given |

Also left from the security research of 2026-12-22, for the owner to weigh in the same check: 2-Step Verification on every account that runs the service (Google, GitHub, Render, Neon, the backup storage), the certificate check of the database connection (`sslmode=verify-full`, section 7), library upgrades and required checks on `main`.

## 6. Setup status and what is left (2026-12-20)
Done by the owner in Render: the web service `cflow` (Docker, `main`, auto-deploy off), `DATABASE_URL` (Neon, direct connection, `?sslmode=require` only), `PUBLIC_BASE_URL`, `BOOTSTRAP_EMAIL`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `BACKUP_AGE_PUBLIC_KEY` (private key kept by the owner). The R2 bucket was deliberately not created (off-site backup deferred, D-114).

Left to bring the first deploy up:
1. Merge the pull request that adds `ALLOW_RELEASE_WITHOUT_BACKUP` (needs the owner's approval), then add `ALLOW_RELEASE_WITHOUT_BACKUP=true` in Render.
2. Google OAuth client: authorized redirect URI `<PUBLIC_BASE_URL>/api/auth/google/callback` exactly; consent screen in Testing status; the owner's account as test user; 2-Step Verification on it (section 4).
3. Manual Deploy in Render; check `<PUBLIC_BASE_URL>/health` returns `ok`; sign in with Google as the owner.
4. Later, and only after the owner's go-ahead (section 5, D-141), invite other users in the application (Settings, users), after they have turned on 2-Step Verification (D-148) and after adding their address as a test user (section 4): only the operator can, who is the main user of section 8 or the first user of a new installation. Each gets an empty data set of their own (D-136). Up to 10 active users; the setting `MAX_ACTIVE_USERS` changes that. The application sends no e-mail.

Left before the first real file (gates of section 5): restore drill from a copy downloaded in the app into a throwaway Neon project, and the provider terms re-read for Render and Neon with the dates recorded.

Deferred (a later version): the off-site encrypted backup (R2 or B2 bucket with a write-only key, `BACKUP_S3_*`, `BACKUP_TRIGGER_TOKEN`, the repository secrets `APP_URL` and `BACKUP_TRIGGER_TOKEN` for the daily workflow), then remove `ALLOW_RELEASE_WITHOUT_BACKUP`. Before it is switched on, the job moves to a process of its own (D-144, ADR 0008). Until then: a monthly manual full-copy download from the app, stored on the owner's computer. It holds only the data of the user who downloads it, so it is enough only while there is one user.

## 7. Database roles (ADR 0023)
The server connects as a database role that owns nothing, so that the database can refuse it another user's rows. The release step creates the roles and sets their passwords from the settings; there is no SQL to type.

Do not create `cflow_app` or `cflow_backup` in the Neon console: a role made there can get around the separation of the users, and the release then stops.

1. In Render, copy the current value of `DATABASE_URL` into a new setting `RELEASE_DATABASE_URL`.
2. Change `DATABASE_URL`: the same address, with the user name `cflow_app` and a new long random password (at least 20 characters, letters and digits only, made in the password manager). Everything after the `@` stays as it is.
3. Deploy. The release step migrates, then lets `cflow_app` sign in with that password; the server starts as `cflow_app`. The release checks both settings before it changes anything, and the server checks its role again at every start: only `cflow_app`, without extra rights, may serve.

To change the password later, change it in `DATABASE_URL` and deploy again. The new password counts from the end of the release step; if that deploy then fails, the running version cannot open new connections until you put the old password back in `DATABASE_URL` and deploy again.

| Message in the deploy log | Meaning |
|---|---|
| `Invalid configuration: DATABASE_URL` (or another name) | the value cannot be read: often a character such as `/`, `#`, `%` or `@` in the password; use letters and digits only |
| `DATABASE_URL must sign in as cflow_app` | step 2 is missing, or the user name is spelled differently; anything after a colon says what is wrong with the role |
| `RELEASE_DATABASE_URL is required` or `must sign in as the owner of the tables` | step 1 is missing, or the two settings are swapped |
| `... must name the same database` | the part after the `@` differs between the settings |
| `The password of cflow_app needs at least 20 characters` | step 2 |
| `The database role cflow_app has too many rights` | the role was made or changed by hand; send the message to the coordinator |

Both connection strings should end with `?sslmode=verify-full` instead of `?sslmode=require`, so that the server also checks the identity of the database. NOT verified on Neon from here: if the deploy cannot connect, go back to `require` and tell the coordinator.

## 8. The release that gives the existing data an owner (M10-04, once)
Until this release every signed-in user worked on the same data. It moves all existing data to one main user. The release itself deletes nothing and guesses nothing: without the settings below the release stops, the previous version keeps running and the database is unchanged.

Before:
1. In Render, note the commit of the deploy that is live now: it is the version to go back to. In the application, write down the number of transactions, the totals of two months, the number of approved transactions and the charity balance.
2. From here until the check under "After" nobody uses the application. The previous version keeps answering until the new one is up, and in the last seconds it can neither sign anybody in nor save.
3. Download a full copy in the application (Settings) and keep it. A copy from before this release does not restore into the new version; it restores only with the version that made it.
4. In Neon, note the current time: "Restore" can bring the database back to this moment (limited history on the free plan).
5. Do section 7 (database roles) first, if it is not done yet.
6. In Render, add `MAIN_USER_EMAIL`: the Google address with which the person who owns the existing data signs in.
7. If another user is active, add `OTHER_USERS`. For the second current user the owner decided: `deactivate` now, delete after the check (D-143, "After" step 3). The two values:
   - `deactivate`: they can no longer sign in and their sessions end. Nothing of theirs is deleted and the user can be invited again later;
   - `empty-ledger`: they keep their access and start with an empty data set of their own.

Deploy. The release adds the owner, compares every existing row before and after inside the same database transaction (count and a hash over all columns of all nine tables) and rolls everything back when anything differs. The log then lists the row count of each table before and after (`release_rows_before`, `release_rows_after`). With `deactivate`, `audit_entry` grows by one for each user; with `empty-ledger`, `category`, `rule` and `setting` grow by the starter rows of each user; `setting` also grows by two for each user (the charity choice, and whether all income counts).

After:
1. Sign in as the main user and compare with what you wrote down in step 1.
2. Download a new full copy.
3. Delete the second user (D-143), only when step 1 agrees: run the delete command of section 9 with their e-mail address. The release has already removed them, so the command accepts it. It cannot be undone. The shared data stays with the main user, and the output must say so: `rows` is 0 for every table, because everything already belongs to the main user. If a number is not 0, the user had a data set of their own and it is gone: compare with step 1 at once and use the Neon restore point of section 9 if something is missing.
4. Compare once more with step 1, and look at the history of a transaction that the second user changed: it says "Deleted user".
5. Remove `MAIN_USER_EMAIL` and `OTHER_USERS` from Render; they are not read again.
6. Copies made before step 3 still name the second user, and the one of "Before" step 3 holds their address. Delete those that are no longer needed, once the new version has proved itself.
7. Once on a real phone: sign out, press back, and see that no figure appears. The test browser cannot show this case.

To go back (within the restore window of Neon, 6 hours on the free plan). Everything entered after the noted time is lost, and a second user who was deleted is back. Do the steps in this order:
1. In Neon, restore the database to the time noted in step 4.
2. In Render, put the value of `RELEASE_DATABASE_URL` back into `DATABASE_URL` and delete `RELEASE_DATABASE_URL`. If Render asks, save without deploying yet. The previous version knows only `DATABASE_URL` and needs the role that owns the tables; `cflow_app` does not exist in the restored database.
3. Redeploy the commit noted in step 1, sign in and compare with the numbers of step 1.

This order is rehearsed with invented data in the production-like CI job, with a copy of the database in place of the Neon restore. Neon and Render themselves were not tried.

| Message in the deploy log | Meaning |
|---|---|
| `MAIN_USER_EMAIL is required` or `names no active user` | step 6 is missing, or the address is not the one that signs in |
| `OTHER_USERS is required` | step 7 is missing |
| `Invalid configuration: MAIN_USER_EMAIL` or `OTHER_USERS` | the value is not an e-mail address, or not one of the two words of step 7 |
| `canceling statement due to lock timeout` | someone was using the application; nothing was saved; deploy again when nobody is |
| `The release changed the number of rows of ...` | the control totals differ; nothing was saved; send the message to the coordinator |
| `the move changed the rows of ...` | the comparison found a difference; nothing was saved; send the message to the coordinator |

## 9. Delete or restore one user (operator commands)
Both run on a computer with the repository and `RELEASE_DATABASE_URL` set to the role that owns the tables; there is no button for them in the application. Each is one database transaction: it finishes completely or changes nothing. While it runs (seconds), other users wait. Take a Neon restore point (note the time) first.

The address in `RELEASE_DATABASE_URL` holds the most powerful password of the database. Paste it at a prompt, so that it stays out of the shell history, and close the window afterwards: `read -rs RELEASE_DATABASE_URL && export RELEASE_DATABASE_URL` (macOS, Linux) or `$env:RELEASE_DATABASE_URL = Read-Host` (PowerShell).

**Delete**
1. Remove the user in the application (Settings, users). That ends their sessions, so nothing is saved while they are deleted; the command refuses an active user.
2. `pnpm --filter @cflow/server owner -- delete <e-mail> --yes-delete-everything`. Removes the user and every row of their data set, the audit trail included. This cannot be undone without a copy. If another user's history names this user as the author of a change, an empty row stays, without name, e-mail or Google id. The operator cannot be deleted. If the command says that rows were saved during the deletion, run it again with the user id that it printed.
3. Write down the user id and the date that the command prints, outside the database (with the backup key, for example), and nothing else. Copies and backups made before still hold the data, and a restore of one brings the user back ([restore runbook](../runbooks/restore.md) step 3). Off-site backups are kept for up to 12 months ([ADR 0008](../architecture/adr/0008-backups-and-recovery.md)), so that is how long a deleted user's data can still exist there; copies kept by hand exist until someone deletes them. The note can go after that.

**Restore**
1. Invite the user again if needed, with the same e-mail address as in the copy. For someone who comes back with another Google address, see section 10.
2. `pnpm --filter @cflow/server owner -- restore <e-mail> <file> [--identity-file <file>]`, with the user's own copy or a backup of the whole database. If the user has data now, the command changes nothing and prints the date of the copy and the number of rows now and in the copy.
3. If that is what you want, run it again with `--yes-replace`: everything the user has now, the audit trail included, is replaced by what is in the file. An entry in the user's trail and one in the operator's say so.

A copy that a user hands over is not proof of anything: whoever holds the file can change it, also the amounts and the name of who made a change. The restore keeps such a file inside that user's own data.

A message that starts with `failed:` holds no data of a user and can be passed on. `the application is busy` means that nothing was changed: run it again.

Removing a user in the application (Settings, users) only stops the sign-in and deletes nothing.

## 10. A lost or changed Google account, and another operator
Everybody keeps their data; only the way in changes. The commands run like those of section 9 (repository, `RELEASE_DATABASE_URL`).

| What happened | What to do |
|---|---|
| Someone has a new Google account with the SAME address | In the application, Settings, users: **Reset sign-in**. For 24 hours whoever signs in with that address gets this person's data, so first make sure the address is still theirs. After 24 hours it closes; reset again. |
| Someone has a new address | `pnpm --filter @cflow/server user -- change-address <old e-mail> <new e-mail>`. Their sessions end; they sign in with the new address within 24 hours. Do not invite the new address: that opens an empty data set. |
| They were already invited at the new address | Remove that user in the application and delete it (section 9) if it holds nothing worth keeping, then change the address as above. |
| The operator's own Google account is new | The same command with the operator's own address, also when only the account changed and the address did not (write it twice). The application does not let operators reset themselves. |
| A removed person comes back | Same address: add them again in the application, their data is still there. New address: change the address first, then add them at the new one. |
| A deleted person is restored, with a new address | Restore at the address that the copy holds (section 9), then change the address. |
| Someone else should be the operator | `pnpm --filter @cflow/server user -- hand-over <e-mail>`. They must have signed in before. The previous operator stays an ordinary user with their own data. |
| There is no active operator at all | In Render set `BOOTSTRAP_EMAIL` to the Google address of the person who should manage the users, deploy, sign in, remove the setting and deploy again. |

An invitation counts for the address exactly as Google knows it: if an invited person is refused, compare the spelling with the address in their Google account.

## 11. When someone is told to wait with a file
The server limits how many files one person sends in ten minutes, and reads one file at a time for everybody (numbers: [ADR 0022](../architecture/adr/0022-recovery-targets-and-sign-in-parameters.md)). The screen says why a file was refused and when to try again; nobody has to do anything, and other users are not affected. The counters are in the memory of the server, so a deploy or a restart clears them, together with files that wait in a preview.

## Changelog
- 2026-12-17: First draft (builder, F-07).
- 2026-12-20: Owner decision to defer the off-site backup; flag `ALLOW_RELEASE_WITHOUT_BACKUP`; setup status (builder).
- 2026-12-20: First production deploy up: `/health` is ok and owner sign-in works; deferrals recorded (builder).
- 2026-12-22: Settings are checked before a release changes anything; one transaction for the whole release; dry run; the full way back to a version from before M10 (sections 1, 2, 3, 7, 8).
- 2026-12-22: Section 9: remove before deleting, note the deletion, confirm a restore that replaces data (review of M10-07).
- 2026-12-22: Section 9, delete or restore one user (M10-07).
- 2026-12-23: Section 10, a lost or changed Google account and another operator; `BOOTSTRAP_EMAIL` only while there is no operator.
- 2026-12-22: Section 8, the release that gives the existing data an owner (ADR 0023, M10-04).
- 2026-12-22: Database roles and their connection settings (ADR 0023, M10-02).
- 2026-12-20: Release without off-site backup allowed temporarily by flag; exit gate row (D-114).
- 2026-12-24: One look on a real phone after the release (section 8); a changed Google address (section 9 points to section 10).
- 2026-12-24: 2-Step Verification of every invited person (sections 4, 5 and 6, D-148).
- 2026-12-24: The list before the first other person (section 5, D-141); the second current user is deleted after the release (section 8, D-143); the backup login stays off the server (sections 1 and 6, D-144); the manual copy covers one user; test users (section 4); upload limits (section 11).
