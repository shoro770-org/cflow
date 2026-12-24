# cflow architecture overview
Status: accepted
Date: 2026-12-17
Owner: software architect

This page describes the design as it is intended for V1. Decisions and reasons are in
`docs/architecture/adr/`; entities in `data-model.md`; sequencing in `build-plan.md`.

## 1. Components

```
 Household browser (Chrome: current and previous major; desktop and Android)
        |  HTTPS, cookie session
        v
 +--------------------------------------------------------------+
 |  One Docker container (single instance), free-first EU host  |
 |   Node server (Fastify)                                       |
 |    - serves the built React SPA                               |
 |    - JSON API (zod contracts)                                 |
 |    - command layer: authorize -> change -> audit (one tx)     |
 |    - import module (in-memory upload staging)                 |
 |    - jobs: daily encrypted backup (token-triggered)           |
 |    - packages/domain: pure rules (ID, classify, charity, ...) |
 +-----------------------------+--------------------------------+
                               | SQL (TLS)
                      PostgreSQL (Neon free tier, Frankfurt)
                               |
          daily: app-built export -> age encryption -> free object storage

 Later, separate runtime:  Collector (bank pull) --parsed rows, ingest-only token--> app import API
 Later, inside the server:  ai-gateway (reads an allow-listed view; outputs suggestions only)
```

Client: React SPA with a generic data table driven by the column registry (ADR 0016), Mantine
components with RTL, react-i18next (Hebrew in V1; language and direction are settings),
Recharts for the three basic charts plus a text/table equivalent. The client has no business rules:
previews and totals come from the server.

## 2. Where user data lives

Only in the production PostgreSQL database (and its backups): transactions, categories, rules,
templates, settings, opening balances, import-batch metadata, audit trail, users and sessions.
Uploaded files are never stored anywhere. Real data is never in the repository, docs, CI or any
Claude session. Development and CI use a synthetic seed.

### Whose data a request works on (ADR 0023)
Every user has their own data set. The session says whose data set is open (`session.ownerId`, today always the signed-in user). A read route calls `readAs(sql, request, ...)` (`apps/server/src/db/owner.ts`): one read-only database transaction that first sets `cflow.owner_id`. A command (`run` in `apps/server/src/command`) sets the same value at the start of its transaction. The value ends with the transaction, so a pooled connection never carries it to the next request. Import, undo and migration locks include the owner, so users never wait for each other; without an open data set the lock fails. A route that queries the ledger without going through one of the two sees no rows.

The server connects as the database role `cflow_app`, which owns nothing; the release step uses another role (data model, "Database roles").

The wall itself is in the database (M10-04): row-level security on the nine ledger tables shows `cflow_app` only the open data set, so queries carry no owner filter and a forgotten one returns nothing. At start-up, outside local development, the server refuses a role that this would not limit. A new route joins the list in `apps/server/test/isolation.test.ts` (TC-PRIV-007), or that test fails.

## 3. Data flow: import (FR-IMP)

