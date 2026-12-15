# cflow architecture overview
Status: draft
Date: 2026-12-15
Owner: software architect

This page describes the design as it is intended for V1. Decisions and reasons are in
`docs/architecture/adr/`; entities in `data-model.md`; sequencing in `build-plan.md`.

## 1. Components

```
 Household browser (Chrome, Edge, Firefox, Safari: current and previous major)
        |  HTTPS, cookie session
        v
 +--------------------------------------------------------------+
 |  One Docker container (single instance), EU managed PaaS      |
 |   Node server (Fastify)                                       |
 |    - serves the built React SPA                               |
 |    - JSON API (zod contracts)                                 |
 |    - command layer: authorize -> change -> audit (one tx)     |
 |    - import module (in-memory upload staging)                 |
 |    - jobs: nightly encrypted backup                           |
 |    - packages/domain: pure rules (ID, classify, charity, ...) |
 +-----------------------------+--------------------------------+
                               | SQL (TLS)
                      PostgreSQL (managed, provider backups)
                               |
          nightly: pg_dump -> age encryption -> second provider (EU)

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
Uploaded files are never stored anywhere. Real data is never in the repository, docs, CI, staging or any
Claude session. Development and staging use a synthetic seed.

## 3. Data flow: import (FR-IMP)

1. User picks provider (and account), uploads .xlsx/.csv. The server reads it in memory, validates type and size, parses in a worker, drops the bytes.
2. Template mapping turns rows into parsed rows; bad rows are listed with row number and reason.
3. IDs are computed (ADR 0013): normalized description, content key, occurrence numbers.
4. Parsed rows wait in memory (15 minutes) and the user sees the preview: new, duplicate, unparseable, identical-row groups, warnings. Cancel or timeout discards everything.
5. On confirm, one database transaction under a per-provider lock: insert only new rows, classify only those rows, derive type/refund, create the batch record (file name, date range, export time, first/last row, counts, report) and audit entries. Duplicates are never touched.
6. Undo removes a whole batch after the row-level warning (manually changed and approved rows listed), keeps the batch as `undone` with reason, who and when.

## 4. Classification engine

Pure function in `packages/domain`: rules are two ordered lists (income, expense); matching is case-insensitive substring on the normalized description, first match wins, no match gives `unclassified` with source `default` (no guessing). The seeded payment-app rule sits first and yields `unclassified`. `deriveTypeAndRefund` then fixes type and refund indicator from direction, source kind (bank/card) and category kind (data-model section 3). Manual classification sets source `manual` and is never overwritten. Re-apply works on a selection, produces a preview, skips manual rows and, by default, approved rows; including approved rows is an explicit option with a before/after preview.

## 5. Approval and date-basis handling

Approval: a column on the transaction. All bulk and automatic paths (re-apply, rule edit, re-parent, settings) go through repository functions that exclude approved rows unless the command carries the explicit "include approved" choice; a database trigger is the last line of defense (ADR 0003). Direct single-row edits of an approved row are allowed, stay approved and are audited. Unclassified rows cannot be approved. Migrated classified rows arrive approved.

Date basis: every transaction has `original_date` (immutable) and an optional `effective_date`. Queries take a `dateBasis` parameter (`original` default; `effective` = `coalesce(effective_date, original_date)`); the cash-flow view defaults to effective. Identity, dedupe, charity periods and migration reconciliation always use the original date.

## 6. Charity calculation

Pure functions over monthly aggregates (ADR 0015): per month by original date, base = flagged income minus net flagged expenses; ma'aser 10% and extra (setting, default 10%) rounded half up to the agora; donated = net charity-category expenses; period = sum of months; running balance = opening + cumulative (required - donated). Nothing is stored; changing the extra percentage shows a before/after per period and needs confirmation.

## 7. Secrets and AI

V1 has no bank credentials. System secrets exist only in the host's secret settings, entered by the owner; Claude sessions have no production access. The later automatic pull is a separate collector with its own secret scope that submits parsed rows through an ingest-only token (ADR 0005). A later AI gateway reads only an allow-listed view and returns suggestions, never changes (ADR 0007). No AI function and no outbound data to an AI provider exists in V1.

## 8. Security and privacy summary

Argon2id passwords, TOTP (owner decision Q-027), server-side sessions, CSRF protection, security headers, closed CORS, rate limiting; every mutation is a named Action through one command layer (permission-ready, ADR 0004); append-only audit trail (ADR 0009); allow-list logger, no file names or financial values in logs, no third-party trackers (ADR 0006).

## 9. Backups

Provider daily snapshots with point-in-time recovery, plus a nightly encrypted dump to a second EU provider (30 daily, 12 monthly), plus an in-app "download full copy" (ZIP of CSV and JSON). Restore runbook and drill (ADR 0008).

## 10. Supported browsers (NFR-PLAT-01, D-040)

Desktop Google Chrome, Microsoft Edge, Mozilla Firefox, Apple Safari: the current and previous major version of each (ADR 0010). V1 acceptance runs on these; automated runs use Chromium, Firefox and WebKit engines.

## 11. Environments and deployment

Local, CI, staging (synthetic data, auto-deploy from `main`), production (manual deploy approved by the owner). Migrations run as the release step; rollback by redeploying the previous image (ADR 0014).

## 12. Extension points

| Later feature | Where it plugs in |
|---------------|-------------------|
| Per-user permissions | `authorize` in the command layer; role column; Action catalog |
| AI analysis and category suggestions | `ai-gateway` module, allow-listed read view, suggestions table, provenance `ai_accepted` |
| Automatic pull | collector runtime + `import.submit` ingest token + `importRows` entry point |
| Cash-flow forecast | opening balances already stored per account; date-basis queries |
| Alerts, period comparison, recurring charges | read-only queries over the same ledger, new registry views |
| Per-period extra percentage | settings with effective-from periods; charity functions already take a percentage per month |
| Other languages | i18n keys and direction setting |

## Changelog
- 2026-12-15: Initial draft (architect).
