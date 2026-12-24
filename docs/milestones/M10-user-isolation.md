# M10 User isolation
Status: accepted
Date: 2026-12-22
Owner: software architect

Slice file ([D-102](../decisions/log.md)). Decisions: D-136 to D-149. Design: [ADR 0023](../architecture/adr/0023-user-isolation.md). It runs before M5 (D-137).

## Goal
Each user has a separate data set and the database itself refuses other users' rows. The existing data moves to one main user with every number unchanged. After this slice a friend would see nothing of anyone else. That is not yet a permission to invite one: the first invitation waits for the owner's own check (D-141, runbook section 5).

## Scope
In: database roles, owner on every row, the owner on every request, RLS with proof, operator and invitations, personal copy, delete and restore of one user, adding an account or card, the charity choice for new users, a cap on parallel file parsing.

Out (later): a button that lets a user delete all their own data (on the ideas list; this slice has only the operator's command), sharing a data set, open sign-up, more than one server, an import queue, templates as data. Bank templates stay in M7. Other items of the security research (off-site backup, incident plan, library upgrades) are not part of this slice; the runbook section 5 lists what is left before the first other person.

## Tasks
One pull request each, stacked in this order. Deploy to production only after M10-07 is merged: before it the full copy a user downloads still lists all users.

- [x] M10-01 Record the direction: goal, PRD, D-136 to D-139, ADR 0023, this file.
- [x] M10-02 Split the database roles; the tests run the app as `cflow_app`.
- [x] M10-03 Set the owner on every request (reads and commands); import locks include the owner. No visible change.
- [x] M10-04 Owner on every row, composite keys, RLS on, the move of the existing data to the named main user with a comparison inside the release, starter data for a new user. Two users on one data set end here: tests, cases and documents changed (TC-PRIV-010).
- [x] M10-05 Start-up check of the role, isolation tests over every route (RLS itself moved to M10-04, so no merge has owners without the policies).
- [x] M10-06 Operator and invitations; everyone else sees and manages only themselves.
- [x] M10-07 Personal copy, whole-database backup through the backup role, delete and restore of one user.
- [x] M10-08 Add an account or card, on the settings page and in place on the import screen. The proposal also listed the identifiers in the provider's files; the form does not ask for them, because no code reads them and they are digits of a real card.
- [x] M10-09 Charity tracking as a choice for new users. Off hides the menu entry, the page, the overview widget and the extra percentage; the ma'aser flag of a transaction or rule stays visible, so that nothing changes unseen.
- [x] M10-10 Cap on files parsed at once and on uploads per user.

The research listed the schema before the request wrapper; the order is swapped here so that each merge leaves a working `main`.

## Done criteria
- Two users with the same account key import the same file and each has all rows; neither sees, changes or counts anything of the other through any route.
- The move of invented existing data keeps every id, amount, category and approval: the release compares the row count and a hash of every row, and TC-PRIV-010 also compares the totals per category and month.
- A test fails when a ledger table has no owner policy, and when a read route runs without an owner.
- The runbook holds the owner's release steps.
- The M10 section of the [acceptance plan](../qa/acceptance-plan.md) holds.

## Outcome notes
Built 2026-12-22, PRs 177 to 186, stacked. The milestone closes when the owner has merged and released them.

What shipped: every item of the task list above.

What differs from the research document:
- Row-level security came with the owner column (M10-04) and not after it, so no merge has owners without the wall.
- The form that adds an account does not ask for the identifiers in the provider's files (M10-08).
- With charity tracking off, the ma'aser flag of transactions and rules stayed visible (M10-09). The owner decided later to hide it (D-149, PR 197).
- Deleting a user is an operator command; the button for the user is on the ideas list.

Found on the way and fixed: after signing out, the Back button could show the earlier page with its figures; a transaction history that failed to load said "no changes"; the release rehearsal in CI did not run each migration in one transaction; every screen was built once before the sign-in answer and again after it, which lost a file chosen in between (the cause of the unstable TC-E2E-002 and TC-E2E-003); a quick move to another screen could lose the language of the address (TC-E2E-007).

Found and left open:
- When the first call to Google's sign-in settings fails, the failure is kept until the server restarts (`OidcFlow.discover`), so nobody can sign in until then.
- The legacy sheet is read on the server's main thread. It now waits in the same line as other files.
- The items of the security and privacy research that this slice left out: off-site backup, incident plan, library upgrades, encryption of the downloaded copy. Masking the last four digits is not planned for now (D-146).

Lean-testing metrics at the close (`check-qa-cases.py`): 204 cases (E 33, I 141, M 9, U 21); 21 journeys (cap 30); P0 33% (guideline about 30%: the new P0 cases guard other users' data and the move of the existing data); no errors; W5 warnings are the known ones plus NFR-PRIV-01#1, cited by five cases at two levels. No firm criterion lost its coverage. The review checklist of `lean-testing.md` section 8 was run over the whole stack by the building session, not by the separate review agent; its one finding (two tests named TC-PRIV-002) is fixed.

Correction (review of 2026-12-22): five cases were written before the code; the others came with the pull request that needed them. TC-E2E-006 also failed once and passed on its retry (the category field of the work queue was not found); its cause is not known.

Not done: the mutation check and the pruning review of the milestone close, and the owner's exploratory session.

## Changelog
- 2026-12-22: Created (D-136 to D-139).
- 2026-12-24: The first invitation waits for the owner's check; decisions D-140 to D-149; wording of the comparison (review of M10).