1. User picks provider (and account), uploads .xlsx/.csv. The server reads it in memory, validates type and size, parses in a worker (one file at a time, uploads counted per user, ADR 0022), drops the bytes.
2. Template mapping turns rows into parsed rows; bad rows are listed with row number and reason. Code (M2-02): `apps/server/src/import` (`parseUpload` runs `parseCore`: size and signature check, encoding, `exceljs`/`csv-parse`, template mapping to `ParsedRow`, in a worker thread with a timeout and a memory cap). Provider templates are data under `apps/server/src/import/templates/` (M2-03: Max); the schema validates date patterns, the preamble digits pattern, billing-date use and column uniqueness; a charge currency other than the template's is an unparseable row, and an unverified transaction type is a warning (`unknown_transaction_type`).
3. IDs are computed (ADR 0013): normalized description, content key, occurrence numbers.
4. Parsed rows wait in memory (15 minutes) and the user sees the preview: new, duplicate, unparseable, identical-row groups, warnings, and an informational "zero amount" line (zero-amount rows are stored like any row and change no total, D-088). Cancel or timeout discards everything. Code (M2-04): `apps/server/src/import/staging` (`StagingStore` Map keyed by a random per-user token with a 15-minute TTL, purged on cancel, expiry and logout; `buildPreview` asks the ledger read-only questions through `LedgerReader`; routes `POST /api/import/preview` (raw body, actions `import.stage`), `GET` and `DELETE /api/import/preview/:token` (`import.cancel`)). UI (M2-06): `apps/web/src/features/import` (route `/import`: file and provider, preview, report); `GET /api/import/options` lists the providers (with template readiness) and the household's accounts by nickname; the file name goes up only with the commit.
   Commit (M2-05, `apps/server/src/import/commit.ts`, `POST /api/import/commit` with the preview token and the file name, action `import.commit`): the token is single-use; one database transaction under an advisory lock per data set and provider recomputes the duplicates, inserts only the new rows, each classified by the stored rules read in the same transaction (M3-03: `loadClassifier` once per commit, then the engine of section 4: a match stores the rule's category, its ma'aser flag, source `rule` and the rule id; no match stores Unclassified, flag 0, source `default`; rows the file shares with the ledger are skipped and never reclassified; every new row is unapproved), writes the import batch (counts, file dates, first and last parsed row, a report of row numbers, reason codes and ids, template snapshot) and one audit entry per added row plus one batch summary sharing an operation id. A duplicate row is never touched, except that a `legacy` row whose ID the file holds becomes `confirmed` (audited). The adoption step (M8-06, ADR 0021: `packages/domain/src/identity/adoption` holds `looseKey`, `classifyPair` and `proposeAdoptions`; `apps/server/src/import/staging/adoption.ts` reads the unmatched legacy candidates) adds `adoption` to the preview (counters, and per group the side-by-side pairs with a character-level diff of the loose keys); the commit body may carry `adoptions` (file line and legacy ID of each pair the owner confirmed), the commit refuses with 409 `adoption_changed` any pair that its own recomputation under the lock does not propose, and each confirmed pair is one audited `rekey` of the legacy row (no new row, classification and approval kept) in the same transaction. The preview and the commit share one computation (`buildPreview`); the identical-row group report also lists groups where the ledger holds more copies than the file (R-007).
5. On confirm, one database transaction under a lock of the data set and the provider: insert only new rows, classify only those rows, derive type/refund, create the batch record (file name, date range, export time, first/last row, counts, report) and audit entries. Duplicates are never touched.
6. Undo removes a whole batch after the row-level warning (manually changed and approved rows listed), keeps the batch as `undone` with reason, who and when. Code (M2-07a): `apps/server/src/import/undo` (`previewUndo` computes the warning on the server: row count, modified rows, approved rows, effective-dated rows with both dates, and the later batches that skipped some of these rows as duplicates (D-075); `undoImport` is the action `import.undo`) and `apps/server/src/import/history` (`GET /api/import/history/:id`, `GET /api/import/history/:id/undo-preview`, `POST /api/import/history/:id/undo`). Screens (M2-07b, `apps/web/src/features/import/history`): the import page has a history tab (route `/import/history`, the generic table over the `history` view, newest first, quick views all, active and undone), a details drawer per import and the undo dialog, offered only for an active import. The list of batches is the registered view `history` (`HISTORY_VIEW` in `packages/contracts`, served by the generic `/api/views/history/*` endpoints, so every field sorts and filters). The undo request must carry the counts of the warning (rows, modified, approved, effective-dated) as the explicit confirmation; a missing confirmation is refused (400 `confirmation_required`), a confirmation that no longer matches the stored rows is refused (409 `confirmation_stale`), and an undone batch is refused (409 `already_undone`) without a new audit entry. It takes the same advisory lock as the commit (data set and provider), deletes the rows and marks the batch in one transaction, and writes one audit entry per removed row (old category, flag, note and approval for modified or approved rows) plus one summary with the ids of the modified and approved rows, sharing an operation id. Interim definition (M3 refines it): a row is "manually modified" when `classification_source = 'manual'` or its flag is set or it has a note.

