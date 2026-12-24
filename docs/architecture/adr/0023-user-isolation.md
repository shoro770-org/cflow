# 0023 User isolation: one database, an owner on every row, row-level security
Status: accepted
Date: 2026-12-22
Accepted: 2026-12-22 (owner, D-136)
Owner: software architect
Amends: ADR 0004 (identical rights of two household users, two-account allow-list), ADR 0008 (the in-app full copy), ADR 0009 (who may delete an audit entry), ADR 0013 (scope of the uniqueness of a transaction id)

## Context
D-136: every user has their own data set and nobody sees another user's data. Until now the ledger had no owner: nine tables (`account`, `category`, `rule`, `setting`, `import_batch`, `transaction`, `audit_entry`, `migration_check`, `migration_acceptance`) were read and changed by every signed-in user, several keys were unique across the whole database, and a transaction id holds no user, so the same charge of two users with the same account key would get the same id and the second one would be dropped as a duplicate.

One person runs the service, the data of one user is small (thousands of rows a year), and sharing a data set by e-mail is a likely later feature.

## Options considered
| | Database per user | Schema per user | Shared tables, owner id only | Shared tables, owner id and RLS |
|---|---|---|---|---|
| Isolation | strongest | strong | every query must be right | strong when the application's role is set up correctly |
| Change to queries | almost none | small | every query | small: set the owner once per request |
| New user | create and migrate a database | create and migrate a schema | insert starter rows | insert starter rows |
| Schema change | once per user | once per user | once | once |
| Restore or delete one user | easy | moderate | needs a per-owner tool | needs a per-owner tool |
| Sharing a data set | hard, crosses databases | awkward | one permissions table | one permissions table |

## Decision
Shared tables, an owner on every ledger row, and PostgreSQL row-level security (RLS).

1. **Owner = user.** The nine ledger tables have `owner_id uuid NOT NULL` pointing at `app_user`. Its default is the owner of the current database transaction, so an insert that forgets it gets the right owner or fails.
2. **Keys and foreign keys include the owner.** The transaction key is `(owner_id, id)`; the id formula stays v1 (ADR 0013) and nothing is re-keyed. Account key, reserved category, active category name, setting key and rule position are unique per owner. References between ledger tables are composite `(owner_id, ...)`, because PostgreSQL checks foreign keys without RLS.
3. **The owner is set once per request.** The session decides whose data is open (`ownerId`, today always the signed-in user; later a data set shared with them). A browser never supplies an owner id that is trusted. Every read and every command runs in one database transaction that first sets `cflow.owner_id` for that transaction only, which is also what a pooled connection needs.
4. **RLS on all nine tables**, with a policy for the application's role that compares `owner_id` with `cflow.owner_id`. With no owner set, no row is visible. The view `category_resolved` runs with the caller's rights (`security_invoker`), because a view otherwise applies its owner's policies.
5. **Three database roles.** The release role owns the tables and runs migrations and restores. `cflow_app` owns nothing, cannot bypass RLS and cannot change or delete an audit entry; the server connects as this role and refuses to start in production as a role that would skip the policies. Of a user it changes only the sign-in binding, the shown name and whether they are active; it cannot make an operator, except through the emergency setting while there is none (ADR 0004). `cflow_backup` reads all owners and is used only by the backup job.
6. **The tests use the application's role.** Two users with the same account key import the same file, then one calls every route with the other's ids. Another test fails when a table with `owner_id` has no policy.
7. **What stays common:** the provider list, the file templates and the identity profile (it feeds the transaction id). Backup runs, gate records and the migration log belong to the whole system.
8. **Operator.** One role above `member`: invites, removes and resets users. It gives no access to another user's ledger.

### Moving the existing data
One migration gives all existing ledger rows to the main user named in the release settings and changes no id, amount, category or approval. It adds the column with that user's id as a constant default and then replaces the default, so no update trigger fires and the append-only audit trail and the approval guard stay on. The release compares, inside the same transaction, the row count of every ledger table and a hash over all its columns except the new owner, before and after; any difference rolls everything back. Equal hashes mean equal totals, so no separate sum is taken.

### Sharing later
Add `ledger_share(owner_id, grantee_user_id, role, created_at, revoked_at)` and let step 3 choose the shared owner when a share exists. A viewer's transaction is opened read-only. The audit entry already holds both the owner and who acted. If one user ever needs two data sets, a `ledger` table can reuse the owner ids; no ledger row changes.

## Why
It needs the least change to the queries, one missed filter returns nothing instead of another person's bank rows, one release migrates everybody, and sharing is one table. The design was tried on a throwaway PostgreSQL 16 with invented data before this decision: two owners held the same transaction id, each saw only their own row, a request with no owner saw none, and one user's full ledger query among 200 users of 3,000 rows took about 20 ms.

## Consequences
- The production database needs one more connection setting (`RELEASE_DATABASE_URL`) and a password for `cflow_app` (`operations/runbook.md`).
- Roles created in the Neon console can bypass RLS, so `cflow_app` is created by SQL (the migration), and a release stops when the role has more rights than it should.
- The backup job still runs inside the web server, so with `BACKUP_DATABASE_URL` set there a flaw that reads the server's environment would reach every owner's rows. The owner decided for a separate process (D-144, ADR 0008); until it is built the setting stays empty.
- PostgreSQL 15 or later is required (`security_invoker`, `ON DELETE SET NULL (column)`).
- A full copy from before this change does not restore into the new schema; take a new copy right after the release.
- Restoring or deleting one user needs its own tool, because the whole-database restore needs an empty database. Deleting erases the user's audit trail too (D-142).
- Every new ledger table needs `owner_id`, a policy and a place in the export registry; the test of point 6 enforces the policy.
- Uploads waiting in memory, sign-in attempts and rate limits still live in the memory of one server (unchanged).
