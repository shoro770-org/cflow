# Restore runbook (and the restore drill)
Status: draft
Date: 2026-12-17
Owner: builder

How to restore cflow from an off-site backup (the off-site backup is deferred, D-114; until it exists, restore from an in-app full copy or Neon instant restore) into a new, empty database. The same code (`restoreFullCopy`) runs the restore drill gate (D-050, [ADR 0008](../architecture/adr/0008-backups-and-recovery.md)). No private key, secret or real data appears here.

## What you need
- The encrypted backup object `cflow-<UTC timestamp>Z.zip.age` from the bucket (or a full-copy ZIP downloaded in the app).
- The owner's age identity file (the private key, kept on paper and in the owner's password manager; never on the host, in GitHub or in chat). Only needed for an `.age` file.
- A new, empty PostgreSQL database (a throwaway Neon project for a drill) and its connection string in `DATABASE_URL`.

## Steps
1. Create the empty database; set `DATABASE_URL` to it (placeholders only in this file; the owner enters the real value).
2. Run: `pnpm --filter @cflow/server restore -- <file> --identity-file <identity file>`. The command applies all migrations (one transaction), checks the manifest (format, checksums, row counts), refuses a database that already holds data, restores users and the audit trail, and prints the row counts per table.
3. Point the application's `DATABASE_URL` at the restored database and start it. The two household users sign in with Google as before (their identity keys were restored).
4. Compare the printed counts with the manifest counts of the backup (`manifest.json` inside the ZIP).

## Restore drill (gate before the first real file)
Run the steps above into a throwaway database, time them, record the result and the counts with `recordGate` (counts and result only; see `docs/operations/runbook.md` section 5), then delete the throwaway project. Repeat at M9 and every 6 months. Not yet done: the first drill with the real bucket and a throwaway Neon project needs the owner's accounts.

## Scope of the full copy
At milestone F0 the copy holds users and the audit trail. Ledger, rules, categories, settings and import history join the export registry (`apps/server/src/jobs/backup/export.ts`) with the milestone that creates them; adding a table without adding it to the registry is a defect the restore case TC-BAK-002 is extended to catch.

## Changelog
- 2026-12-20: Off-site backup deferred (D-114); this runbook becomes usable for off-site copies when layer 2 exists, which is required before the first real file.
- 2026-12-17: First draft (builder, F-08).