## 4. Classification engine

Pure function in `packages/domain`: rules are two ordered lists (income, expense); matching is case-insensitive substring on the normalized description (the seeded "bit"/"paybox" system rules match whole words only, D-062), first match wins, no match gives `unclassified` with source `default` (no guessing). The seeded payment-app rule sits first and yields `unclassified`. Only active categories can be assigned. `deriveTypeAndRefund` then fixes type and refund indicator from the direction and the KIND of the category the row lands in (credit into an income-side category is income, into an expense-side category a refund; D-043, data-model section 3). Manual classification sets source `manual` and is never overwritten. Re-apply works on a selection, produces a preview, skips manual rows and, by default, approved rows; including approved rows is an explicit option with a before/after preview.

Rules module (M3-02): `apps/server/src/rules` stores the two lists in the `rule` table (migration 0005): `repository.ts` is plain SQL, `index.ts` is the service (add, edit, move, delete through the command layer, one audit entry per change, action `rule.change`; a move or insert shifts the other rules of the list in the same transaction), `routes.ts` serves `GET /api/rules` (filter by list, keyword text, sub or parent category), `POST /api/rules`, `PATCH /api/rules/:id`, `POST /api/rules/:id/move` and `DELETE /api/rules/:id`, and `loadClassifier` hands the stored rules to the engine above. Shapes live in `packages/contracts/src/rules.ts`. A rule edit never touches a stored transaction (FR-RUL-03). Re-apply (M3-06, `apps/server/src/rules/reapply.ts` and `reapply-routes.ts`, action `rule.reapply`): `POST /api/rules/reapply/preview` lists the rows of a scope (selection, period by original date, Unclassified or all) that the current rules would change, with before and after, and counts the rest as unchanged, skipped manual or skipped approved; `POST /api/rules/reapply` needs `confirm: true` and the previewed count (409 `preview_stale` when it no longer holds) and writes only rows whose category or flag changes, one audit entry per row plus a summary. Approved rows change only with "include approved" and the previewed approved count, and never to Unclassified. Work queue (M3-05a, server): the queue is the `ledger` view filtered to the Unclassified category and sorted by date, so its count is the dashboard indicator; `POST /api/transactions/classification` assigns one category (and optionally one flag) to selected rows in one transaction (action `transaction.classify`, `confirm: true` for more than one row; rows become manual, approved rows are skipped and listed, a check failure on any row refuses the whole request; one audit entry per changed row plus a summary, a reason kept only where the old category was not Unclassified, D-039); `GET /api/rules/match-count` counts the rows a candidate keyword would match (queue and other) with the engine's matching, for "create a rule from this fix", which then uses `POST /api/rules` and the single-row classification. Work queue screen (M3-05b, `apps/web/src/features/queue`): route `/queue` (nav item with the live count, the same count as the Overview indicator, which now opens it), the generic table with a focused row and its classify strip (category, the flag preset to the one last used with that category, the credit's resulting type), approve-while-classifying through the approval route, an undo of the last assignment, bulk assignment, a rule from the focused row with the live match count and the earlier-rule warning, and the keyboard map of `docs/ux/screens/work-queue.md` section 8. Rule-order preview (M3-08a, UXD-06): `GET /api/rules/order` gives per rule the earliest earlier rule of its list that shadows it (domain `findShadowingRules`, `packages/domain/src/classification/order-preview.ts`), the rows it classified and the rows its keyword matches; `match-count` with a `position` also lists the existing rules that would win first for some of the candidate's rows. Rules screen (M3-08b, `apps/web/src/features/rules`): route `/rules` (nav item "Classification rules"), the two lists in tabs, search by keyword or category, a state filter and sortable columns (a sort, search or filter is a view only: drag, Alt+arrow and "move to position" are off until the real order is back), the tags system rule, whole word, shadowed by #N and matches nothing from `GET /api/rules/order`, the "affects" count, the description tester (the domain matcher in the browser, `normalizeDescription` and `keywordMatches`), add, edit and duplicate in a drawer with the live count, the earlier-rule warning and the duplicate-keyword block, a level 2 confirmation to move a system rule or delete a rule, the read-only history of a rule (`GET /api/rules/:id/history`) in the edit drawer, and the re-apply dialog (scope unclassified, period or all; preview, "include approved", confirm, summary).

