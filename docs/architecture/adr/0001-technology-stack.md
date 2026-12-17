# 0001 Technology stack
Status: accepted
Date: 2026-12-17
Owner: software architect

## Context
A browser-based Hebrew/RTL web app for two users, thousands of rows per year, built and maintained
by Claude sessions for an owner who is not an engineer (NFR-PLAT-01, NFR-PERF-01). The stack must be
mainstream, heavily documented, one language end to end, easy to test, and cheap to run. Business logic
(ID algorithm, classification, charity, date basis, approval) must be testable without a database or browser.

## Options considered
A. TypeScript everywhere: React single-page app (Vite) + Node API (Fastify) + PostgreSQL.
B. Next.js full-stack (App Router, server components) + PostgreSQL.
C. Python: Django (server-rendered pages + HTMX or a small JS layer) + PostgreSQL.
D. Spreadsheet-like low-code tools. Rejected: cannot satisfy NFR-SEC, FR-XC-01, import pipeline, audit.

## Decision
Option A.

| Layer | Choice |
|-------|--------|
| Language | TypeScript (strict), one repo, pnpm workspaces, Node current LTS |
| Web client | React + Vite SPA, React Router, TanStack Query (server state), TanStack Table (tables), Mantine (components, built-in RTL), Recharts (SVG charts), react-i18next (strings), native `Intl` for numbers/dates |
| API server | Fastify, JSON over HTTPS, request/response schemas in zod shared by client and server (`packages/contracts`) |
| Domain logic | `packages/domain`: pure TypeScript functions (exact money with `bigint`, dates, normalization, ID, classification, category roll-up, charity, date basis), no I/O, runs in Vitest in milliseconds |
| Database | PostgreSQL, access via Drizzle ORM + plain SQL migrations (ADR 0003) |
| File parsing | `exceljs` for .xlsx, `csv-parse` for .csv, `iconv-lite` for windows-1255 (ADR 0017) |
| Auth | Sign in with Google (OpenID Connect, `openid-client`) with a two-account allow-list, own server-side sessions; own password + TOTP kept as the specified alternative (ADR 0004) |
| Tests | Vitest (unit/integration), Playwright (end-to-end, Chromium only, D-094) (ADR 0011) |
| Delivery | one Docker image: the Node server also serves the built SPA (one deployable); free-first hosting (ADR 0002) |

## Why
- One language lets one session change client, server and shared rules together; types shared through contracts catch drift at compile time.
- A plain SPA plus JSON API is the simplest model of "filter and sort every field on every table" (FR-XC-01): the same query spec drives table, totals and charts.
- Next.js adds framework churn (server components, caching rules) for no benefit to a two-user private app. Django is excellent but splits languages and makes rich interactive tables and shared validation harder.
- Mantine ships RTL via a direction provider and logical CSS, so Hebrew RTL is a default and not a retrofit.
- Fastify + zod + Drizzle are small, well documented and widely used.

## Consequences
- The client holds no business rules beyond display; the server is authoritative (previews are computed by the server).
- Dependency upgrades are a recurring chore: a monthly dependency-update PR, CI must stay green (Dependabot or Renovate).
- Lock-in is low: standard Postgres, standard Node container, REST.
- If a library choice proves bad (for example the xlsx parser), it is replaced behind the import module's interface without touching the rest.
