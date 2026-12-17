# Test cases: audit, security, privacy, extensibility, AI-readiness, performance, backup, platform

Status: draft
Date: 2026-12-15
Owner: QA lead

Test users: `owner` and `spouse` with separate credentials. Security cases are technology-neutral (they test behavior at the HTTP/UI boundary and in storage); the Architect's mechanisms (ADR 0004, 0006, 0008, 0009) are verified through them.

## Audit trail (TC-AUD)

**TC-AUD-001** Every classification change is audited (who, when, previous value)  
Pri: P0 | Level: I+E | Req: NFR-AUD-01#1, NFR-AUD-01#2 | Data: DS-CORE  
Steps: as `owner` change C02 Groceries -> Eating out; as `spouse` change it again -> Pharmacy.  
Expect: the transaction history shows two entries: (owner, time, Groceries -> Eating out), (spouse, time, Eating out -> Pharmacy); the previous category is visible after each change; entries are in chronological order.

**TC-AUD-002** All listed change types are audited  
Pri: P0 | Level: I | Req: NFR-AUD-01#2, FR-DATE-07 | Data: DS-CORE  
Steps: change a flag, a note, an effective date, an approval, clear a manual mark, undo an import, commit an import.  
Expect: one audit entry per change with actor, time, entity, previous and new values; bulk operations: one entry per affected row plus one summary entry linked by an operation id; nothing is audited that does not change.

**TC-AUD-003** Reasons are stored with the audit entry  
Pri: P1 | Level: I | Req: NFR-AUD-01#3 | Data: DS-CORE  
Expect: the reason typed for an import undo, an effective-date change and an override of an automatic category is stored with the entry and shown in the relevant history; an empty reason is stored as empty.

**TC-AUD-004** The trail cannot be edited or deleted  
Pri: P0 | Level: I | Req: NFR-AUD-01#2, NFR-AUD-01#5 | Data: -  
Steps: look for any UI or API to edit or delete audit entries; attempt a direct update/delete as the application's own data-access identity.  
Expect: none exists; the direct attempt is refused by the data layer; after the undo of a batch, the audit entries of its removed transactions still exist.

**TC-AUD-005** Audit entries hold ids and changed values, never file names or file content  
Pri: P0 | Level: I | Req: FR-IMP-11#3, NFR-AUD-01, NFR-AUD-01#5 | Data: canary file  
Expect: scanning all audit entries after imports, undo and cancellation finds no file-name or file-content canary.

