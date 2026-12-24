# Restore runbook (and the restore drill)
Status: draft
Date: 2026-12-17
Owner: builder

How to restore cflow from an off-site backup (the off-site backup is deferred, D-114; until it exists, restore from an in-app full copy or Neon instant restore) into a new, empty database. The same code (`restoreFullCopy`) runs the restore drill gate (D-050, [ADR 0008](../architecture/adr/0008-backups-and-recovery.md)). No private key, secret or real data appears here.

## What you need
- The encrypted backup object `cflow-<UTC timestamp>Z.zip.age` from the bucket (or a full-copy ZIP downloaded in the app).
- The owner's age identity file (the private key, kept on paper and in the owner's password manager; never on the host, in GitHub or in chat). Only needed for an `.age` file.
- A new, empty PostgreSQL database (a throwaway Neon project for a drill) and its connection string in `RELEASE_DATABASE_URL` (the role that will own the tables, ADR 0023).

## Steps
1. Create the empty database; set `RELEASE_DATABASE_URL` to it (placeholders only in this file; the owner enters the real value).
2. Run: `pnpm --filter @cflow/server restore -- <file> --identity-file <identity file>`. The command says what the file holds and refuses a copy of ONE user unless you add `--one-user`, because everyone else is missing from it. It applies all migrations (one transaction), checks the manifest (format version 3, checksums, columns, row counts), refuses a database that holds any user, ledger row or audit entry, replaces the providers that the migrations seed with the copy's rows, restores every table of the copy in one database transaction, and prints the row counts per table.
3. Delete again the users who were deleted after the backup was made (the list of the operations runbook section 9), before the application runs on this database: `pnpm --filter @cflow/server owner -- delete <user id> --yes-delete-everything --not-in-use`.
4. Point the application's `DATABASE_URL` (role `cflow_app`) and `RELEASE_DATABASE_URL` at the restored database and deploy (operations runbook section 7). The users sign in with Google as before (their identity keys were restored).
5. Compare the printed counts with the manifest counts of the backup (`manifest.json` inside the ZIP).

## Restore drill (gate before the first real file)
Run the steps above into a throwaway database, time them, record the result and the counts with `recordGate` (counts and result only; see `docs/operations/runbook.md` section 5), then delete the throwaway project. Repeat at M9 and every 6 months. Not yet done: the first drill with the real bucket and a throwaway Neon project needs the owner's accounts.

## Scope of the full copy
There are two kinds with the same format. The copy a user downloads holds that user's data only (and other people only as the name of whoever made a change in it, without e-mail or Google id); the encrypted backup of the backup job holds everyone. Both restore with the command above, a one-user copy with `--one-user`; bringing back one user into a running database is in the operations runbook section 9. With several users, the operator's own download is therefore not a backup of the others: after a loss without an off-site backup, restore the operator's copy with `--one-user`, invite each user again and restore each from their own copy (operations runbook section 9).

The copy (format version 3) holds, with the owner of every ledger row, every table with data: users, providers, accounts, categories, import history, rules, transactions, settings, gate records and the audit trail. Not in it: sessions, backup runs and the migration log, and never any uploaded file (files are not stored, TC-IMP-050). The registry is `EXPORT_TABLES` in `apps/server/src/jobs/backup/export.ts`; the restore drill TC-BAK-002 fails when a table or column is neither in the registry nor in `NOT_EXPORTED`, and compares a populated database with its restored copy table by table. A copy of version 1 or 2 has no owner per row (it is from before M10) and is not restored by this version (next section): take a new copy right after the release that adds the owner.

During the restore transaction only, the guard triggers that check a change (categories, rules, transactions) are switched off, because they would refuse history that was valid when written, for example a row that still points at a category cancelled later; constraints and foreign keys stay on, the guards are back on when the transaction ends, and the restore checks that every data set has its reserved categories. This needs the database user that owns the tables, which is the user that ran the migrations in step 2. Accepted by the owner (D-131). It was checked by hand on PostgreSQL 16 with a table owner that is not a superuser, not yet on Neon; the owner's drill into a throwaway Neon project (D-116) confirms it there and must pass before the app holds data that exists nowhere else.

## A copy from before the owner (format version 1 or 2)
The version of the application that made the copy restores it, and the release that adds the owner then moves it, as it moved the live data. Tried with invented data on PostgreSQL 16 (300 transactions, a table owner that is not a superuser): the same rows, amounts and categories; not tried on Neon.

1. Create an empty database and set `DATABASE_URL` to the role that owns it (the old version knows no other setting).
2. Check out the commit that made the copy: `git checkout <commit>`, the one that Render shows as deployed when the copy was downloaded. For a copy of version 2 from just before that release, `c550451` or any later commit without migration `0010_owner.sql` does the same. Then `pnpm install --frozen-lockfile` and `pnpm --filter @cflow/server restore -- <file>`.
3. Check out the current version, `pnpm install --frozen-lockfile`, and run its release on that database with the settings of the operations runbook section 8 (`RELEASE_DATABASE_URL`, `DATABASE_URL` with the role `cflow_app`, `MAIN_USER_EMAIL`, `OTHER_USERS`): `pnpm --filter @cflow/server release`.
4. Continue with step 3 of the steps above.

The backup that a release takes before it migrates is the same case: it holds the schema of the previous version, in the format of that version, and that version restores it.

## Changelog
- 2026-12-22: one-user copies need a flag, users deleted since are deleted again, and the way back for a copy of format version 1 or 2 (review of M10).
- 2026-12-22: format version 3, every ledger row with its owner (ADR 0023, M10-04).
- 2026-12-21: Guard triggers off during the restore transaction only, accepted (D-131); the Neon drill is the owner's.
- 2026-12-21: the copy holds the whole ledger (format version 2); restore replaces seeded rows; the drill compares every table.
- 2026-12-20: Off-site backup deferred (D-114); this runbook becomes usable for off-site copies when layer 2 exists, which is required before the first real file.
- 2026-12-17: First draft (builder, F-08).
