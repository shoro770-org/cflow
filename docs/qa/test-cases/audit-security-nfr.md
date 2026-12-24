# Test cases: audit, security, privacy, extensibility, AI-readiness, performance, backup, platform

Status: draft
Date: 2026-12-15
Owner: QA lead

Test users: `owner` and `spouse` with separate credentials. Security cases are technology-neutral (they test behavior at the HTTP/UI boundary and in storage); the Architect's mechanisms (ADR 0004, 0006, 0008, 0009) are verified through them.

## Audit trail (TC-AUD)

Consolidated from 14 to 4 case IDs (D-091): one registry-driven test over the action registry replaces the per-action cases (lean-testing-research.md section 3.1).

**TC-AUD-014** Every action of the registry leaves one correct audit entry  
Pri: P0 | Level: I | Req: NFR-AUD-01, NFR-AUD-01#1, NFR-AUD-01#2, NFR-AUD-01#3, NFR-AUD-01#4, NFR-EXT-01#2, FR-DATE-07, FR-CAT-05#11, FR-CAT-02#4, D-077 | Data: DS-CORE; two allow-listed identities (simulated)  
Anchor: NFR-AUD-01, D-077 (registry test).  
New failure: a kind of change leaves no entry, the wrong actor, or no previous value.  
Steps: for each mutating action of the action registry (TC-EXT-001) perform one change: classification, flag, note, effective date, approval and unapproval, clear manual mark, re-apply, a rule, a category (cancel, replacement change, reactivation, rename, re-parent, delete), a template, a setting including the extra percentage and the language, an opening balance, an account nickname, import commit and undo, sign-in, sign-out, adding and removing an allow-listed user; all by the user whose data set it is; on C02 twice (Groceries -> Eating out -> Pharmacy). Sign-in and sign-out also as `spouse`.  
Expect: each change leaves exactly one entry with actor, time, entity, previous and new values where a value exists, and the reason when given (empty stored as empty); bulk operations leave one entry per affected row plus one summary entry linked by an operation id; nothing is audited that does not change; the C02 history shows Groceries -> Eating out, then Eating out -> Pharmacy, with the user; the actor is always the real user (an import's classification is attributed to the importing user, never "system" or empty); the extra-percentage entry holds both percentages; sign-in and user-management entries hold actor and action but no e-mail address or token in log text (TC-AUTH-002). A registry action without an audit expectation fails the test.

**TC-AUD-004** The trail cannot be edited or deleted and holds no file data  
Pri: P1 | Level: I | Req: NFR-AUD-01#2, NFR-AUD-01#5, NFR-AUD-01, FR-IMP-11#3 | Data: canary file  
Anchor: NFR-AUD-01#5, FR-IMP-11#3.  
New failure: an entry can be changed or removed, or a file name or content reaches the trail.  
Expect: no UI or API edits or deletes entries; a direct update or delete as the application's own data-access identity is refused by the data layer; after the undo of a batch the entries of its removed transactions still exist; a scan of all entries after imports, undo and cancellation finds no file-name or file-content canary.

**TC-AUD-009** Every entity has a history in order  
Pri: P1 | Level: I | Req: FR-HIS-01#1, FR-HIS-01#2, NFR-AUD-01#1, D-077 | Data: DS-CORE (C02); 30 generated entries  
Anchor: FR-HIS-01#1.  
New failure: a history misses a change or shows them out of order.  
Steps: as `owner` on C02: change the category with a reason, the flag 0 -> 1, the note "check", the effective date, approve, unapprove. Read the history of C02, and of a rule, a category, a template, the extra percentage, an opening balance and an account.  
Expect: C02 shows six entries in time order with who, when, action, previous value, new value and the reason (only the first has one); classification, flag, notes, effective date and approval are covered and nothing else appears; each other item has a history with the same columns and its own changes. Sorting and filtering every history column is part of the column-registry test (TC-XC-001). When the history cannot be loaded, the screen says so; it never shows "no changes". The next transaction that is opened shows nothing of the one before. A change by a deleted user is shown as such, never with a stand-in address.

**TC-AUD-011** Restoring a previous value  
Pri: P1 | Level: I | Req: FR-HIS-02#1, FR-HIS-02#2, FR-HIS-02#3, FR-APR-06#1, FR-APR-06#3, FR-APR-01#4, FR-CAT-05, D-077 | Data: DS-CORE (C02 after TC-AUD-009 without the approval; C27 approved after one earlier category change); DS-APR P1 (approved, previously Unclassified); C02 changed Groceries -> Eating out and Groceries then cancelled with replacement (TC-CAT-010)  
Anchor: FR-HIS-02, D-077.  
New failure: a restore changes another field, rewrites history, unclassifies an approved row, or revives a cancelled category.  
Expect:

| Row | Action | Expect |
|---|---|---|
| a | restore C02's earlier category Groceries, then flag 0 | only that field changes; a new entry is appended (action "restore", previous Eating out, new Groceries, actor, time); older entries unchanged; a restore to the current value does nothing and writes nothing |
| b | restore the earlier category and note of the approved C27 | allowed; C27 stays approved; each writes an entry |
| c | restore "Unclassified" on the approved P1 | refused with the message to unapprove first; nothing changes (TC-APR-015) |
| d | restore the cancelled Groceries on C02 | refused, the category is cancelled; nothing changes, no entry; a non-category restore is unaffected; after reactivation (TC-CAT-017) the restore succeeds |

## Security and privacy (TC-SEC, TC-PRIV)

**TC-PRIV-001** Unauthenticated requests return no data  
Pri: P0 | Level: I | Req: NFR-PRIV-01#1, NFR-AUTH-01#3, D-051 | Data: DS-CORE, route inventory  
Anchor: NFR-PRIV-01#1, NFR-AUTH-01#3.  
New failure: a route returns data without a valid session.  
Steps: with no session, request every page URL and every data endpoint listed in the route inventory (generated from the application's own registry plus a crawl); with an expired session; with a tampered session token.  
Expect: no transaction, category, rule, setting, amount or description is returned in any response body, header or error text; pages redirect to login; endpoints answer 401/403 without data; static assets contain no data; the schema and logs hold no password or password-hash field for the V1 sign-in path (the specified fallback is not built, D-051).

**TC-PRIV-002** Only invited users get in, and each gets their own data set  
Pri: P1 | Level: I | Req: NFR-PRIV-01#1 | Data: DS-CORE  
Anchor: NFR-PRIV-01#1, D-136.  
New failure: a person who was not invited can reach data, or an invited user sees data that is not theirs.  
Expect: there is no sign-up, no public sharing, no guest access; an account can exist only by an operator's invitation or the bootstrap setting; that setting makes its user the operator (new, a member or removed) only while there is no active operator, with an audit entry, and does nothing otherwise, also for another Google account with the same address; a deactivated user loses access at once (existing session rejected). The owner sees DS-CORE; the spouse, who has their own empty data set, sees none of it.

**TC-PRIV-006** Two users with the same account key import the same file  
Pri: P1 | Level: I | Req: NFR-PRIV-01#2, FR-IMP-12 | Data: one invented Cal-style file (imp-cal-a, 8 rows), users `owner` and `spouse`, both with the account key `card-a`  
Anchor: NFR-PRIV-01#2, ADR 0023 decision 2, D-136.  
New failure: the second user's rows are dropped as duplicates of the first user's, because the ids are equal.  
Steps: both users import the file at the same time; the owner then writes a note and sets the ma'aser flag on one row; the spouse imports the file again and then undoes their own import.  
Expect: each user has every row of the file with the same transaction ids; the spouse's second import adds 0 and reports every row as a duplicate; every row of the owner is untouched by the spouse's import and undo.

**TC-PRIV-007** No route gives or changes another user's data (registry test over the route inventory)  
Pri: P0 | Level: I | Req: NFR-PRIV-01#2, NFR-EXT-01#3 | Data: two users with different invented ledgers; the names, texts, amounts, settings and dates of the owner appear only there; one transaction id that both have  
Anchor: NFR-PRIV-01#2, D-136.  
New failure: a new or forgotten route reads or changes rows without the owner, or gives a sum, a count, a setting or a date of another user.  
Steps: as the other user, call every read of the inventory while the owner has no data yet and again when they have; then every change; with the owner's ids wherever a route takes an id (path, query or body), and where it takes two, also the user's own item together with the owner's id.  
Rows: a member tries on the operator's data; the operator tries on a member's data.  
Expect: every read gives the same answer with the owner's data as without it (only the request id, the upload token and the user's own earlier downloads are left out), and gives the owner another answer than the user, except the provider templates, which are the same for everyone; every refusal has its own code and changes no row of either user; an allowed change leaves every row of the owner as it was, and its answer holds no name, text, amount or id of theirs. A route of the inventory that the test does not know fails the test. Not tried, each with its reason in the test: signing in and out, the health check, the backup trigger, and the user list (TC-AUTH-007).

**TC-PRIV-008** The database refuses other owners' rows to the application  
Pri: P0 | Level: I | Req: NFR-PRIV-01#3 | Data: two users with invented rows in every ledger table  
Anchor: NFR-PRIV-01#3, ADR 0023 decisions 1, 2, 4 and 5.  
New failure: a query without a filter returns another user's rows, or a new ledger table, view or function is added that skips the policies.  
Expect: as the application's database role, `SELECT *` on every ledger table and view returns only the rows of the owner that is set, and none with no owner set; a new row for another owner is refused by the policy of every ledger table, and a row never changes its owner; every reference between two ledger tables (read from the catalogue) refuses a row of another owner, also for the role that owns the tables; every table with `owner_id`, partitioned ones included, has row-level security on and the same two policies; every view uses the rights of its caller, and there is no materialized view, foreign table or function with its owner's rights that the application can use; the application's role owns no table, cannot bypass row-level security and has no right to change or delete an audit entry; outside local development the server refuses to start as a role that skips the policies.

**TC-PRIV-009** The open data set ends with its request  
Pri: P1 | Level: I | Req: NFR-PRIV-01#3 | Data: two users, a connection pool of one connection  
Anchor: NFR-PRIV-01#3, ADR 0023 decision 3.  
New failure: a pooled connection keeps the owner of the previous request, so the next request reads that user's data.  
Expect: a read and a command each see the owner of their own session, and are refused without a session; when someone acts on the data of another owner, the data is the owner's and the audit entry names the one who acted; opening a data set without an owner, or taking its lock while none is open, is an error; two queries of one read see the same rows although another connection commits between them; after a read, a failed read, a command and a failed command, the same connection has no owner; a read cannot write; an import of one user does not wait for the lock of another user's import of the same provider, and a second import of the same user does.

**TC-PRIV-010** The existing data moves to the named main user and no value changes  
Pri: P0 | Level: I | Req: NFR-PRIV-01#2 | Data: a shared invented ledger of two users in the schema before owners: three rows in two months (420.50; 99999999.99; 0.01), one approved by the second user, one in a category cancelled later, a rule, an account with an opening balance, a batch, audit entries  
Anchor: ADR 0023 "Moving the existing data", D-136, D-137, R-001.  
New failure: the release that adds the owner changes, drops or hands to the wrong user an existing row, or guesses whose data it is.  

| Row | Release settings | Expect |
|---|---|---|
| a | no main user | the release stops; schema and every row as before |
| b | a main user who is not an active user | the same |
| c | a main user, nothing about the other active user | the same |
| d | a move that changes one value of one row (a broken copy of the migration) | the comparison inside the release finds it and everything is rolled back |
| e | main user, other users `empty-ledger` | every row of all nine tables belongs to the main user and is otherwise identical (ids, amounts, categories, approvals, who approved, history); per category and month the totals are Grocery 2026-01 420.50, Grocery 2026-02 99999999.99, Kiosk 2026-02 0.01; the other user keeps access and has starter rows only (6 categories, 2 rules, 5 settings besides the two of the charity choice); charity tracking (migration 0012) is on for the main user, with the stored extra percentage and only their own marks, and asked for the other one, with 0 and all income counting; the guards are on; a second release asks for nothing |
| f | main user, other users `deactivate` | the release succeeds; the same rows for the main user; the other user is inactive and their sessions ended; one `user.remove` entry says so and is the only added history row; nothing is deleted |
| g | the operator step (migration 0011) alone, on a database that already has owners: no main user; an unknown one; one active user and no setting | refused; refused with "names no active user"; that user is the operator |

**TC-PRIV-003** No financial data to third parties  
Pri: P0 | Level: I | Req: NFR-PRIV-01, NFR-AI-01#3 | Data: full end-to-end run  
Anchor: NFR-PRIV-01, NFR-AI-01#3.  
New failure: data leaves to a third-party host.  
Steps: during a complete scenario (login, import, classify, dashboard, charity, undo, backup) record all outbound network connections of the server and the browser (page requests to other origins).  
Expect: only the application's own origin and the declared infrastructure hosts appear (an allow-list in the architecture overview); the page loads no third-party scripts, fonts, analytics or error-reporting beacons carrying data; no request body to any other host contains transaction data.

**TC-SEC-001** No shared static secret  
Pri: P1 | Level: I | Req: NFR-SEC-01#1 | Data: repository, built client bundle, container image  
Anchor: NFR-SEC-01#1.  
New failure: a shared static secret exists in source, history, bundle or image.  
Steps: run a secret scanner over the repository history, the built client bundle and the deployable image; review the access-control design.  
Expect: no hardcoded token, shared password, API key or key material in source, history, bundle or image; access is by per-user credentials; no endpoint accepts a fixed shared token.

**TC-SEC-002** Credentials are rotatable  
Pri: P1 | Level: I | Req: NFR-SEC-01#1 | Data: two users  
Anchor: NFR-SEC-01#1.  
New failure: a credential cannot be rotated without a code change.  
Steps: change `owner`'s password; reset `spouse`'s credentials; rotate a system secret (documented procedure).  
Expect: after a change the old password fails and existing sessions of that user end (documented); rotation of a system secret needs no code change or rebuild beyond configuration; the application starts and works after rotation.

**TC-SEC-003** No credential reachable by AI, in repo, logs, prompts, docs  
Pri: P1 | Level: I | Req: NFR-SEC-02#1 | Data: repository, docs, logs, CI configuration, session tooling  
Anchor: NFR-SEC-02#1.  
New failure: a credential is readable by a session, a log or a document.  
Expect: scans of the repository, docs, logs of a full test run, CI configuration and the files readable by builder sessions find no bank/card credentials and no system credentials; V1 stores no bank credentials at all (search the schema and settings for any credential-like field: none); a review note is recorded (checked item of the M9 security review).

**TC-SEC-005** Formula and markup content is inert  
Pri: P1 | Level: I | Req: NFR-SEC-03#1, FR-RUL-05#4, FR-RUL-11 | Data: file whose description is `=HYPERLINK("x","y")`, `=1+1`, `<script>x</script>`, `<img src=x onerror=x>`, `'); DROP TABLE x;--`  
Anchor: NFR-SEC-03#1, FR-RUL-05#4.  
New failure: a formula or markup in data is executed.  
Expect: the text is stored and displayed literally in every view (escaped); notes of 10,000 characters and reasons with markup are stored literally within the documented length (or refused with a message) and never executed; no script runs; no formula is evaluated in the application; in any later file output (data copy) a leading `=`, `+`, `-` or `@` is neutralized or documented; filters and search with the same strings behave as plain text and return correct results.

**TC-SEC-006** Login throttling, session expiry, logout [engineering check beyond NFR-AUTH-01#4-6, which TC-AUTH-004 to TC-AUTH-006 test against the D-069 values; D-067]  
Pri: P1 | Level: I | Req: NFR-PRIV-01, NFR-SEC-01 | Data: -  
Anchor: NFR-PRIV-01, NFR-SEC-01.  
New failure: sign-in is not throttled or sign-out does not end the session.  
Expect: repeated failed logins are throttled or locked per the documented policy without revealing whether the user exists, and whoever comes back at the stated time is let in; idle sessions expire after the documented time; logout invalidates the session server-side (the old session token no longer works); session cookies are not readable by scripts and are sent only over secure connections. [policy not in the PRD: QR-14]

**TC-SEC-007** Transport and headers [engineering check beyond NFR-AUTH-01#6, which TC-AUTH-006 tests; D-067]  
Pri: P1 | Level: I | Req: NFR-PRIV-01 | Data: production-like CI job (production image, throwaway database); production checked read-only by the owner  
Anchor: NFR-PRIV-01.  
New failure: transport security headers are missing.  
Expect: plain HTTP redirects to HTTPS or is refused; HSTS and the standard security headers present; pages and data answers carry `Cache-Control: no-store`; no mixed content; TLS configuration passes a standard scan at the documented grade. [QR-14]

**TC-SEC-008** Cross-site request protection [NOT AN ACCEPTANCE CRITERION IN V1: D-067; ADR 0022 parameters of D-069 are design guidance, run as engineering checks]  
Pri: P1 | Level: I | Req: NFR-PRIV-01 | Data: -  
Anchor: NFR-PRIV-01.  
New failure: a state-changing request is accepted from a foreign origin.  
Expect: a state-changing request without the anti-forgery proof (or from a foreign origin) is rejected; GET requests never change data.

**TC-SEC-011** Uploads are counted per user and files are read one at a time  
Pri: P1 | Level: I | Req: NFR-SEC-03#4 | Data: two users with a Cal account each; an invented one-row file; a fake clock  
Anchor: NFR-SEC-03#4, ADR 0022.  
New failure: one user, or a few at once, use up the server's memory and nobody can work; or one user's limit blocks another.  
Steps: as `owner` upload an import file, a template sample and 28 broken requests, ten seconds apart; upload a 31st through each of the three ways; as `spouse` upload; come back one second before the stated time, then exactly at it. Send every request that takes a file (the list is compared with the routes of the application) with no uploads left, with no room in the line, and while another file is read. Send two files at the same moment from two users, then from one user; close the browser while a file waits; send a file that never arrives. Read files directly with a failing one, a slow one, one whose sender leaves and a line that is too long. Show each refusal on the import, template and migration screens.  
Expect: the 31st is refused with `too_many_uploads` and the seconds until the oldest is 10 minutes old, other pages still answer, `spouse` is not affected, and `owner` is refused a second early and let in at the stated time; every route has the count and the line, and a route for large bodies without them fails registration; two users' files are both read, one after the other; a file with no room to wait gets `busy`, a second file of the same user `previous_upload`, and nothing is kept; a closed or stalled connection gives its place back; never two files are read together; the line goes on, in order, after a failure, a wait that ran out and a sender who left; each screen names the reason and when to try again, never earlier than the server says, and shows a sentence for a code it does not know.

**TC-SEC-009** Errors do not leak data  
Pri: P1 | Level: I | Req: FR-IMP-11#3, NFR-PRIV-01 | Data: forced failures (parse failure, database unavailable, invalid input)  
Anchor: FR-IMP-11#3, NFR-PRIV-01.  
New failure: an error message leaks data or internals.  
Expect: error pages and bodies contain a generic message and a correlation id, never a stack trace, SQL, file name, description, amount or path.

**TC-SEC-010** No sensitive data in logs  
Pri: P0 | Level: I | Req: FR-IMP-11#3, FR-IMP-10#7 | Data: full end-to-end run with canaries  
Anchor: FR-IMP-11#3, FR-IMP-10#7.  
New failure: a log line carries a description, amount, file name or token.  
Steps: also go through the history migration once with every kind of trouble (a whole tab in place of the rules, a file that cannot be read, a rule of an unknown category twice, a sheet without titles, a refused account, the load, the compatibility check, the undo, a failure inside the database), with canaries in every cell, title, category, nickname, file name and undo reason. Give each field a value of another kind.  
Expect: scanning all log output: no description, note, amount, file name, account/card label with a canary, no credential, no session token; only ids, counts, row numbers and reason codes. The fields are exactly the closed list, and a value of another shape is dropped. For the migration the lines give one attempt from start to end: the filled fields, each file's size and columns, each problem once with its row numbers and whether the last try had it, the stage reached and how it ended; the number of the request is the one in the error answer; an unexpected failure shows its kind and place without its message; after an hour without a request a new attempt starts.

## Extensibility and AI-readiness (TC-EXT, TC-AI)

**TC-EXT-001** Every user action is a distinct, registered action and its rules are enforced by the server  
Pri: P0 | Level: I | Req: NFR-EXT-01#1, FR-APR-01#3, FR-APR-03#3, FR-CAT-03#1, FR-DATE-01#2, FR-IMP-08#6, FR-IMP-08#7, FR-IMP-08#9, FR-IMP-08#10, FR-IMP-08#11, FR-IMP-13#2, FR-SET-06#1, D-054, D-080 | Data: application action registry  
Anchor: NFR-EXT-01#1, FR-APR-01#3.  
New failure: an action is unregistered, or a rule is enforced only in the screen.  
Expect: the registry lists each mutating action (import commit, undo import, classify, approve, unapprove, change rules, change categories, change templates, change settings, set effective date, set opening balance, user management, clear manual mark, re-apply, bulk operations) with a stable name; every mutating route/command is registered (a route not in the registry fails the build/test); no two different actions share one name. Every validation and protection lives in the server: for each action, a direct request that breaks its rule is refused with a clear error, no data change and no audit entry: approve an unclassified row; change an approved row's category without the explicit option; delete a reserved category; change an original date, amount, description, direction or ID; confirm an undo without the confirmation; set a negative amount; save a rule with an empty keyword; create a sub category without a parent; an account opening balance of 100,000,000.00 or -100,000,000.00 or with three decimals (99,999,999.99 and a negative -500.00, an overdraft, are accepted); an opening charity balance that is negative or above 99,999,999.99 (its direction is chosen separately, TC-SET-009); an extra percentage of -1 or 10.555 (0, 10, 10.5 and 10.55 accepted).

**TC-EXT-002** A permission check can be attached to each action without changing the feature  
Pri: P1 | Level: I | Req: NFR-EXT-01#1 | Data: test-only deny hook  
Anchor: NFR-EXT-01#1.  
New failure: a permission cannot be attached to an action without changing the feature.  
Steps: for each action in the registry, enable a test hook that denies that action for a test user; perform the action as that user.  
Expect: the action is refused with a clear "not permitted" outcome and no data change; other actions keep working; removing the hook restores the action; no feature code changed to support this.

**TC-AI-001** Data is stored in consistent, typed fields  
Pri: P2 | Level: I | Req: NFR-AI-01#1 | Data: schema  
Anchor: NFR-AI-01#1.  
New failure: two facts share one free-text field, so data cannot be read reliably later.  
Expect: category, flag, original and effective dates, amount and type each live in their own typed field (flag boolean, dates as dates, amount numeric with fixed scale, type from a fixed set); no field encodes two facts as free text (for example "refund" inside the description, a date inside notes); the refund indicator is a field, not text.

**TC-AI-002** History and provenance are retained  
Pri: P2 | Level: I | Req: NFR-AI-01#2 | Data: DS-CORE  
Anchor: NFR-AI-01#2.  
New failure: provenance or history is lost after a later change.  
Expect: each transaction records its classification provenance (rule, default, manual, migrated), approval state, and its audit history remains after later changes; provenance values come from a fixed set.

**TC-AI-003** No AI function and no data sent to an AI provider  
Pri: P1 | Level: I | Req: NFR-AI-01#3, NFR-SEC-02 | Data: full end-to-end run  
Anchor: NFR-AI-01#3, NFR-SEC-02.  
New failure: a screen, job or dependency sends data to an AI service.  
Expect: no screen, endpoint or job calls an AI service; the outbound-connection recording of TC-PRIV-003 shows no AI-provider host; the dependency list contains no AI client library; the work queue shows no suggestion (TC-IMP-025).

## Performance, backup, platform (TC-PERF, TC-BAK, TC-PLAT)

Reference definition (D-086): reference ledger of 5,000 rows and file of 2,000 rows, p95 of 10 runs, import timed from the upload click to the completed commit. Reference environment for timing: a mid-range desktop computer, current desktop browser, the production-like CI job of ADR 0014 (exact production image, throwaway database of the same major version, fixed runner size; absolute times are compared with the bound and with the previous run to catch regressions), warm and cold cache measured separately, 10 runs, the 95th percentile is judged. There is no staging copy (D-060). [QR-17]

**TC-PERF-001** Dashboard for a year of data under 3 seconds  
Pri: P1 | Level: E | Req: NFR-PERF-01#1 | Data: DS-LV1 N=5,000 (and a 10,000-row variant)  
Anchor: NFR-PERF-01#1.  
New failure: the dashboard exceeds 3 seconds on a year of data.  
Steps: open the dashboard for the whole year; change period to a month; change a filter; switch grouping; open the matrix and charts.  
Expect: the first render of the year view completes in under 3 seconds (p95 of 10 runs) with all totals correct against the oracle; each interaction answers within the same bound; the 10,000-row variant is within the bound or reported as a risk before M9.

**TC-PERF-002** Import of a 2,000-row file under 30 seconds  
Pri: P1 | Level: E | Req: NFR-PERF-01#1 | Data: DS-LV1 N=2,000 as a Cal-style file  
Anchor: NFR-PERF-01#1.  
New failure: a 2,000-row import exceeds 30 seconds.  
Steps: upload, wait for the preview, confirm, wait for completion.  
Expect: upload to preview and confirm to completion each finish so that the total is under 30 seconds (p95); counts: 2,000 rows read, all new on an empty store, 0 unparseable; re-import of the same file reports 2,000 duplicates in under 30 seconds as well. Totals equal the oracle (expense 488,872.33; income 97,191.20 for the first 2,000 rows).

**TC-PERF-003** Stress: 20,000 rows  
Pri: P3 | Level: E | Req: NFR-PERF-01 | Data: DS-LV1 N=20,000  
Anchor: NFR-PERF-01.  
New failure: a 20,000-row ledger times out or totals go wrong.  
Expect: informational: dashboard and filter response times recorded; no timeout, no incorrect totals (expense 4,885,330.72; income 986,412.60); result noted as headroom.

**TC-PERF-004** Charity computation on a large ledger  
Pri: P2 | Level: I | Req: NFR-PERF-01 | Data: DS-LV1 N=5,000 over 12 months (D-120)  
Anchor: NFR-PERF-01.  
New failure: the charity view slows past the dashboard bound on a large ledger.  
Expect: the charity view (month and year, with the running balance) renders within 3 seconds (the dashboard bound); values equal the oracle.

**TC-PERF-005** The synthetic seed generator is deterministic, matches the reference checksums and the LV1+ overlay  
Pri: P1 | Level: U | Req: NFR-PERF-01#1, NFR-MONEY-01#1 | Data: generator LV1 (fixtures/README.md section 8), N = 2,000, 5,000, 20,000  
Anchor: NFR-PERF-01#1, M1-02 (seed used by dev, CI and the oracle comparison of TC-DASH-005, TC-PERF-001).  
New failure: the seed differs between two runs or from the documented checksums, so the oracle comparison and the timing baseline are meaningless or flaky.  

| Row | Check | Expect |
|---|---|---|
| a | checksums | N = 5,000: expense total 1,236,776.25, income total 247,927.90, rows per month 428, 390, 432, 404, 412, 421, 483, 407, 350, 435, 426, 412; N = 2,000 and N = 20,000: the totals and the first and last row of fixtures/README.md section 8 |
| b | determinism | two runs, and a run after another generator was used in the same process, produce identical rows and identical totals |
| c | overlay LV1+ (D-111) | the seed holds the refund, internal-transfer, unclassified and ordinary groups of fixtures/README.md section 8 with the counts and totals listed there for N = 2,000, 5,000 and 20,000 (N = 5,000: 41 refunds 10,308.62, 61 transfers 18,138.77, 61 unclassified 15,356.19, net expense 1,198,020.24) |
| d | invented only | every merchant is from the invented list of the specification; no value comes from a file outside the repository |

Expect: all rows hold.

**TC-BAK-001** Automatic backup at least daily [no RPO/RTO is tested: D-068]  
Pri: P1 | Level: I | Req: NFR-BAK-01, NFR-BAK-01#4 | Data: the production backup job records (timestamps and sizes only, checked by the owner or an uptime-style report) and the CI backup job on synthetic data  
Anchor: NFR-BAK-01, NFR-BAK-01#4.  
New failure: a day passes without an off-site copy and nobody is told.  
Expect: over a 3-day observation window an encrypted off-site copy exists for each day (free independent storage, D-052), with a verifiable timestamp; a missed backup raises an alert/notification to the owner; a run whose database role does not see every user's rows, or that finds users without a ledger, fails instead of storing an empty copy; backup artifacts are protected (encrypted at rest, access restricted) [QR-16].

**TC-BAK-002** Restore recovers ledger, rules, categories, settings  
Pri: P1 | Level: I | Req: NFR-BAK-01#1 | Data: DS-CORE plus rules, a category change, settings (extra 5, language, opening balances), import history including one undone batch, audit entries  
Anchor: NFR-BAK-01#1.  
New failure: a restore loses rules, settings, history or audit.  
Steps: take a backup; destroy the store; restore into a clean environment following the documented runbook.  
Expect: ledger rows (33) with their category, flag, notes, approval, effective dates and IDs; rules in order; categories and mapping; settings; import history (undone batch still undone); audit trail; users can log in. The backup before a release runs the new code on the schema of the previous release and writes that release's format (version 2 before migration 0010), and restoring such a copy names the way back. The dashboard totals and charity figures equal those recorded before the backup (spot-check TC-DASH-001(3), TC-CHR-039). The drill is timed and the time recorded.

**TC-BAK-007** The full copy a user downloads holds only their own data  
Pri: P0 | Level: I | Req: NFR-PRIV-01#4, NFR-BAK-01 | Data: two users with different invented ledgers (canary texts and amounts)  
Anchor: NFR-PRIV-01#4, D-136.  
New failure: a table is exported without the owner, so one user downloads another user's rows.  
Expect: every ledger table of the copy holds exactly the rows of the user who downloaded it, with their ids and amounts; a scan of all files of the copy finds no text, amount, e-mail address or Google id of the other user, only the name under which the user's own history shows a change the other user once made; no record of the whole system is in it; the copy restores by itself into an empty database with every row equal, but only when the operator confirms that it holds one user; a download answers on a server with a single database connection, and a second download of the same user beside it is refused; the registry of columns that name a user equals the foreign keys to the user table; the whole-database copy comes only from the role of the backup job.

**TC-BAK-008** One user is deleted and restored without touching anyone else  
Pri: P0 | Level: I | Req: NFR-BAK-02#1, NFR-BAK-02#2 | Data: the operator on DS-CORE and a second user on DS-APR who once imported a file of the operator  
Anchor: NFR-BAK-02, ADR 0023 (consequences), D-142.  
New failure: deleting or restoring one user removes, changes or brings back rows of another, leaves personal details of the deleted user, or fails for the user who needs it.  

| Row | Situation | Expect |
|---|---|---|
| a | delete the second user, invite the same address again, restore from the backup of the whole database; delete a user that no history names; restore an older backup into an empty database and delete the user again by id | an active user and the operator are refused; after the delete none of their rows, sessions, name, e-mail or Google id is left (an empty inactive row stays only because the operator's history names them) and every row of the operator is equal, plus one audit entry; a restore before the invitation is refused; after it every row is back with its id, amount and approval under the new user, plus one `user.restore` entry in each of the two trails; the unnamed user disappears completely; the user of the older backup is gone again |
| b | the database is lost: restore the operator's own copy into an empty one, sign in, invite the second user, restore them from their own copy; they work on; restore them again | every row is back; the audit entries have new numbers in the old order and an entry that points at another still does; the operator's rows are equal; the second restore is refused with the date of the copy and the rows now and in the copy, and replaces them only with the confirmation; the trail holds who, which copy and the counts, the operator's trail no counts |
| c | not a ZIP; a wrong checksum; an older format; no reserved category; a transaction that breaks a rule of the table; a setting whose JSON text ends early and names another owner; the highest possible audit number; an unknown author | the first six are refused and every row of both users is as before; the message printed holds no text or amount of a row; the last two are accepted, an empty inactive row stands for the author, and the operator can still sign in |
| d | a request of the removed user is under way during the deletion; a row is saved after it; there is no active operator | the deletion waits for the request without a deadlock and removes its rows too, or says that the application is busy; a second run by user id removes the late row; without an operator nothing is deleted |

Expect: all rows hold, and after each the guards of the tables are on again.

**TC-PLAT-001** Every V1 function works in the supported browser with nothing installed  
Pri: P1 | Level: E | Req: NFR-PLAT-01#1, NFR-PLAT-01#2, D-040 | Data: full E2E suite  
Anchor: NFR-PLAT-01#1, NFR-PLAT-01#2.  
New failure: a function needs an installation or fails in Chrome.  
Expect: the full end-to-end suite passes on Chrome (current major) at the desktop and the mobile viewport (D-094, D-095; the mobile viewport stands for Chrome on Android, not iPhone, D-104; at the mobile viewport only the read-only journeys, D-096); no plug-in, extension, installer or "install app" prompt is required for any function; no service-worker/offline-install prompt appears.

**TC-PLAT-002** The supported browser list is documented and used by the acceptance run  
Pri: P1 | Level: M | Req: NFR-PLAT-01#2 | Data: architecture overview  
Anchor: NFR-PLAT-01#2.  
New failure: the acceptance run uses browsers other than the documented list.  
Expect: the overview lists the supported browser (Chrome on desktop and on Android, current and previous major; iPhone and other browsers "expected to work, not tested", D-104) and its versions; the V1 acceptance report states the browser versions actually used (Chrome only, no iPhone run) and they match the list.

**TC-PLAT-003** Desktop-sized windows and the phone viewport  
Pri: P2 | Level: E | Req: NFR-USE-01#1, NFR-USE-01#2, D-096, D-098 | Data: DS-CORE  
Anchor: NFR-USE-01#1, NFR-USE-01#2.  
New failure: a screen breaks at 1024x768, 1920x1080 or (read-only screens) the phone viewport.  
Steps: open the key screens of the end-to-end journeys at 1024x768 and 1920x1080 (D-098); at the mobile viewport, sign-in, dashboard and charity widget only (D-096).  
Expect: every screen is usable (no clipped controls, no horizontal scrolling of the page body except inside wide tables, dialogs fit, primary actions reachable) at each size; editing screens at mobile size are out of scope (D-096).

**TC-PLAT-004** Accessibility basics  
Pri: P2 | Level: E | Req: FR-DASH-09#3, NFR-USE-01 [QR-28] | Data: DS-CORE  
Anchor: FR-DASH-09#3, NFR-USE-01.  
New failure: an accessibility violation or a status shown by color alone.  
Expect: automated accessibility scan on dashboard, ledger, import, undo and charity shows no serious violations; every interactive control is reachable and operable by keyboard; text contrast meets WCAG 2.1 AA (D-086); status is never conveyed by color alone (approval, refund, effective-date markers, over/under-paid).

**TC-PLAT-005** Test selection never runs less than it must  
Pri: P1 | Level: U | Req: D-097 | Data: a fixture area map, a fixture tag index, a list of changed paths  
Anchor: ADR 0020 section 3 ("unknown input always degrades to FULL"), acceptance plan section 1 (FULL before merge).  
New failure: a change to money, data or migration code runs without the golden set, or an unmapped path runs less than everything, so a wrong number reaches `main` with a green selected run.  

| Row | Changed paths | Expect |
|---|---|---|
| a | one file of the money module | golden set selected; areas MONEY, DASH, CHR and their dependents; smoke included |
| b | a path that matches no pattern of the area map | `full = true` with the reason "unmapped path" |
| c | a shared module (database layer, query layer) | golden set selected and dependent areas expanded |
| d | only a documentation file with no requirement ID | smoke only; no golden set |
| e | a PR description citing FR-CHR-02 | every test whose name contains that ID is added |
| f | the tag index lists a case that no test carries, or a test names a case that is not in the index | the consistency check fails and names the case |
| g | an empty diff, a malformed diff, a missing area map | `full = true`, never an empty selection |

Expect: each row as written; the selection output is JSON with `full`, `reasons`, `areas`, `golden`.

## Exact money (TC-MONEY), backup details, hosting gates, sign-in (round 2: D-044, D-050 to D-053, D-060)

**TC-MONEY-001** Exact decimal arithmetic everywhere; no binary floating point  
Pri: P0 | Level: U | Req: NFR-MONEY-01#1, BR-29, D-044 | Data: DS-LV1 N=5,000, DS-CHR-ROUND  
Anchor: NFR-MONEY-01#1, D-044.  
New failure: any money path uses binary floating point or rounds.  
Steps: (1) property test: for random sets of 2-decimal amounts the sum of rows equals the exact-decimal oracle digit for digit, in any order of summation; (2) static check of the calculation code, queries and migrations for rounding or floating-point operations on money (round, ceil, floor, float casts, floating-point parse or format calls); (3) API contract: money values travel as decimal strings.  
Expect: zero differences from the oracle; the static check finds none (a display formatter is allowed only on the display side and never read back); money is never a floating-point number in an API response.

**TC-MONEY-002** Amounts from provider files are taken exactly as written  
Pri: P0 | Level: U | Req: NFR-MONEY-01#2, FR-IMP-09#2 | Data: imp-precision, imp-discount-a ("1,234.50")  
Anchor: NFR-MONEY-01#2.  
New failure: an amount changes between the file text and the stored value.  
Expect: "1,234.50" -> 1234.50; "12.350" -> 12.35; "420.5" -> 420.50; the stored amount equals the file text value exactly; nothing is rounded on import (12.345 is rejected: TC-IMP-030).

**TC-MONEY-007** Type and refund follow the kind of the category (`deriveTypeAndRefund`)  
Pri: P0 | Level: U | Req: FR-IMP-14, BR-19, BR-24, D-043 | Data: none (vector table of `architecture/data-model.md` section 3)  
Anchor: D-043, D-127 (Q-100).  
New failure: a credit is counted as income when it landed in an expense-side category, or a provisional unclassified credit takes the wrong sign.  
Expect (one row per input; "refund word" is the bank refund word of `data-model.md` section 3):

| Row | Direction | Provider | Category kind | Description | Expect |
|---|---|---|---|---|---|
| a | debit | bank or card | any | any | expense, not a refund |
| b | credit | bank or card | income | any | income, not a refund |
| c | credit | bank or card | expense (charity included) | any | expense, refund |
| d | credit | card | unclassified | any | expense, refund (provisional) |
| e | credit | bank | unclassified | contains the refund word | expense, refund (provisional) |
| f | credit | bank | unclassified | without the refund word | income, not a refund (provisional) |
| g | debit / credit | bank | transfer | any | expense / income, not a refund (excluded from totals by category kind) |

**TC-BAK-005** The daily off-site copy is encrypted before it leaves, the key is only the owner's  
Pri: P1 | Level: I | Req: NFR-BAK-01#2, D-052 | Data: canary data (DS-CORE with canary descriptions); the backup job in the production-like CI job  
Anchor: NFR-BAK-01#2, D-052.  
New failure: the off-site copy is readable without the owner's key.  
Expect: the produced off-site artifact contains no readable canary (not even file-name or description canaries); it can be decrypted only with the owner's key; no decryption key exists on the host, in the repository, in logs or in the CI configuration (scan); the restore drill in the production-like CI job uses a throwaway key and succeeds.

**TC-BAK-006** The app shows the age of the last full-copy download and a banner when the daily copy fails  
Pri: P1 | Level: I | Req: NFR-BAK-01#3, D-052 | Data: simulated failure of the backup job; controllable clock  
Anchor: NFR-BAK-01#3, D-052.  
New failure: a failed backup or an old full copy goes unnoticed.  
Expect: the settings or status page shows "last full copy downloaded N days ago" (or "never"); after a simulated failed daily backup a visible banner appears for every user and disappears after the next successful run; the banner contains no data and no file or account names.

**TC-HOST-001** Gate: a restore drill has passed before the first real file  
Pri: P1 | Level: I | Req: NFR-HOST-01#1, NFR-BAK-01#4, D-050 | Data: gate record  
Anchor: NFR-HOST-01#1, NFR-BAK-01#4.  
New failure: a real file is imported before a restore drill passed.  
Expect: a recorded restore drill (backup restored into a throwaway database, ledger, rules, categories, settings and history verified: TC-BAK-002) exists with date and result before the first real import; the record holds pass/fail and counts only.

**TC-HOST-002** Gates kept by hand: provider terms re-read, and the owner's check before the first other person  
Pri: P1 | Level: M | Req: NFR-HOST-01#2, NFR-HOST-01#6 | Data: gate record  
Anchor: NFR-HOST-01#2, NFR-HOST-01#6, D-141.  
New failure: a real file is imported before the provider terms were re-read, or someone is invited before the owner's go-ahead.  
Expect: the record states, for each hosting and backup provider, that the current free-tier terms, privacy policy and data-processing terms were re-read, with the date. In the list before the first other person (operations runbook section 5) every row has a date and a result, and the go-ahead is older than the first invitation in the user list.

**TC-HOST-003** No real file is imported while a gate is not recorded as passed  
Pri: P1 | Level: I | Req: NFR-HOST-01#3 | Data: production-like CI job with the gate flags unset/set  
Anchor: NFR-HOST-01#3.  
New failure: the real-data import ignores an unrecorded gate.  
Expect: with either gate unrecorded the production import (real-data mode) is refused with a clear message and writes nothing; with both recorded it is allowed; the synthetic seed import in CI is unaffected. [mechanism for the gate flag: Architect]

**TC-HOST-004** No staging copy and no custom domain in V1  
Pri: P2 | Level: M | Req: NFR-HOST-01#4, D-060, D-061 | Data: architecture overview and deployment settings  
Anchor: NFR-HOST-01#4, D-060.  
New failure: a staging copy or custom domain appears against D-060 and D-061.  
Expect: the documented environments are Local, CI and Production only; the application is served from the host-provided address; no staging service is configured; the document set says so consistently.

**TC-AUTH-001** A Google account that is not on the allow-list gets no data  
Pri: P0 | Level: I | Req: NFR-AUTH-01#1, NFR-PRIV-01#1 | Data: simulated identity provider (no real Google credentials in tests)  
Anchor: NFR-AUTH-01#1, NFR-PRIV-01#1.  
New failure: an identity outside the allow-list gets a session or data.  
Expect: a sign-in by an identity not on the allow-list ends on a "not authorized" page; no session is created; no transaction, category, rule or setting is returned to it by any page or endpoint; the attempt is logged without the e-mail or any financial data. A provider that did not answer once does not block later sign-ins.

**TC-AUTH-002** Adding or removing an allow-listed account is audited  
Pri: P1 | Level: I | Req: NFR-AUTH-01#2, NFR-AUD-01#2, NFR-AUD-01#4 | Data: two allow-listed identities  
Anchor: NFR-AUTH-01#2, NFR-AUD-01#2.  
New failure: an allow-list change is unaudited, or a removed user keeps access.  
Expect: adding and removing an identity each create an audit entry (who, when, action; the identity value stored as the account reference without being logged); a removed user loses access at once (existing session rejected); the allow-list change itself needs a signed-in operator (TC-AUTH-007) and is refused when the list already holds as many active users as the setting allows.

**TC-AUTH-007** Only the operator manages users  
Pri: P1 | Level: I | Req: NFR-EXT-01#3 | Data: the operator, one member, one address not yet invited  
Anchor: NFR-EXT-01#3, ADR 0023 decision 8, D-136.  
New failure: any signed-in user can invite, remove or reset others, or read who else uses the application.  
Steps: as the member read the user list and try to invite, remove, reset and sign out the operator, themselves and an unknown id; as the operator invite the new address; as the member end their own sessions.  
Expect: the operator's list holds everyone and the limit of active users; the member's list holds only themselves; each attempt of the member is refused with the same answer whether the user exists or not, changes nothing and leaves no audit entry; the invited user signs in as a member; the member can end their own sessions. The attempts cover every route whose action manages users. The stand-in of a deleted user is not in the list. On the screen each person is shown with their address, also in the question before a reset or a removal, with a mark when they have not signed in yet or a reset has expired; the page does not say who runs the application before the server has answered; someone who ends all their own sessions leaves the page.

**TC-AUTH-008** A user with a new Google account gets back to their own data, and nobody else does  
Pri: P1 | Level: I | Req: NFR-AUTH-01#2, NFR-PRIV-01#1 | Data: the operator and one member, with two Google identities each  
Anchor: NFR-PRIV-01#1, NFR-AUTH-01#2, D-136.  
New failure: a changed Google address locks a person, or the operator, out of their own data for good; or a forgotten reset hands a person's data to whoever holds the address later.  
Steps and expect, by row:  
(a) reset: the next Google account with the address gets the data set within 24 hours, and is refused after that until a new reset;  
(b) the operator cannot reset or remove themselves, however their id is written;  
(c) the operator command changes the address of a user, the operator included: the old sessions and the old account stop working, the new address opens the same data set, one audit entry without an address; an address that another user has is refused;  
(d) removed and added again at the same address: the same data set, always as a member, and the answer says so;  
(e) removed and invited at another address with the same Google account: a new, empty data set; the old one stays closed;  
(f) the operator's role is handed over to one active user who has signed in; two operators who remove each other at the same moment leave one; signing another user out needs a Google sign-in within the last 15 minutes, signing oneself out does not.

## Round 4: privacy, hosting, sign-in (D-072, D-064, D-069)

**TC-PRIV-004** No real data in the repository, the documents or a builder session's input  
Pri: P1 | Level: I | Req: NFR-PRIV-02#1, D-072 | Data: the repository at the PR head; a planted invented canary (a Luhn-valid 16-digit number, a 9-digit identifier and a file named like a real export) in a scratch copy  
Anchor: NFR-PRIV-02#1, D-072.  
New failure: real data reaches the repository or a session.  
Steps: run `scripts/check-docs-sensitive.sh` on the repository and on the scratch copy; list files with spreadsheet or archive extensions and compare them with the fixture recipes (fixtures/README section 9); review the PR file list for file types that are never fixtures.  
Expect: the script prints `ok` on the repository and fails on the scratch copy naming the canary files; no spreadsheet, archive or export file is committed except generated-by-recipe test files created at test time; fixtures and documents hold invented values only; this check runs in CI on every PR.

**TC-PRIV-005** The real history is loaded only by the owner, in the application  
Pri: P1 | Level: I | Req: NFR-PRIV-02#2, FR-MIG-01#7, NFR-HOST-01#3, D-072, D-080 | Data: route and script inventory; production-like CI job  
Anchor: NFR-PRIV-02#2, FR-MIG-01#7.  
New failure: real history is loaded outside the in-app owner upload.  
Expect: the only way to load the real 2026 history is the in-app migration upload (TC-MIG-033), which needs a signed-in allow-listed user and is refused while a hosting gate is unrecorded (TC-HOST-003); no seed script, command or endpoint reads real files; the CI seed uses invented data only; the acceptance plan assigns the real run to the owner (TC-MIG-017) and records pass/fail and counts only.

**TC-HOST-005** A new version reaches production only when the owner presses the deploy button  
Pri: P1 | Level: M | Req: NFR-HOST-01#5, NFR-HOST-01#4, D-064 | Data: hosting settings, the production version indicator, the release checklist  
Anchor: NFR-HOST-01#5, NFR-HOST-01#4.  
New failure: a merge reaches production without the owner's button press.  
Steps: merge a trivial change to the main branch; wait; read the version running in production; press the deploy button; read the version again; perform the short acceptance checklist.  
Expect: automatic deploy is off in the hosting settings; production keeps its old version after the merge; after the button press production shows the new version; the checklist exists, is short, and its outcome (pass or fail) is recorded for each release; at the close of F0 it also records the owner's one real Google sign-in on the production address, one refused sign-in with a second Google account that is not on the allow-list (if no second account exists, that check stays in CI, TC-E2E-001) and one rollback by button to the previous image (D-111); there is no staging copy (TC-HOST-004), so the checklist is the release safeguard.

**TC-HOST-006** A release migrates the previous schema without changing the ledger, and a failed release leaves production as it was  
Pri: P1 | Level: I | Req: NFR-HOST-01, D-060, D-064 | Data: DS-LV1 N=5,000 loaded at the previous release schema; a deliberately failing migration  
Anchor: D-060 (the production-like CI job replaces a staging copy), NFR-HOST-01.  
New failure: a migration changes, drops or duplicates ledger rows on the way to production, or a failing release leaves the new image running on a half-migrated database; with no staging copy nothing else would see it before the owner does.  
Steps: (1) apply all migrations to an empty database; (2) load the seed at the previous release schema, record control totals, apply the new migrations through the release step; (3) repeat with a migration that fails midway, with one that adds or drops a row the release did not declare, and as a dry run; (4) start the production image against each result.  
Expect: (1) the schema equals the schema snapshot of the repository; (2) row counts and per-category totals equal those recorded before (expense 1,236,776.25, income 247,927.90 for N = 5,000) and the health check passes; (3) the release step stops, the database is the pre-release state, the pre-release backup exists and the previous image still serves the dashboard with the same totals; the dry run reports the counts and takes no backup; (4) no log line of the run contains a seed merchant name or amount (log-residue scan, TC-SEC-010).

**TC-HOST-007** The release sets up the database roles, and the server's role cannot do what the release role can  
Pri: P1 | Level: I | Req: NFR-SEC-01#1, NFR-HOST-01 | Data: -  
Anchor: ADR 0023 decision 5, D-136.  
New failure: the server runs as the role that owns the tables, so a flaw in the application can change the schema or the audit trail.  
New failure (2): a wrong setting is noticed after the data was moved, or its message holds the password.  
Steps: check a table of connection settings (does not parse, wrong or swapped role, short password, another database, missing); release as a table owner that is not a superuser (as on the production database), first with a server role that has the rights of another role; connect with the address of the server's role; run the start-up check as each role and with row-level security off on one table.  
Expect: the release succeeds and the server's role signs in with the password of its setting; that role is no superuser, belongs to no other role, owns no table, cannot create one, cannot switch a trigger or row-level security off, cannot change or delete an audit entry, change a user's role or address, or write the record of the off-site backup; each wrong setting is refused before the database is touched, with a message that names the setting and holds no part of its value; a role with too many rights stops the release and nothing is saved; the start-up check accepts only the server's role with every ledger table protected, and is skipped only for a database on the developer's own computer.

**TC-AUTH-004** A user stays signed in 8 hours without use and at most 30 days in a row  
Pri: P1 | Level: I | Req: NFR-AUTH-01#4, D-069 | Data: simulated identity provider; controllable clock  
Anchor: NFR-AUTH-01#4, D-069.  
New failure: a session outlives the idle or absolute limit, or survives sign-out.  
Steps: sign in; request a page at 7 h 59 min of inactivity, then again after another 7 h 59 min; in another session stay inactive for 8 h 01 min; in a third keep using the app every hour for 30 days and 1 minute; sign out in a fourth and replay its cookie.  
Expect: activity within 8 hours keeps the session alive (the idle window restarts); 8 h 01 min of inactivity ends it and the next request goes to sign-in; continuous use ends the session at 30 days from sign-in, however active; logout revokes the session on the server so a replayed cookie gets no data; the session cookie is not readable by scripts and travels only over HTTPS.

**TC-AUTH-005** Sensitive actions ask Google to confirm again when the last sign-in is older than 15 minutes (a large category change is more than 50 affected transactions, D-088)  
Pri: P1 | Level: I | Req: NFR-AUTH-01#5, D-069 | Data: simulated identity provider with a max-age check; server-level fake clock (no clock hook in the running stack); DS-CORE; a ledger with more than 50 transactions in one category  
Anchor: NFR-AUTH-01#5, D-069, D-127 (carries the 16-minute steps of TC-E2E-012 and TC-E2E-020).  
New failure: a sensitive action runs without a recent re-confirmation.  
Steps: at 14 minutes after sign-in and again at 16 minutes try each of: undo an import, add or remove an allow-listed user, download a full copy, change the extra percentage, cancel or re-parent a category that affects more than 50 transactions, and (as a control) edit a note and cancel a category that affects 50 or fewer transactions.  
Expect: at 14 minutes each sensitive action runs without a prompt; at 16 minutes each is held and the user is sent to confirm with Google; the action runs only after a successful confirmation and not at all after a failed or abandoned one (ledger and settings unchanged, nothing audited as done); the ordinary edit and the small category change (50 or fewer affected transactions) never ask; direct requests are held the same way.

**TC-AUTH-006** The application is reachable over HTTPS only, with HSTS, and repeated failed sign-ins are slowed down  
Pri: P1 | Level: I | Req: NFR-AUTH-01#6, D-069 | Data: production-like CI job (production image); simulated identity provider  
Anchor: NFR-AUTH-01#6, D-069.  
New failure: plain HTTP is served, or sign-in is not throttled.  
Steps: request the plain-HTTP address; read the response headers of a page; start the sign-in 11 times from one address within 10 minutes; make 6 sign-in attempts by an identity not on the allow-list within an hour; sign in as an allow-listed user from another address.  
Expect: plain HTTP is redirected to HTTPS or refused; HSTS is sent with a one-year lifetime; the 11th sign-in start is answered with a clear message and a retry time (limits of ADR 0022: 10 per 10 minutes per address; 5 per hour for a non-allow-listed identity, then a 15-minute block); the attempts are logged by reason only, without the e-mail address; an allow-listed user from another address is unaffected; the throttle counters are not a way to learn which accounts exist.

## Absorbed IDs (D-091)

Retired IDs are never reused. A reference to an old ID means the case named here.

| Old | Absorbed into | Note |
|---|---|---|
| TC-AUD-001 | TC-AUD-014 | C02 by two users |
| TC-AUD-002 | TC-AUD-014 | change types, bulk entries |
| TC-AUD-003 | TC-AUD-014 | reasons |
| TC-AUD-005 | TC-AUD-004 | no file data |
| TC-AUD-006 | TC-AUD-014 | rules, categories, templates, settings, balances |
| TC-AUD-007 | TC-AUD-009, TC-XC-001 | history view; columns in the registry test |
| TC-AUD-008 | TC-AUD-014 | real actor |
| TC-AUD-010 | TC-XC-001 | history columns |
| TC-AUD-012 | TC-AUD-011 | rows b, c |
| TC-AUD-013 | TC-AUD-011 | row d |
| TC-EXT-004 | TC-AUD-014 | actor per action |
| TC-SEC-004 | TC-IMP-003 | upload limits and malformed files |
| TC-BAK-004 | TC-IMP-050 | backup row |
| TC-AUTH-003 | TC-PRIV-001 | no passwords stored |
| TC-MONEY-003 | TC-CHR-024 | rows R2, R3 |
| TC-MONEY-004 | TC-CHR-010, TC-CHR-039 | invariants; database drift |
| TC-MONEY-006 | TC-IMP-030 | row d |

## Changelog

- 2026-12-17: M1 and F0 gaps (QA): TC-HOST-006 (release migration rehearsal and failed release), TC-PLAT-005 (test selection never runs less), TC-PERF-005 (seed generator checksums and determinism); D-111 adds the F0-close checks to TC-HOST-005 and the overlay row to TC-PERF-005.
- 2026-12-17: Consolidation pass (D-089 to D-091): AUD 14 to 4 (registry test); one level per case; TC-SEC-004, TC-BAK-004, TC-AUTH-003, TC-EXT-004 absorbed; TC-EXT-001 also carries the server-side validation registry check (former TC-NEG-015, TC-NEG-021).

- 2026-12-17: Tested browsers are Chrome only, desktop and mobile viewport (D-094); supported browsers unchanged pending Q-084.
- 2026-12-17: Owner answers Q-084 to Q-088 applied (D-095 to D-099).
- 2026-12-17: TC-PLAT-001 and TC-PLAT-002 wording: mobile means Chrome on Android; iPhone not tested (D-104).
- 2026-12-20: TC-MONEY-007 added for `deriveTypeAndRefund` (Q-100, D-127); TC-AUTH-005 carries the 16-minute steps of TC-E2E-012 and TC-E2E-020 with a server-level fake clock (Q-103, D-127); TC-PERF-004 runs on 12 months within 3 seconds (D-120).
- 2026-12-22: TC-PRIV-002 rewritten for separate data sets and TC-PRIV-006 to TC-PRIV-008 and TC-BAK-007 added (D-136, ADR 0023).
- 2026-12-22: TC-HOST-007 added, database roles (ADR 0023, M10-02).
- 2026-12-22: TC-SEC-011 added, uploads per user and one file at a time (M10-10).
- 2026-12-22: TC-PRIV-009 added, the owner of a request (ADR 0023, M10-03).
- 2026-12-22: TC-BAK-008 as rows a to d (own copy after a loss, altered copies, a request under way); rows added to TC-BAK-001, TC-BAK-002, TC-BAK-007 and TC-PRIV-009 (review of M10).
- 2026-12-23: TC-PRIV-007 compares every answer with the one before the owner had data, in both directions between operator and member; TC-PRIV-008 reads tables, views, functions and references from the catalogue; rows added to TC-PRIV-009; the screen part of TC-AUD-009 covers the next transaction (review of M10).
- 2026-12-22: TC-BAK-008 added, delete and restore of one user; TC-BAK-007 worded as automated (M10-07).
- 2026-12-22: TC-AUTH-007 added, the operator (ADR 0023, M10-06).
- 2026-12-23: TC-AUTH-008 added, getting back in with a new Google account; rows in TC-AUTH-001, TC-AUTH-007, TC-PRIV-002 and TC-AUD-009 (review of M10-06).
- 2026-12-22: TC-PRIV-006 and TC-PRIV-008 worded as automated (M10-05).
- 2026-12-22: TC-PRIV-010 added, the move of the existing data (ADR 0023, M10-04). TC-AUD-009 and TC-AUD-014: every change is by the user whose data set it is, no second user on the same data (D-136).
- 2026-12-24: TC-BAK-008 cites its own requirement (NFR-BAK-02, D-142); TC-HOST-002 also covers the owner's check before the first other person (D-141).
- 2026-12-22: TC-SEC-011 extended to every upload route, the exact time to try again, lost connections and the screens; TC-SEC-006: the stated time is right (review of M10-10).
- 2026-12-24: TC-SEC-010 extended to the history migration (ADR 0006).
