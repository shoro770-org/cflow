# 0012 Project structure and conventions for builder sessions
Status: accepted
Date: 2026-12-17
Owner: software architect

## Decision
Monorepo (pnpm workspaces), one `main` branch, short-lived feature branches merged by squash after CI passes.

```
cflow/
  apps/
    server/      Fastify app: routes, command layer, db (schema, migrations), import module, auth, jobs
    web/         React SPA
  packages/
    domain/      pure logic: money, dates, identity, classify, charity, datebasis, approval (no I/O)
    contracts/   zod schemas, Action catalog, column registry, error codes, i18n key types
  e2e/           Playwright acceptance tests
  scripts/       repo scripts (docs sensitivity check, seed helpers)
  docs/          documentation per CONVENTIONS.md
  Dockerfile, docker-compose.yml (local Postgres), .github/workflows/
```

Conventions:
- TypeScript strict, ESLint + Prettier, no `any` without a comment, no default exports for domain code.
- Dependency direction: `domain` and `contracts` import nothing from apps; `web` and `server` import both; `web` never imports `server`.
- Money only as integer minor units in code (type `Minor`), dates as `YYYY-MM-DD` strings (type `IsoDate`), never JS `Date` for transaction dates.
- All user-visible text through i18n keys (no hardcoded strings, FR-SET-01); CSS uses logical properties only (start/end, never left/right); a lint rule enforces it.
- Every mutation: route -> Action -> command layer -> (authorize, change, audit) in one DB transaction (ADR 0004, 0009).
- Every schema change: a migration file plus the same-commit update of `docs/architecture/data-model.md`.
- Logging only through the allow-list logger; `console.log` is a lint error.
- Branch and commit rules: small commits, message states the PRD IDs, docs and code in the same commit when behavior or structure changes (CONVENTIONS "Consistency with code").
- Builders read only `accepted` docs, stop and report on divergence (CONVENTIONS "Roles"); a builder does not change PRD scope.
- A task is done when: AC tests pass in CI, the acceptance matrix is updated, docs and overview are current, and the milestone note records deviations.
- `CLAUDE.md` at the repo root (created in F-01) summarizes these rules and the "never touch real data or secrets" rule for sessions.
