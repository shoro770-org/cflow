# cflow build plan (technical sequencing)
Status: accepted
Date: 2026-12-17
Owner: software architect

Adds technical sequencing to the PRD milestone outline (M1..M9); it does not replace it. A task is sized for one builder
session: one coherent change, testable on its own, with acceptance tied to PRD ACs. "Dep" lists prerequisite tasks.
Parallel work is possible where dependencies allow (marked P).

## Phase F: Foundation (before M1; not in the PRD outline)

| ID | Task | Dep | Done when |
|----|------|-----|-----------|
| F-01 | Repo scaffold: pnpm workspace, strict TS, lint (incl. logical-CSS and no-console rules), Vitest, CI skeleton, `CLAUDE.md`, `.env.example`, secret scan, docs check in CI | - | CI green on an empty app |
| F-02 | Database layer: Postgres via docker compose, Drizzle, migration runner, test harness (throwaway DB per test file), synthetic seed module skeleton | F-01 | integration test applies migrations from zero |
| F-03 | Server skeleton: config validation, allow-list logger, error format, health, static serving | F-01 | log-redaction test passes |
| F-04 | Auth: Sign in with Google (OIDC, PKCE, allow-list of two accounts keyed by `sub`), own sessions with the lifetime, re-sign-in and throttling values of ADR 0022, CSRF, security headers, bootstrap setting and break-glass, mock OIDC provider for tests and a compiled-out dev sign-in (ADR 0004; if the owner picks passwords + TOTP, build that variant instead) | F-02, F-03 | unauthenticated requests return no data (NFR-PRIV-01 AC) |
| F-05 | Action catalog, command layer (authorize, change, audit in one transaction), append-only audit table and grants, route-registration test | F-04 | NFR-EXT-01 and NFR-AUD-01 base ACs |
| F-06 | Web shell (P with F-04/F-05): Vite, Mantine, i18n (Hebrew), RTL/LTR switch, login screens, layout, formatting utilities | F-01 | RTL/LTR screenshot test |
| F-07 | Deployment: Dockerfile, free-first hosting set-up (Render Free web + Neon Free, Frankfurt; owner enters secrets; re-read provider terms and record the date), NO staging copy (D-060) and no custom domain (D-061); production service with auto-deploy OFF so the owner presses the deploy button (confirm the Render setting; fallback: a `production` branch the owner moves), release step with pre-release backup, migrations, health and control-total check, rollback to the previous image, uptime probe | F-03 | a production-like deploy of the seed works in CI; the owner can deploy and roll back by button |
| F-11 | Production-like CI job: production image + throwaway Postgres, migration rehearsal from the previous release schema with seed data, smoke/E2E, performance check, log-residue scan, screenshots and videos attached to the PR (ADR 0014) | F-02, F-07 | the job is green on a sample PR |
| F-08 | Backups (ADR 0008, 0022): full-copy export format and download, token-triggered daily job (plus an automatic export after every import commit, undo, migration step and bulk approval; "last backup" age and banner) (age-encrypted export to free R2/B2 with a write-only key; the off-site part is DEFERRED by D-114 and must exist before the first real file; the release step accepts `ALLOW_RELEASE_WITHOUT_BACKUP=true` until then), scheduler workflow, restore importer, runbook, first restore drill into a throwaway Neon project | F-07 | drill passes; GATE before any real file is uploaded |
| F-09 | Test impact selection (ADR 0020): `select-tests` script, code-area map reader, tag-index consistency check, `impact` PR comment, FULL job and result in the PR comment (FULL-before-merge is a procedural rule: required checks need a paid GitHub plan), nightly job | F-01 | a sample PR shows the computed selection |
| F-10 | Exact money module (ADR 0015): `Minor`/`Micro` bigint types, decimal-string codec, formatter (option A, as many decimals as needed, D-053), lint bans on rounding, SQL guard check | F-01 | money property tests green |

## M1 Ledger and dashboard core

