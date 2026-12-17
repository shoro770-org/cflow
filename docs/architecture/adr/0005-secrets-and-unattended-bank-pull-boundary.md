# 0005 Secrets, and the boundary for the future unattended bank pull
Status: accepted
Date: 2026-12-17
Owner: software architect

## Context
NFR-SEC-01/02, D-014, R-006: no credential for banks, cards or the system may ever be readable by Claude or any AI, in development or at runtime, including a later unattended automatic pull. In V1 no bank credentials exist at all (upload only). The boundary must be designed now so the later pull does not force a redesign.

## Options considered
A. Credentials in the app's own database/environment. Rejected: the app (and every code path, log, backup, future AI module) can reach them.
B. A separate collector component with its own secret scope, talking to the app only through the import API. Chosen.
C. Bank-side delegated access (open-banking style tokens held by the owner). Preferred if it becomes available to a household (R-017); same boundary applies.

## Decision
### V1 (nothing to protect but the system's own secrets)
Secrets that exist: database URL, session/signing key, the Google OAuth client secret (ADR 0004), the one-time bootstrap setting, the backup trigger token and the write-only storage key for backups, and the backup public key (public, not secret). Rules:
1. Production secrets are entered by the owner directly in the host's secret settings and never pass through a Claude session, repository, CI log or chat. NOTHING production-grade is stored in GitHub: on the GitHub Free plan private repositories have no environments or protected secrets (read 2026-12-16), so the only value in GitHub is the backup TRIGGER token, which can start a backup and nothing else (ADR 0008). Claude sessions have no access to the host dashboard, production environment variables or production database.
2. The repository holds only `.env.example` with names and fake values; a CI secret scanner (gitleaks) fails the build on anything secret-like; `.env*` is git-ignored.
3. Development and CI use throwaway random secrets and synthetic data only.
4. The server never logs configuration values; startup logs the NAMES of present settings only.
5. Rotatable: every secret has a documented rotation step (NFR-SEC-01 AC).

### Later: unattended automatic pull (design now, build later)
```
 [ Secret store (host-level, write-only for humans, read only by the collector runtime) ]
                         |
              [ Collector runtime ]  -- outbound allow-list: bank hosts + cflow ingest endpoint only
                         | parsed rows (no credentials)
                         v
        POST /api/ingest (token scoped to the single Action import.submit)
                         v
 [ cflow app: same import pipeline: normalization, IDs, dedupe, preview or auto-commit rules ]
```
- The collector is a separate deployable with its own repository path, its own runtime and its own secret scope. The cflow app, the AI module and the database never hold or see bank credentials, and the collector never holds the database URL or any AI key.
- The collector authenticates to the app with an ingest-only token scoped to one Action (`import.submit`); the app treats collected rows exactly like an uploaded file: same templates, IDs, duplicate rules, import batch (with source marked `collector`), history and undo.
- Credentials are written to the secret store by the owner through the host's interface (write-only: no read-back for humans or tools). Claude has no token able to read that store; Claude's repository and deploy tokens cannot read it either.
- Promotion of collector code to production requires the owner's explicit approval (on GitHub Free private repositories branch protection and required reviewers do not exist, so approval is a procedural rule plus a manual deploy step, ADR 0014). Collector code is small, has locked dependencies, loads no code dynamically and never prints request or credential material.
- Honest limit: Claude writes the code that will run with the credentials, so isolation is procedural plus technical (separate secret scope, write-only entry, egress allow-list, owner approval and an independent review of the collector before every release), not mathematical. A malicious or buggy change that the owner approves without understanding is the residual risk (R-011).
- Feasibility, bank terms of service, and one-time-password prompts of Israeli banks must be assessed in a dedicated ADR BEFORE any collector is built (R-017).

## Why
Keeping credentials in a different runtime and a different secret scope from everything Claude edits day to day, and from the AI module, is the only boundary that survives future feature growth.

## Consequences
The ingest endpoint and an `import.submit` action exist in V1's design (not built). The import pipeline must accept already-parsed rows through a second entry point without touching file handling.