**TC-AUD-006** Rule, category, template, setting, opening-balance changes are audited  
Pri: P1 | Level: I | Req: NFR-AUD-01, NFR-AUD-01#4 | Data: DS-CORE  
Expect: changing a rule, a category, a template, the extra percentage, the language, an opening balance each leaves an entry with actor, time, previous and new value (NFR-AUD-01#4 lists rules, categories, templates, settings and opening balances, D-077); the extra percentage change in particular is traceable because it alters every past figure.

**TC-AUD-007** The audit trail is viewable and filterable  
Pri: P2 | Level: E | Req: NFR-AUD-01#1, FR-XC-01#1, FR-HIS-01#2 | Data: DS-CORE  
Expect: a history view per transaction (and a global one if the design has it) lists entries with every field sortable and filterable (user, date range, action, entity, reason); see TC-AUD-010.

**TC-AUD-008** The actor is the real user  
Pri: P0 | Level: I | Req: NFR-EXT-01#2, NFR-AUD-01 | Data: two users  
Expect: an action done in `spouse`'s session records `spouse`, never `owner`, never "system" and never empty; the actor of an automatic process (import classification) is the user who started the import.

## Security and privacy (TC-SEC, TC-PRIV)

**TC-PRIV-001** Unauthenticated requests return no data  
Pri: P0 | Level: I | Req: NFR-PRIV-01#1 | Data: DS-CORE  
Steps: with no session, request every page URL and every data endpoint listed in the route inventory (generated from the application's own registry plus a crawl); with an expired session; with a tampered session token.  
Expect: no transaction, category, rule, setting, amount or description is returned in any response body, header or error text; pages redirect to login; endpoints answer 401/403 without data; static assets contain no data.

**TC-PRIV-002** Only the two household users can see data  
Pri: P0 | Level: I | Req: NFR-PRIV-01#1 | Data: -  
Expect: there is no sign-up, no public sharing, no guest access; a third account can exist only by an owner-controlled process; a deactivated user loses access at once (existing session rejected).

**TC-PRIV-003** No financial data to third parties  
Pri: P0 | Level: I | Req: NFR-PRIV-01, NFR-AI-01#3 | Data: full end-to-end run  
Steps: during a complete scenario (login, import, classify, dashboard, charity, undo, backup) record all outbound network connections of the server and the browser (page requests to other origins).  
Expect: only the application's own origin and the declared infrastructure hosts appear (an allow-list in the architecture overview); the page loads no third-party scripts, fonts, analytics or error-reporting beacons carrying data; no request body to any other host contains transaction data.

**TC-SEC-001** No shared static secret  
Pri: P0 | Level: I+M | Req: NFR-SEC-01#1 | Data: repository, built client bundle, container image  
Steps: run a secret scanner over the repository history, the built client bundle and the deployable image; review the access-control design.  
Expect: no hardcoded token, shared password, API key or key material in source, history, bundle or image; access is by per-user credentials; no endpoint accepts a fixed shared token.

**TC-SEC-002** Credentials are rotatable  
Pri: P0 | Level: I+E | Req: NFR-SEC-01#1 | Data: two users  
Steps: change `owner`'s password; reset `spouse`'s credentials; rotate a system secret (documented procedure).  
Expect: after a change the old password fails and existing sessions of that user end (documented); rotation of a system secret needs no code change or rebuild beyond configuration; the application starts and works after rotation.

**TC-SEC-003** No credential reachable by AI, in repo, logs, prompts, docs  
Pri: P0 | Level: I+M | Req: NFR-SEC-02#1 | Data: repository, docs, logs, CI configuration, session tooling  
Expect: scans of the repository, docs, logs of a full test run, CI configuration and the files readable by builder sessions find no bank/card credentials and no system credentials; V1 stores no bank credentials at all (search the schema and settings for any credential-like field: none); a review note is recorded (checked item of the M9 security review).

**TC-SEC-004** Upload validation: type and size  
Pri: P0 | Level: I+E | Req: NFR-SEC-03#1, FR-IMP-15#1 | Data: DS-GEN item 4  
Steps: upload a file one byte over the documented size limit; a file at the limit; an .xlsx with an invalid zip structure; a zip with an extreme compression ratio; a CSV with an extremely long line (10 MB, no newline); a file with 10 million tiny rows (if the row limit is documented); a binary file renamed .csv; a macro-enabled workbook renamed .xlsx.  
Expect: over-limit and malformed files are rejected with a clear message within a bounded time and bounded memory (the server stays responsive to another user meanwhile); the file at the limit is accepted; the ledger, history and storage show no side effect; no residue. The limits are FR-IMP-15#1 (D-073): at least 10 MB and at least 20,000 rows are accepted; the exact boundary values the design documents are tested in TC-IMP-079.

**TC-SEC-005** Formula and markup content is inert  
Pri: P0 | Level: I+E | Req: NFR-SEC-03#1 | Data: file whose description is `=HYPERLINK("x","y")`, `=1+1`, `<script>x</script>`, `<img src=x onerror=x>`, `'); DROP TABLE x;--`  
Expect: the text is stored and displayed literally in every view (escaped); no script runs; no formula is evaluated in the application; in any later file output (data copy) a leading `=`, `+`, `-` or `@` is neutralized or documented; filters and search with the same strings behave as plain text and return correct results.

**TC-SEC-006** Login throttling, session expiry, logout [engineering check beyond NFR-AUTH-01#4-6, which TC-AUTH-004 to TC-AUTH-006 test against the D-069 values; D-067]  
Pri: P1 | Level: I | Req: NFR-PRIV-01, NFR-SEC-01 | Data: -  
Expect: repeated failed logins are throttled or locked per the documented policy without revealing whether the user exists; idle sessions expire after the documented time; logout invalidates the session server-side (the old session token no longer works); session cookies are not readable by scripts and are sent only over secure connections. [policy not in the PRD: QR-14]

**TC-SEC-007** Transport and headers [engineering check beyond NFR-AUTH-01#6, which TC-AUTH-006 tests; D-067]  
Pri: P1 | Level: I | Req: NFR-PRIV-01 | Data: production-like CI job (production image, throwaway database); production checked read-only by the owner  
Expect: plain HTTP redirects to HTTPS or is refused; HSTS and the standard security headers present; no mixed content; TLS configuration passes a standard scan at the documented grade. [QR-14]

**TC-SEC-008** Cross-site request protection [NOT AN ACCEPTANCE CRITERION IN V1: D-067; ADR 0022 parameters of D-069 are design guidance, run as engineering checks]  
Pri: P1 | Level: I | Req: NFR-PRIV-01 | Data: -  
Expect: a state-changing request without the anti-forgery proof (or from a foreign origin) is rejected; GET requests never change data.

**TC-SEC-009** Errors do not leak data  
Pri: P0 | Level: I | Req: FR-IMP-11#3, NFR-PRIV-01 | Data: forced failures (parse failure, database unavailable, invalid input)  
Expect: error pages and bodies contain a generic message and a correlation id, never a stack trace, SQL, file name, description, amount or path.

**TC-SEC-010** No sensitive data in logs  
Pri: P0 | Level: I | Req: FR-IMP-11#3, FR-IMP-10#7 | Data: full end-to-end run with canaries  
Expect: scanning all log output: no description, note, amount, file name, account/card label with a canary, no credential, no session token; only ids, counts, row numbers and reason codes.

## Extensibility and AI-readiness (TC-EXT, TC-AI)

**TC-EXT-001** Every user action is a distinctly identifiable action  
Pri: P1 | Level: I | Req: NFR-EXT-01#1 | Data: application action registry  
Expect: the registry lists each mutating action (import commit, undo import, classify, approve, unapprove, change rules, change categories, change templates, change settings, set effective date, set opening balance, user management, clear manual mark, re-apply, bulk operations) with a stable name; every mutating route/command is registered (a route not in the registry fails the build/test); no two different actions share one name.

**TC-EXT-002** A permission check can be attached to each action without changing the feature  
Pri: P1 | Level: I | Req: NFR-EXT-01#1 | Data: test-only deny hook  
Steps: for each action in the registry, enable a test hook that denies that action for a test user; perform the action as that user.  
Expect: the action is refused with a clear "not permitted" outcome and no data change; other actions keep working; removing the hook restores the action; no feature code changed to support this.

**TC-EXT-003** In V1 both users hold all actions; no screen depends on a missing permission  
Pri: P1 | Level: E | Req: NFR-EXT-01#3 | Data: two users  
Expect: both `owner` and `spouse` can perform every action of TC-EXT-001; no V1 screen hides or disables a control because of a permission.

**TC-EXT-004** Audit records which user performed each action  
Pri: P0 | Level: I | Req: NFR-EXT-01#2 | Data: two users  
Expect: see TC-AUD-008, for every action of the registry.

**TC-AI-001** Data is stored in consistent, typed fields  
Pri: P2 | Level: I | Req: NFR-AI-01#1 | Data: schema  
Expect: category, flag, original and effective dates, amount and type each live in their own typed field (flag boolean, dates as dates, amount numeric with fixed scale, type from a fixed set); no field encodes two facts as free text (for example "refund" inside the description, a date inside notes); the refund indicator is a field, not text.

**TC-AI-002** History and provenance are retained  
Pri: P2 | Level: I | Req: NFR-AI-01#2 | Data: DS-CORE  
Expect: each transaction records its classification provenance (rule, default, manual, migrated), approval state, and its audit history remains after later changes; provenance values come from a fixed set.

**TC-AI-003** No AI function and no data sent to an AI provider  
Pri: P0 | Level: I+M | Req: NFR-AI-01#3, NFR-SEC-02 | Data: full end-to-end run  
Expect: no screen, endpoint or job calls an AI service; the outbound-connection recording of TC-PRIV-003 shows no AI-provider host; the dependency list contains no AI client library; the work queue shows no suggestion (TC-IMP-026).

## Performance, backup, platform (TC-PERF, TC-BAK, TC-PLAT)

Reference definition (D-086): reference ledger of 5,000 rows and file of 2,000 rows, p95 of 10 runs, import timed from the upload click to the completed commit. Reference environment for timing: a mid-range desktop computer, current desktop browser, the production-like CI job of ADR 0014 (exact production image, throwaway database of the same major version, fixed runner size; absolute times are compared with the bound and with the previous run to catch regressions), warm and cold cache measured separately, 10 runs, the 95th percentile is judged. There is no staging copy (D-060). [QR-17]

**TC-PERF-001** Dashboard for a year of data under 3 seconds  
Pri: P1 | Level: E (measured) | Req: NFR-PERF-01#1 | Data: DS-LV1 N=5,000 (and a 10,000-row variant)  
Steps: open the dashboard for the whole year; change period to a month; change a filter; switch grouping; open the matrix and charts.  
Expect: the first render of the year view completes in under 3 seconds (p95 of 10 runs) with all totals correct against the oracle; each interaction answers within the same bound; the 10,000-row variant is within the bound or reported as a risk before M9.

**TC-PERF-002** Import of a 2,000-row file under 30 seconds  
Pri: P1 | Level: E (measured) | Req: NFR-PERF-01#1 | Data: DS-LV1 N=2,000 as a Cal-style file  
Steps: upload, wait for the preview, confirm, wait for completion.  
Expect: upload to preview and confirm to completion each finish so that the total is under 30 seconds (p95); counts: 2,000 rows read, all new on an empty store, 0 unparseable; re-import of the same file reports 2,000 duplicates in under 30 seconds as well. Totals equal the oracle (expense 488,872.33; income 97,191.20 for the first 2,000 rows).

**TC-PERF-003** Stress: 20,000 rows  
Pri: P3 | Level: E (measured) | Req: NFR-PERF-01 | Data: DS-LV1 N=20,000  
Expect: informational: dashboard and filter response times recorded; no timeout, no incorrect totals (expense 4,885,330.72; income 986,412.60); result noted as headroom.

**TC-PERF-004** Charity computation on a large ledger  
Pri: P2 | Level: I | Req: NFR-PERF-01 | Data: DS-LV1 N=5,000, 5 years of data  
Expect: the charity view (month and year, with the running balance) renders within the dashboard bound; values equal the oracle.

**TC-BAK-001** Automatic backup at least daily [no RPO/RTO is tested: D-068]  
Pri: P0 | Level: I+M | Req: NFR-BAK-01, NFR-BAK-01#4 | Data: the production backup job records (timestamps and sizes only, checked by the owner or an uptime-style report) and the CI backup job on synthetic data  
Expect: over a 3-day observation window an encrypted off-site copy exists for each day (free independent storage, D-052), with a verifiable timestamp; a missed backup raises an alert/notification to the owner; backup artifacts are protected (encrypted at rest, access restricted) [QR-16].

**TC-BAK-002** Restore recovers ledger, rules, categories, settings  
Pri: P0 | Level: I+M | Req: NFR-BAK-01#1 | Data: DS-CORE plus rules, a category change, settings (extra 5, language, opening balances), import history including one undone batch, audit entries  
Steps: take a backup; destroy the store; restore into a clean environment following the documented runbook.  
Expect: ledger rows (33) with their category, flag, notes, approval, effective dates and IDs; rules in order; categories and mapping; settings; import history (undone batch still undone); audit trail; users can log in. The dashboard totals and charity figures equal those recorded before the backup (spot-check TC-DASH-006(3), TC-CHR-033). The drill is timed and the time recorded.

**TC-BAK-003** The user can retrieve a full copy of their data  
Pri: P1 | Level: E | Req: NFR-BAK-01 [QR-16] | Data: DS-CORE  
Expect: a documented way exists to download a complete copy of the data (ledger, rules, categories, settings, history) in a readable format; the copy opens and its row count and totals equal the application's. The PRD lists "data export" as Later while NFR-BAK-01 requires a retrievable full copy: the owner confirms the intended scope.

**TC-BAK-004** Backups contain no uploaded files and no more than the application holds  
Pri: P0 | Level: I | Req: FR-IMP-11#1, NFR-BAK-01 | Data: canary file  
Expect: see TC-IMP-056; no credential or secret is inside a backup artifact in clear text.

**TC-PLAT-001** Every V1 function works in the supported browsers with nothing installed  
Pri: P0 | Level: E | Req: NFR-PLAT-01#1, NFR-PLAT-01#2, D-040 | Data: full E2E suite  
Expect: the full end-to-end suite passes on Chrome (current major) at the desktop and the mobile viewport (D-094, D-095; at the mobile viewport only the read-only journeys, D-096); no plug-in, extension, installer or "install app" prompt is required for any function; no service-worker/offline-install prompt appears.

**TC-PLAT-002** The supported browser list is documented and used by the acceptance run  
Pri: P1 | Level: M | Req: NFR-PLAT-01#2 | Data: architecture overview  
Expect: the overview lists browsers and minimum versions; the V1 acceptance report states the browser versions actually used and they match the list.

**TC-PLAT-003** Desktop-sized windows  
Pri: P2 | Level: E | Req: NFR-USE-01#1 | Data: DS-CORE  
Steps: open the key screens of the end-to-end journeys at 1024x768 and 1920x1080 (D-098); at the mobile viewport, sign-in, dashboard and charity widget only (D-096).  
Expect: every screen is usable (no clipped controls, no horizontal scrolling of the page body except inside wide tables, dialogs fit, primary actions reachable) at each size; editing screens at mobile size are out of scope (D-096).

**TC-PLAT-004** Accessibility basics  
Pri: P2 | Level: E+M | Req: FR-DASH-09#3, NFR-USE-01 [QR-28] | Data: DS-CORE  
Expect: automated accessibility scan on dashboard, ledger, import, undo and charity shows no serious violations; every interactive control is reachable and operable by keyboard; text contrast meets WCAG 2.1 AA (D-086); status is never conveyed by color alone (approval, refund, effective-date markers, over/under-paid).

## Exact money (TC-MONEY), backup details, hosting gates, sign-in (round 2: D-044, D-050 to D-053, D-060)

**TC-MONEY-001** Exact decimal arithmetic everywhere; no binary floating point  
Pri: P0 | Level: U+I | Req: NFR-MONEY-01#1, BR-29, D-044 | Data: DS-LV1 N=5,000, DS-CHR-ROUND  
Steps: (1) property test: for random sets of 2-decimal amounts the sum of rows equals the exact-decimal oracle digit for digit, in any order of summation; (2) static check of the calculation code, queries and migrations for rounding or floating-point operations on money (round, ceil, floor, float casts, floating-point parse or format calls); (3) API contract: money values travel as decimal strings.  
Expect: zero differences from the oracle; the static check finds none (a display formatter is allowed only on the display side and never read back); money is never a floating-point number in an API response.

**TC-MONEY-002** Amounts from provider files are taken exactly as written  
Pri: P0 | Level: U | Req: NFR-MONEY-01#2, FR-IMP-09#2 | Data: imp-precision, imp-discount-a ("1,234.50")  
Expect: "1,234.50" -> 1234.50; "12.350" -> 12.35; "420.5" -> 420.50; the stored amount equals the file text value exactly; nothing is rounded on import (12.345 is rejected: TC-IMP-065).

**TC-MONEY-003** The PRD's invented examples hold exactly  
Pri: P0 | Level: U | Req: NFR-MONEY-01#3, FR-CHR-03#4, FR-CHR-03#5 | Data: DS-CHR-ROUND  
Expect: see TC-CHR-041 (100.03 -> 10.003 / 10.003 / 20.006; two months 40.012).

**TC-MONEY-004** Parts equal the whole and the balance is the same in monthly and yearly views  
Pri: P0 | Level: I | Req: NFR-MONEY-01#4, FR-CHR-10#1 | Data: DS-LV1 N=5,000 with flagged rows, DS-CHR-C3, DS-CHR-ROUND  
Expect: for every month and every period: ma'aser + extra = required exactly (C3: 123.456000 + 152.344704 = 275.800704); a period total equals the exact sum of its months; the running balance after month m in the monthly view equals the yearly view's balance at m with zero difference (TC-CHR-026); chart values equal table totals for fractional data.

**TC-MONEY-005** Display convention: as many decimals as needed, 2 to 6, nothing hidden  
Pri: P1 | Level: E (golden screenshots) | Req: NFR-MONEY-01#5, FR-SET-03#1, D-053 | Data: DS-CHR-C3, DS-CORE, DS-CHR-ROUND  
Expect: 1,600.00 shows as 1,600.00; 275.800704 as 275.800704; 20.006 as 20.006; 12.3 as 12.30; no value shows more than 6 decimals or trailing zeros beyond 2; transaction amounts always show 2 decimals; a non-zero fraction is never hidden or dropped; columns align on the decimal point; chart hover/focus and the text equivalent show the exact value; the display never feeds back into calculations (change locale or format: stored and totals unchanged).

**TC-MONEY-006** More than two decimals in a file is rejected, never rounded  
Pri: P0 | Level: U | Req: NFR-MONEY-01#6, FR-IMP-09 | Data: imp-precision  
Expect: see TC-IMP-065 (reason `amount_precision`, line number, no rounding).

**TC-BAK-005** The daily off-site copy is encrypted before it leaves, the key is only the owner's  
Pri: P0 | Level: I+M | Req: NFR-BAK-01#2, D-052 | Data: canary data (DS-CORE with canary descriptions); the backup job in the production-like CI job  
Expect: the produced off-site artifact contains no readable canary (not even file-name or description canaries); it can be decrypted only with the owner's key; no decryption key exists on the host, in the repository, in logs or in the CI configuration (scan); the restore drill in the production-like CI job uses a throwaway key and succeeds.

**TC-BAK-006** The app shows the age of the last full-copy download and a banner when the daily copy fails  
Pri: P1 | Level: E+I | Req: NFR-BAK-01#3, D-052 | Data: simulated failure of the backup job; controllable clock  
Expect: the settings or status page shows "last full copy downloaded N days ago" (or "never"); after a simulated failed daily backup a visible banner appears for both users and disappears after the next successful run; the banner contains no data and no file or account names.

**TC-HOST-001** Gate: a restore drill has passed before the first real file  
Pri: P0 | Level: M+I | Req: NFR-HOST-01#1, NFR-BAK-01#4, D-050 | Data: gate record  
Expect: a recorded restore drill (backup restored into a throwaway database, ledger, rules, categories, settings and history verified: TC-BAK-002) exists with date and result before the first real import; the record holds pass/fail and counts only.

**TC-HOST-002** Gate: provider terms re-read and the date recorded  
Pri: P0 | Level: M | Req: NFR-HOST-01#2 | Data: gate record  
Expect: the record states, for each hosting and backup provider, that the current free-tier terms, privacy policy and data-processing terms were re-read, with the date.

**TC-HOST-003** No real file is imported while a gate is not recorded as passed  
Pri: P0 | Level: I+E | Req: NFR-HOST-01#3 | Data: production-like CI job with the gate flags unset/set  
Expect: with either gate unrecorded the production import (real-data mode) is refused with a clear message and writes nothing; with both recorded it is allowed; the synthetic seed import in CI is unaffected. [mechanism for the gate flag: Architect]

**TC-HOST-004** No staging copy and no custom domain in V1  
Pri: P2 | Level: M | Req: NFR-HOST-01#4, D-060, D-061 | Data: architecture overview and deployment settings  
Expect: the documented environments are Local, CI and Production only; the application is served from the host-provided address; no staging service is configured; the document set says so consistently.

**TC-AUTH-001** A Google account that is not on the allow-list gets no data  
Pri: P0 | Level: I+E | Req: NFR-AUTH-01#1, NFR-PRIV-01#1 | Data: simulated identity provider (no real Google credentials in tests)  
Expect: a sign-in by an identity not on the allow-list ends on a "not authorized" page; no session is created; no transaction, category, rule or setting is returned to it by any page or endpoint; the attempt is logged without the e-mail or any financial data.

**TC-AUTH-002** Adding or removing an allow-listed account is audited  
Pri: P1 | Level: I | Req: NFR-AUTH-01#2, NFR-AUD-01#2, NFR-AUD-01#4 | Data: two allow-listed identities  
Expect: adding and removing an identity each create an audit entry (who, when, action; the identity value stored as the account reference without being logged); a removed user loses access at once (existing session rejected); the allow-list change itself needs a signed-in allow-listed user.

**TC-AUTH-003** Unauthenticated requests return no data; the app stores no passwords  
Pri: P0 | Level: I | Req: NFR-AUTH-01#3, NFR-PRIV-01#1, D-051 | Data: route inventory  
Expect: as TC-PRIV-001; additionally the schema and logs contain no password or password hash fields for the V1 sign-in path (the specified fallback is not built).

## Round 4 (D-072, D-077, D-069, D-064)

**TC-AUD-009** The history of a transaction shows every change in order  
Pri: P0 | Level: I+E | Req: FR-HIS-01#1, NFR-AUD-01#1, D-077 | Data: DS-CORE (C02)  
Steps: as `owner`: change the category of C02 Groceries -> Eating out with a reason; change the flag 0 -> 1; add the note "check"; set the effective date; approve; as `spouse`: unapprove. Open the history of C02. Then open the history views of a rule, a category, a template, a setting (extra percentage), an opening balance and an account.  
Expect: the transaction history lists six entries in time order, each with who, when, the action, the previous value, the new value and the reason when one was given (only the first has one); classification, flag, notes, effective date and approval state are all covered and nothing else appears; each of the other items has a history view with the same columns and its own changes.

**TC-AUD-010** The history is filterable and sortable like every list  
Pri: P2 | Level: E | Req: FR-HIS-01#2, FR-XC-01#1, FR-XC-01#2 | Data: the entries of TC-AUD-009 plus 30 generated entries by both users  
Expect: every column (time, user, action, entity, field, previous value, new value, reason) sorts ascending and descending and has a type-appropriate filter; filters combine with AND; clearing them restores the full list; sorting is stable (TC-XC-012); Hebrew values sort with locale collation.

**TC-AUD-011** Restoring a previous value sets the field and writes a new audit entry  
Pri: P0 | Level: I+E | Req: FR-HIS-02#1, D-077 | Data: DS-CORE (C02 after the changes of TC-AUD-009, without the approval)  
Steps: in the history of C02 choose the earlier category value Groceries and restore it; then restore the earlier flag value 0.  
Expect: only the chosen field changes (category back to Groceries; the note, the effective date and the other fields are untouched); a new entry is appended: action "restore", previous Eating out, new Groceries, actor and time; the older entries are unchanged and still listed; the restore of the flag likewise; a restore to the value the field already has does nothing and writes no entry.

**TC-AUD-012** Restoring on an approved transaction is an explicit choice, audited, and keeps it classified  
Pri: P0 | Level: I+E | Req: FR-HIS-02#2, FR-APR-06#1, FR-APR-06#3, FR-APR-01#4 | Data: DS-CORE with C27 approved after one earlier category change; DS-APR P1  
Steps: restore the earlier category of the approved C27; restore the earlier note; on P1 (approved, previously Unclassified) try to restore the category "Unclassified".  
Expect: the first two restores are allowed, the screen shows that the transaction is approved, it stays approved and each writes an audit entry; the restore on P1 is refused with the message to unapprove first and changes nothing (TC-APR-016); no approved row is ever unclassified.

**TC-AUD-013** Restoring a category that has since been cancelled is refused  
Pri: P1 | Level: I+E | Req: FR-HIS-02#3, FR-CAT-05, D-077 | Data: DS-CORE; C02 changed Groceries -> Eating out; then "Groceries" cancelled with replacement (TC-CAT-010)  
Expect: restoring Groceries on C02 is refused with a message that the category is cancelled; nothing changes and no audit entry is written; restoring a non-category field is unaffected; after reactivating the category (TC-CAT-018) the restore succeeds.

**TC-AUD-014** The audit covers every listed kind of change and event  
Pri: P0 | Level: I | Req: NFR-AUD-01#4, NFR-AUD-01#2, D-077 | Data: DS-CORE, two allow-listed identities (simulated)  
Steps: perform one change of each kind: transaction classification, flag, note, effective date, approval; a rule; a category; a template; a setting including the extra percentage; an opening balance; an account nickname; an import commit; an import undo; a sign-in; a sign-out; adding and removing an allow-listed user.  
Expect: each leaves one audit entry with actor, time, entity and previous and new values where a value exists; the extra-percentage entry holds both percentages; the sign-in and user-management entries hold the actor and action but no e-mail address or token in the log text (TC-AUTH-002); none of the entries contains file content or the file name (TC-AUD-005); the list in the PRD is complete: a change kind that is missing from the audit fails the case.

## Round 4: privacy, hosting, sign-in (D-072, D-064, D-069)

**TC-PRIV-004** No real data in the repository, the documents or a builder session's input  
Pri: P0 | Level: I+M | Req: NFR-PRIV-02#1, D-072 | Data: the repository at the PR head; a planted invented canary (a Luhn-valid 16-digit number, a 9-digit identifier and a file named like a real export) in a scratch copy  
Steps: run `scripts/check-docs-sensitive.sh` on the repository and on the scratch copy; list files with spreadsheet or archive extensions and compare them with the fixture recipes (fixtures/README section 9); review the PR file list for file types that are never fixtures.  
Expect: the script prints `ok` on the repository and fails on the scratch copy naming the canary files; no spreadsheet, archive or export file is committed except generated-by-recipe test files created at test time; fixtures and documents hold invented values only; this check runs in CI on every PR.

**TC-PRIV-005** The real history is loaded only by the owner, in the application  
Pri: P0 | Level: I+M | Req: NFR-PRIV-02#2, FR-MIG-01#7, NFR-HOST-01#3, D-072, D-080 | Data: route and script inventory; production-like CI job  
Expect: the only way to load the real 2026 history is the in-app migration upload (TC-MIG-033), which needs a signed-in allow-listed user and is refused while a hosting gate is unrecorded (TC-HOST-003); no seed script, command or endpoint reads real files; the CI seed uses invented data only; the acceptance plan assigns the real run to the owner (TC-MIG-017) and records pass/fail and counts only.

**TC-HOST-005** A new version reaches production only when the owner presses the deploy button  
Pri: P1 | Level: M | Req: NFR-HOST-01#5, NFR-HOST-01#4, D-064 | Data: hosting settings, the production version indicator, the release checklist  
Steps: merge a trivial change to the main branch; wait; read the version running in production; press the deploy button; read the version again; perform the short acceptance checklist.  
Expect: automatic deploy is off in the hosting settings; production keeps its old version after the merge; after the button press production shows the new version; the checklist exists, is short, and its outcome (pass or fail) is recorded for each release; there is no staging copy (TC-HOST-004), so the checklist is the release safeguard.

**TC-AUTH-004** A user stays signed in 8 hours without use and at most 30 days in a row  
Pri: P1 | Level: I | Req: NFR-AUTH-01#4, D-069 | Data: simulated identity provider; controllable clock  
Steps: sign in; request a page at 7 h 59 min of inactivity, then again after another 7 h 59 min; in another session stay inactive for 8 h 01 min; in a third keep using the app every hour for 30 days and 1 minute; sign out in a fourth and replay its cookie.  
Expect: activity within 8 hours keeps the session alive (the idle window restarts); 8 h 01 min of inactivity ends it and the next request goes to sign-in; continuous use ends the session at 30 days from sign-in, however active; logout revokes the session on the server so a replayed cookie gets no data; the session cookie is not readable by scripts and travels only over HTTPS.

**TC-AUTH-005** Sensitive actions ask Google to confirm again when the last sign-in is older than 15 minutes (a large category change is more than 50 affected transactions, D-088)  
Pri: P0 | Level: I+E | Req: NFR-AUTH-01#5, D-069 | Data: simulated identity provider with a max-age check; controllable clock; DS-CORE; a ledger with more than 50 transactions in one category  
Steps: at 14 minutes after sign-in and again at 16 minutes try each of: undo an import, add or remove an allow-listed user, download a full copy, change the extra percentage, cancel or re-parent a category that affects more than 50 transactions, and (as a control) edit a note and cancel a category that affects 50 or fewer transactions.  
Expect: at 14 minutes each sensitive action runs without a prompt; at 16 minutes each is held and the user is sent to confirm with Google; the action runs only after a successful confirmation and not at all after a failed or abandoned one (ledger and settings unchanged, nothing audited as done); the ordinary edit and the small category change (50 or fewer affected transactions) never ask; direct requests are held the same way.

**TC-AUTH-006** The application is reachable over HTTPS only, with HSTS, and repeated failed sign-ins are slowed down  
Pri: P1 | Level: I | Req: NFR-AUTH-01#6, D-069 | Data: production-like CI job (production image); simulated identity provider  
Steps: request the plain-HTTP address; read the response headers of a page; start the sign-in 11 times from one address within 10 minutes; make 6 sign-in attempts by an identity not on the allow-list within an hour; sign in as an allow-listed user from another address.  
Expect: plain HTTP is redirected to HTTPS or refused; HSTS is sent with a one-year lifetime; the 11th sign-in start is answered with a clear message and a retry time (limits of ADR 0022: 10 per 10 minutes per address; 5 per hour for a non-allow-listed identity, then a 15-minute block); the attempts are logged by reason only, without the e-mail address; an allow-listed user from another address is unaffected; the throttle counters are not a way to learn which accounts exist.

## Changelog

- 2026-12-17: Tested browsers are Chrome only, desktop and mobile viewport (D-094); supported browsers unchanged pending Q-084.
- 2026-12-17: Owner answers Q-084 to Q-088 applied (D-095 to D-099).