| ID | Task | Dep | PRD |
|----|------|-----|-----|
| M1-01 | Schema: provider, account, category (status, replacement, `category_resolved` view, cycle trigger), transaction (no stored parent), import_batch (minimal), setting; invariants and triggers; reserved categories; `deriveTypeAndRefund` by category kind | F-02, F-10 | FR-CAT-01..03, FR-IMP-08, D-043, D-045 |
| M1-02 | Synthetic seed generator (invented categories, accounts, ~5k transactions incl. refunds, transfers, unclassified) used by dev, CI and performance tests | M1-01 | - |
| M1-03 | Column registry + query-spec builder + totals/group endpoints; registry test | M1-01 | FR-XC-01/02 |
| M1-04 | Generic `DataTable` (type-aware filters, sort, totals, paging, RTL) | F-06, M1-03 | FR-XC-01 |
| M1-05 | Dashboard aggregates API: totals by category with drill-down, period boundaries, refunds net, transfers excluded, unclassified indicator, month-by-category matrix | M1-03 | FR-DASH-01..06 |
| M1-06 | Dashboard UI: period selector, filters, sort, group, drill-down, matrix, unclassified link, charity widget placeholder (values in M4) | M1-04, M1-05 | FR-DASH-01..07 |
| M1-07 | Category service: rename, re-parent with before/after preview, cancel with replacement (chains, cycle checks, rules retargeted), reactivate, delete of never-used, reserved protections, audit (ADR 0018) | M1-01, F-05 | FR-CAT-02..05 (redesign), D-045, D-046 |

## M2 Import one provider (recommended first provider: Cal, sample exists)

| ID | Task | Dep | PRD |
|----|------|-----|-----|
| M2-01 | Domain identity module: normalization, amount parsing, content key, occurrences, ID, with the fixed vectors and property tests | F-01 | FR-IMP-12 (can start immediately, P) |
| M2-02 | Spreadsheet/CSV parsing in a limited worker, encoding handling, signature checks, size limits, template mapping engine, `ParsedRow` (amount precision check, purchase/billing date, installment fields), error list | F-03, F-10 | FR-IMP-01/03/09, NFR-SEC-03, D-044, D-047 |
| M2-03 | First provider template (data) from the real sample structure in `reference/import-formats.md` (recommended: Max first, then Isracard; Cal if its sample is supplied); template schema validation (preamble and footer rules, text date patterns, preamble cell for the card digits) | M2-02 | FR-IMP-03 |
| M2-04 | Memory staging, preview endpoint (counts, groups report, warnings), cancel/timeout purge, residue tests | M2-01, M2-02 | FR-IMP-05/11 |
| M2-05 | Commit under advisory lock: dedupe, insert, batch metadata, first/last row, report, audit | M2-04, M1-01, F-05 | FR-IMP-06/08/10 |
| M2-06 | Import UI: upload, provider/account pick, preview, confirm, report | M2-04, F-06 | FR-IMP-02/05/09 |
| M2-07 | Import history UI (filter/sort every field, batch drill-down) and undo flow with row-level warning, reason, undone state | M2-05, M1-04 | FR-IMP-10/13 |
| M2-08 | Acceptance tests S1..S10, file-residue and log-scan tests | M2-05 | FR-IMP-06/11/12 |

## M3 Classification and approval

