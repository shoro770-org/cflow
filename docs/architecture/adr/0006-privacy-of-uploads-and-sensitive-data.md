# 0006 Privacy of uploaded files and sensitive data at rest and in logs
Status: accepted
Date: 2026-12-17
Owner: software architect

## Context
FR-IMP-05, FR-IMP-10, FR-IMP-11, NFR-SEC-03, D-019: uploaded files are never retained; only parsed transactions plus import-history metadata (including the file name and the first/last transaction) are kept; logs and error messages never contain file contents or file names. NFR-PRIV-01, R-005.

## Decision
### Upload handling
1. The upload endpoint reads the multipart body into memory with hard limits (default 10 MB, 20,000 rows, 30 s parse timeout). It never writes the body to disk: no temporary files, no disk-spooling middleware (a test inspects the temp directory and the database after success, failure, cancel and timeout).
2. The type is checked by content signature (xlsx = zip with expected parts; csv = text), not only by extension. Parsing runs in a worker thread with memory and time limits, because spreadsheets are untrusted input; this holds for the legacy sheet and its lists too. An xlsx archive is unpacked under a cap of 64 MB before the spreadsheet library sees it, and a table wider than 200 columns is refused.
3. As soon as parsing finishes the original bytes are dropped. What is kept for the preview step is the parsed rows in a server-memory staging area (Map) keyed by a random token bound to the user; TTL 15 minutes; cleared on confirm, cancel, expiry, restart and logout. A user holds three previews at most; a fourth replaces the oldest. It is never written to disk, database, backup or log. A deploy, restart or free-tier spin-down during a preview loses the staging; the user uploads again (accepted). On the free host (ADR 0002) the service sleeps after 15 idle minutes, which is longer than the 15-minute staging time to live, so staging never outlives the process.
4. Commit re-validates the staged rows, computes IDs, dedupes and writes everything in one database transaction. Nothing is written before the explicit confirmation.
5. The file name is stored only in the import batch record. It is held in a variable only for that purpose and is excluded from logs, error messages, audit `details`, metrics and diagnostics.

### Sensitive data at rest
- Provider-level disk encryption of the database and backups, TLS 1.2+ in transit. No application-level column encryption in V1 for transactions: descriptions must stay searchable and filterable in SQL (FR-XC-01); encrypting them would break that. Application-level encryption IS used for secrets (TOTP seeds, future credentials).
- Account/card identifiers: only what the template extracts (recommended: last 4 digits) is stored; IDs use an opaque account key, not the number.
- Backups are encrypted before leaving the platform (ADR 0008) and contain no file copies, because none exist.

### Logs
- Structured JSON (pino) with an allow-list logger: event name, request id, user id, route, status, duration, counts, row numbers, reason codes. Each field has its own shape (a count, row numbers, a word of our own code), and a value of another shape is dropped. The history migration also logs its attempt, step, chosen file fields, and the shape of each file (number of columns and rows, extension from a fixed list, whether the titles are those of our template); see [the guide to that log](../../operations/migration-log.md). Never bodies, descriptions, amounts, notes, file names, headers with cookies, or query strings with filters.
- Error responses to the client use codes and row numbers; stack traces stay server-side and are scrubbed of request data. An unexpected failure logs its class, the code and constraint name of the database, and the place in our own code, never its message.
- No third-party error tracker, analytics or session-replay script in V1 (nothing leaves the house infrastructure). Uptime monitoring probes only a health URL.

## Why
Memory-only staging gives the preview step without any persisted copy, and is easy to prove with tests; the allow-list logger fails safe (unknown fields are dropped).

## Consequences
Single instance only. Large previews consume memory (bounded by the limits). A log-scan test (log output of the whole E2E run contains none of the synthetic descriptions, amounts or file names) is part of the acceptance run.

## Changelog
- 2026-12-22: Limits of the reading worker extended to the legacy sheet, unpacking under a cap, three previews per user (review of M10-10).
- 2026-12-24: Logs of the history migration and of unexpected failures; each field has its own shape.