Clearing the manual mark (M3-04, FR-RUL-11#3, action `transaction.clear_manual_mark`, `POST /api/transactions/:id/clear-manual-mark`, code in `apps/server/src/transactions`): the stored rules classify the row at once with the engine above; one audit entry holds the previous source, category and flag. An approved row stays approved (a direct edit, D-035), but the clearing is refused when the rules would make it Unclassified (FR-APR-06). A row that is not manual changes nothing. The re-apply treats an approved row whose rule target is an Unclassified category like one with no match: skipped, never changed.

## 5. Approval and date-basis handling

Approval: a column on the transaction. All bulk and automatic paths (re-apply, rule edit, settings) go through repository functions that exclude approved rows unless the command carries the explicit "include approved" choice; re-parenting and cancelling a category touch no transaction at all (the parent is derived and cancelled categories roll up at read time, D-045/D-046, ADR 0018); a database trigger is the last line of defense (ADR 0003). Direct single-row edits of an approved row are allowed, stay approved and are audited. Restore of a previous value (M3-09, FR-HIS-02): `POST /api/transactions/:id/restore` with `{ entryId, field }` (action `transaction.restore`) sets the category, ma'aser flag or notes of one row back to the `old` value of one audit entry of that row, through the same checks as a direct edit; an approved row stays approved, a restore to the current value writes nothing, and the restore is a new audit entry with `details.restoredFrom`. History of other items (FR-HIS-01): `apps/server/src/history` reads the audit entries of one item oldest first with who, when, action, previous and new value and reason, category ids also shown by their current names; it serves `GET /api/transactions/:id/history`, `GET /api/rules/:id/history` and `GET /api/categories/:id/history` (a deleted rule or category keeps its history). Restore from a rule or category history is not built yet. Unclassified rows cannot be approved. Migrated classified rows arrive approved. Code (M3-07a): `apps/server/src/approval` serves `POST /api/approval/approve/preview`, `POST /api/approval/approve`, `POST /api/approval/unapprove/preview` and `POST /api/approval/unapprove` (actions `transaction.approve` and `transaction.unapprove`); the guard of invariant 4 is migration 0006. Web (M3-07b): `apps/web/src/features/approval` holds the client, the level 2 dialog (preview counts, skipped unclassified rows listed, "by original date" for a period, a stale preview reloaded and asked again) and the result line whose undo is the opposite action on the changed rows as a selection; the Transactions header acts on the page's period, its bulk bar on selected rows, the drawer on one row at once, and the import report and history on a whole import.

Categories: a transaction stores only its sub category. Re-parenting applies to all transactions at once. A category can be cancelled with a replacement: it can no longer be assigned, old transactions keep it, and reports, filters and charts roll them up under the replacement (previewed and audited, ADR 0018). The category service reaches the rules through its `RuleStore` port; the app wires `dbRuleStore` (`apps/server/src/rules/store.ts`), so a cancel moves the rules of the cancelled category to its replacement and "restore these rules" moves them back, in the category's transaction; a move that would put a flagged rule on a charity category is refused (D-118).

Date basis: every transaction has `original_date` (immutable; for cards the purchase date, D-047) and an optional `effective_date` (set by the user, or automatically at import to the billing date of an installment row, ADR 0019). Queries take a `dateBasis` parameter (`original` default; `effective` = `coalesce(effective_date, original_date)`); the cash-flow view defaults to effective. Identity, dedupe, charity periods and migration reconciliation always use the original date.

## 6. Charity calculation

Pure, exact integer functions (ADR 0015, D-044: nothing is ever rounded): base = flagged income minus net flagged expenses over the period by original date; ma'aser 10% and extra (setting, default 10%) are integer products in a finer unit (no division), so a period equals the exact sum of its months; donated = net charity-category expenses; running balance = opening + cumulative (required - donated). Because everything is linear and exact, the charity figures work for any date range (a custom range included, D-063): the balance carried into a range is opening + everything before its first day. Nothing is stored; amounts travel as decimal strings; the display shows as many decimals as needed so no fraction is hidden (option A, Q-039). Changing the extra percentage shows a before/after per period and needs confirmation.

State after M4: the charity figures are computed in two places that must agree: the pure functions in `packages/domain` (exact `Micro`, per month and per year) and the SQL aggregates in `apps/server/src/query/charity.ts` (served by `charity-routes.ts`); a cross-check test proves them equal on DS-CORE and the LV1 seed. The web side is `apps/web/src/charity` (widget, screen, drill-down). The setting keys `extra_percentage_hundredths` and `opening_charity_balance_minor` are read at query time; only the first has an edit path (M6-03).

## 7. Secrets and AI

V1 has no bank credentials. System secrets (database URL, session key, Google sign-in client secret) exist only in the host's secret settings, entered by the owner; Claude sessions have no production access; GitHub holds only a harmless backup trigger token. The later automatic pull is a separate collector with its own secret scope that submits parsed rows through an ingest-only token (ADR 0005). A later AI gateway reads only an allow-listed view and returns suggestions, never changes (ADR 0007). No AI function and no outbound data to an AI provider exists in V1.

## 8. Security and privacy summary

Sign in with Google (OpenID Connect, allow-list of the invited users, identity key `sub`; own passwords plus TOTP kept as the specified alternative, ADR 0004), own server-side sessions, CSRF protection, security headers, closed CORS, rate limiting; every mutation is a named Action through one command layer (permission-ready, ADR 0004); append-only audit trail (ADR 0009); allow-list logger, no file names or financial values in logs, no third-party trackers (ADR 0006).

## 9. Backups

Free layers (ADR 0008): the app builds an encrypted export daily (age, owner's public key) and uploads it to a free object-storage bucket with a write-only key; an in-app "download full copy" of the signed-in user's own data (ZIP of CSV and manifest; ADR 0023); the database host's short recovery window. Restore runbook and a restore drill that gates any real data.

## 10. Supported browsers (NFR-PLAT-01, D-040)

Supported browser: Google Chrome, current and previous major version, on desktop and on Android (D-095, D-104, ADR 0010); other browsers, Chrome on iPhone included, are expected to work but are not tested and not promised. Tested browser (D-094): automated runs use Chrome only (Playwright Chromium), at a desktop and a mobile viewport (the mobile viewport is an emulation, not a claim about iPhone or Android); real devices or other browsers only when a case needs them. On a phone only viewing is required (D-096).

## 11. Environments and deployment

Local, CI (including a production-like job with a migration rehearsal) and production; there is NO staging copy (D-060). Every change is a branch and a pull request that only the owner merges (a procedural rule: GitHub Free private repositories cannot enforce protected branches). Merging deploys nothing: the owner presses the production deploy button after each release, runs a short acceptance checklist and can roll back to the previous image. Hosting is free-first: Render Free web service plus Neon Free Postgres, both in Frankfurt, host-provided address (no custom domain, D-061), with a paid fallback of about 7 to 12 USD per month (ADR 0002). Migrations run as the release step; rollback by redeploying the previous image (ADR 0014). Which tests run per change: ADR 0020 and `code-area-map.md`.

## 12. Extension points

| Later feature | Where it plugs in |
|---------------|-------------------|
| Per-user permissions | `authorize` in the command layer; role column; Action catalog |
| AI analysis and category suggestions | `ai-gateway` module, allow-listed read view, suggestions table, provenance `ai_accepted` |
| Automatic pull | collector runtime + `import.submit` ingest token + `importRows` entry point |
| Cash-flow forecast | opening balances already stored per account; date-basis queries; installment billing dates (ADR 0019) |
| Alerts, period comparison, recurring charges | read-only queries over the same ledger, new registry views |
| Per-period extra percentage | settings with effective-from periods; charity functions already take a percentage per month |
| Other languages | i18n keys and direction setting |

State after M1: the server query layer (`apps/server/src/query`: column-registry-driven row, total, group and value queries, and the dashboard aggregates) and `packages/contracts/src/registry` (only the ledger view is registered) are built; the web app has the generic `DataTable` (`apps/web/src/table`, server paging of 50 rows, no virtualization) and the dashboard screens (`apps/web/src/dashboard`). `apps/server` depends on `packages/domain` (`deriveTypeAndRefund`, money). Charts (Recharts) arrive in M5.

State after M6: the web app has the Categories, Provider templates, Settings (language, direction, opening balances, extra percentage) and Users and full copy screens; the server adds `/api/categories`, `/api/templates`, `/api/settings`, `/api/accounts` and `/api/users` routes, all mapped to catalog actions (`template.validate` is new and memory-only). There is no persistent template store: templates are code, so the editor cannot save. No migration in M6.

## Changelog

- 2026-12-15: Initial draft (architect).
- 2026-12-16: Owner feedback round 1: free-first hosting and backups, Google sign-in recommendation, exact arithmetic, derived parent and category cancel with replacement, installments and purchase date, test impact selection (ADRs 0002, 0004, 0008, 0013, 0015, 0018, 0019, 0020).
- 2026-12-17: Import preview mentions the informational zero-amount line (D-088).
- 2026-12-20: Import commit under the advisory lock, batch metadata and audit (M2-05).
- 2026-12-20: Import undo, undo warning, history routes and the `history` view (M2-07a).
- 2026-12-21: Adoption step in the import preview and commit (M8-06, ADR 0021).
- 2026-12-21: Rules module and its routes in sections 4 and 5 (M3-02); category cancel retargets stored rules; approval routes (M3-07a); transaction restore endpoint (M3-09); the import commit classifies new rows by rule (M3-03); import history and undo screens (M2-07b).
- 2026-12-21: Approval screens on the web (M3-07b).
- 2026-12-21: Re-apply preview and confirm routes registered (M3-06).
- 2026-12-21: Work queue server side: bulk assignment and the rule match count (M3-05a).
- 2026-12-21: Work queue screen (M3-05b).
- 2026-12-17: Tested browsers are Chrome only, desktop and mobile viewport (D-094); supported browsers unchanged pending Q-084.
- 2026-12-17: Section 10 and the diagram aligned with D-094, D-095 (Chrome only) and D-097 (lighter CI cadence).
- 2026-12-17: Section 10 and the diagram: "mobile" means Chrome on Android only, iPhone expected to work, not tested (D-104).
- 2026-12-20: M1 state note (builder, M1 close).
- 2026-12-20: M4 state note (builder, M4 close).
- 2026-12-20: M6 state note (builder, M6 close).
- 2026-12-21: Clearing the manual mark (M3-04) and the re-apply skip of approved rows that would become Unclassified (M2/M3 close).
- 2026-12-22: Whose data a request works on, database roles (ADR 0023, M10-02, M10-03).
- 2026-12-22: Row-level security is on; the server checks its role at start-up (ADR 0023, M10-04, M10-05).