| ID | Task | Dep | PRD |
|----|------|-----|-----|
| M3-01 | Domain classification engine (match, order, payment-app rule, credit income-or-refund by the kind of the landing category, active categories only) with tests | M1-01 | FR-RUL-01/02/04, FR-IMP-14, D-043 |
| M3-02 | Rules schema, CRUD, reorder (one transaction), seeded payment-app rule, audit | M3-01, F-05 | FR-RUL-03 |
| M3-03 | Classification on import (new rows only) wired into commit | M3-01, M2-05 | FR-IMP-07/14, FR-RUL-05 |
| M3-04 | Transaction edit: category/flag/notes, manual provenance, optional reason, clear manual mark, history view | F-05, M1-04 | FR-RUL-08/11, NFR-AUD-01 |
| M3-05 | Unclassified work queue, single and bulk assign, create-rule-from-fix | M3-04, M3-02 | FR-RUL-06/07, D-039 |
| M3-06 | Re-apply rules with preview, skip manual and approved, summary | M3-02, M3-07 | FR-RUL-09/10, FR-APR-03 |
| M3-07 | Approval: approve/unapprove single, selection, period, batch; bulk confirmation; DB guard trigger; "include approved" explicit path with before/after preview | M3-04 | FR-APR-01..08 |
| M3-08 | Rule-order preview and rule list UI (drag order, search) | M3-02 | FR-RUL-03, FR-MGT-02 |
| M3-09 | History view of audited changes and restore of a single previous value (a restore is a new audited change that follows the same checks, for example an approved row cannot be restored into unclassified) | M3-04, F-05 | FR-HIS-01/02, D-077 |

## M4 Charity

| ID | Task | Dep | PRD |
|----|------|-----|-----|
| M4-01 | Domain charity functions: exact integer arithmetic in `Micro`, no rounding, PRD worked examples plus fractional goldens, running balance | F-10 | FR-CHR-02..05, 10, D-044 |
| M4-02 | SQL monthly aggregates + test that SQL equals domain functions on the seed | M1-05, M4-01 | FR-CHR-01..05 |
| M4-03 | Charity API and widget (required, donated, remaining, running balance, monthly/yearly), drill-down, opening balance setting | M4-02 | FR-CHR-04/08/09/10, FR-DASH-07 |

## M5 Effective date, charts, cash-flow

| ID | Task | Dep | PRD |
|----|------|-----|-----|
| M5-01 | Effective date set/change/clear (single, selection), reason, audit, markers, both dates shown | M3-04 | FR-DATE-01/02/07 |
| M5-02 | Date-basis selector in registry, queries and every view; remembered per view in session; matrix under each basis | M5-01, M1-03 | FR-DATE-04/05, FR-DASH-08 |
| M5-03 | Three basic charts with hover/focus values and text equivalents | M5-02, M4-03 | FR-DASH-09 |
| M5-04 | Cash-flow view (effective basis default) | M5-02 | FR-DASH-10 |
| M5-05 | Charity-uses-original-date and ID-unaffected tests (installments follow the same original-date rule as any transaction, Q-069) | M5-01 | FR-DATE-03/06 |
| M5-06 | Automatic effective date for installment rows (source `import`, reason "installment"), late-arrival warning in the import preview, per-provider billing-date policy for all card rows (off in V1, Q-067) | M5-01, M2-05 | ADR 0019 |

## M6 Management page and settings

| ID | Task | Dep | PRD |
|----|------|-----|-----|
| M6-01 | Categories management UI: add, rename, re-parent with before/after preview, cancel with replacement (rules shown and retargeted), cancelled list, reactivate, delete never-used | M1-07 | FR-MGT-01, D-045, D-046 |
| M6-02 | Templates editor with validation and "test against a sample" (in memory) | M2-03 | FR-IMP-04, FR-MGT-03 |
| M6-03 | Settings: extra percentage with before/after preview and confirmation; language/direction; account opening balances | M4-02 | FR-MGT-04, FR-SET, FR-APR-09 |
| M6-04 | User management (invite, reset, sessions) and "download full copy" | F-04 | NFR-BAK-01 |
| M6-05 | Destructive-action confirmations with effect size | M6-01 | FR-MGT-06 |

## M7 Remaining providers (each gated by its sample, Q-007)

| ID | Task | Dep |
|----|------|-----|
| M7-01 | Discount template (MM/DD/YYYY, debit/credit columns) and bank-credit refund tests | M2-03, M3-03 |
| M7-02 | Poalei Agudat Israel template | M7-01 |
| M7-03 | Isracard template (per sample) and identity-profile decision (ADR 0013 D1..D5) | sample |
| M7-04 | Max template, same | sample |
M7-01/02 and 03..04 are independent of each other once their samples exist (P).

## M8 Migration of 2026

| ID | Task | Dep | PRD |
|----|------|-----|-----|
| M8-01 | Legacy-sheet reader (rules, mapping, history) as an in-app admin upload (no real data through builder sessions) | M2-02 | FR-MIG-01/03 |
| M8-02 | Rule/mapping migration with clean-up report | M8-01, M3-02 | FR-MIG-03 |
| M8-03 | History migration as `migration` batch: IDs by ADR 0013, classified rows approved, unclassified unapproved, re-runnable | M8-01, M3-07 | FR-MIG-01/04/05, FR-APR-07 |
| M8-04 | Reconciliation report on original-date basis | M8-03 | FR-MIG-02, FR-DATE-05 |
| M8-05 | In-app owner-run compatibility check (dry run: matched by ID, matched loosely, unmatched; differing fields shown on screen only) and the legacy description profile hook | M8-03, M7 samples | FR-MIG-07, D-048 |
| M8-00 | Migration specification filled in by the owner from the real sheet (structure only; `architecture/migration-spec.md` sections 2 to 5 and 12), then accepted | - | D-084, D-085 |
| M8-06 | Adoption step in the import preview for `legacy` rows exactly as ADR 0021 (loose key, classes A and B, thresholds, ambiguity, side-by-side view), audited `rekey`, identity_status handling | M2-05, M8-03 | FR-MIG-04, ADR 0013 |

## M9 Hardening

| ID | Task | Dep |
|----|------|-----|
| M9-01 | Restore drill (full) and backup-key custody check | F-08 |
| M9-02 | Security review: auth, headers, secret scan, dependency audit, log scan, upload fuzzing | all |
| M9-03 | Performance run (NFR-PERF-01) on 10k-row seed and 2,000-row file | M1..M8 |
| M9-04 | E2E full run on Chrome, desktop and mobile viewport (D-094); real devices only where a case needs them; accessibility pass | all |
| M9-05 | Acceptance matrix complete, docs and overview updated, household acceptance with the owner | all |

## Order and parallelism

1. F-01, then F-02/F-03/F-06 in parallel; F-04, F-05; F-07 and F-08 before any real file is used.
2. M1 tasks 01..03 serial, then 04/05/07 in parallel, then 06. M2-01 and M2-02 can start during M1 (no UI dependency).
3. M3 and M4 are largely independent after M2-05 (M4-01 can start anytime); M5 needs M3-04 and M4-03.
4. M7 samples gate individual providers, never the rest. M8 can run earlier if the owner wants early validation on real history (PRD note), needing M2-02, M3-02 and M3-07.
5. Scope re-check at every milestone close (R-009).
6. M10 (user isolation) runs after M8 and before M5 (D-137). Its tasks are in its slice file, `milestones/M10-user-isolation.md`, and not repeated here.

## Changelog

- 2026-12-15: Initial draft (architect).
- 2026-12-16: Owner feedback round 1: F-09 test impact tooling, F-10 exact money, free-first F-07/F-08, Google sign-in F-04, category cancel/replace tasks, installment task M5-06, adoption task M8-06.
- 2026-12-16: D-060/D-061: no staging copy, no custom domain; F-07 reworded, F-11 production-like CI job added.
- 2026-12-17: Added M3-09 (history view and restore of a previous value, D-077).
- 2026-12-17: Q-039, Q-041 and Q-058 are answered; F-10 and M8-00 now cite D-053, D-084 and D-085.
- 2026-12-17: Tested browsers are Chrome only, desktop and mobile viewport (D-094); supported browsers unchanged pending Q-084.
- 2026-12-20: F-08 off-site backup deferred, release step flag (D-114).
- 2026-12-24: Pointer to M10 (D-137).
