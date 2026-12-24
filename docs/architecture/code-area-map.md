# Code-area map (for test impact selection)
Status: accepted
Date: 2026-12-17
Owner: software architect

Maps code paths (project structure of ADR 0012) to the test areas of `docs/qa/test-impact-selection.md`. ADR 0020 describes how CI uses it. "FULL" means the whole suite (QA rule S7). Areas are QA's tags: DASH, XC, IMP, ID, HIST, RUL, CAT, CHR, MGT, SET, I18N, MIG, DATE, APR, AUD, SEC, PRIV, EXT, AI, PERF, BAK, PLAT, NEG. Dependent areas come from QA's table 4.1 and are added automatically.

| Path pattern | Areas | Notes |
|---|---|---|
| `packages/domain/src/identity/adoption/**` | ID, MIG | Loose key and pair classification (ADR 0021); adds IMP, HIST, APR; golden |
| `packages/domain/src/identity/**` | ID | Shared: normalization is also used by rule matching, so add RUL; QA 4.1 adds IMP, HIST, MIG, APR, NEG; golden |
| `packages/domain/src/money/**` | FULL | Foundation: every number depends on it |
| `packages/domain/src/dates/**`, `datebasis/**` | DATE | Adds DASH, CHR, XC, MIG, APR, ID; golden |
| `packages/domain/src/classify/**` | RUL | Adds IMP, APR, CAT, DASH, CHR, AUD, XC |
| `packages/domain/src/charity/**` | CHR | Adds DASH, DATE, SET, APR, MIG; golden |
| `packages/domain/src/approval/**` | APR | Adds RUL, CAT, HIST, MIG, IMP, SET |
| `packages/domain/src/categories/**` (roll-up, replacement chains) | CAT | Adds RUL, DASH, CHR, APR, MIG, XC |
| `packages/domain/src/installments/**` | IMP, DATE | Adds ID, CHR, DASH, MIG |
| `packages/contracts/src/registry/**` (column registry) | XC | Adds every area with a view |
| `packages/contracts/src/actions/**` | EXT, AUD | Adds every mutating area |
| `packages/contracts/src/**` (other schemas) | FULL | Shared API contracts |
| `apps/server/src/import/**` (parse, template, staging, preview, commit) | IMP, ID, SEC, PRIV | PRIV: every row has an owner (ADR 0023). Adds HIST, RUL, DASH, CHR, MIG, AUD, NEG; golden |
| `apps/server/src/import/undo/**`, `history/**` | HIST | Adds IMP, ID, APR, DASH, CHR, AUD |
| `apps/server/src/query/**` | XC, PERF, PRIV | PRIV: a query must not reach another user's rows (ADR 0023). Adds all view areas |
| `apps/server/src/rules/**` | RUL | See classify |
| `apps/server/src/categories/**` | CAT | See categories |
| `apps/server/src/charity/**` | CHR | See charity |
| `apps/server/src/approval/**` | APR | See approval |
| `apps/server/src/dashboard/**` | DASH | Adds XC, CHR, DATE, CAT; golden |
| `apps/server/src/migration/**` | MIG | Adds ID, IMP, APR, DASH, CAT, RUL; golden |
| `apps/server/src/settings/**`, `templates/**`, `accounts/**` | MGT, SET | Adds CAT, RUL, IMP, CHR, I18N |
| `apps/server/src/command/**`, `audit/**` | AUD, EXT | Adds every mutating area (IMP, HIST, RUL, CAT, APR, DATE, MGT, SET) |
| `apps/server/src/auth/**`, `session/**` | SEC, PRIV, EXT | |
| `apps/server/src/logging/**`, `config/**` | PRIV, SEC | Logger allow-list; config validation |
| `apps/server/src/jobs/backup/**`, `export/**` | BAK | Plus MIG (shared full-copy format) |
| `apps/server/src/db/schema/**`, `apps/server/src/db/migrations/**` | FULL | Schema changes touch everything |
| `apps/web/src/features/<area>/**` | the matching area, UI cases | `dashboard`=DASH, `import`=IMP, `history`=HIST, `rules`=RUL, `categories`=CAT, `charity`=CHR, `approval`=APR, `settings`=SET, `management`=MGT, `migration`=MIG |
| `apps/web/src/components/data-table/**` | XC | Adds every area with a view |
| `apps/web/src/components/money/**` (formatter) | FULL | Every displayed number |
| `apps/web/src/charts/**` | DASH | Adds XC, DATE |
| `apps/web/src/shell/**`, `i18n/**`, `theme/**` | I18N, PLAT, XC | Visual smoke for every UI area |
| `e2e/**`, `docs/qa/fixtures/**`, `packages/domain/test/fixtures/**` | by tag `data:` | QA rules S5, S6; golden |
| `Dockerfile`, `.github/**`, `pnpm-lock.yaml`, `package.json`, `tsconfig*.json`, `scripts/**` | FULL | Infrastructure and dependencies |
| `docs/**` | docs check only | Plus the tag index and traceability regeneration check; PRD or ADR text that changes behavior still lists its requirement ids in the PR (QA S4) |
| anything else | FULL | Unmapped paths are never skipped |

## Changelog
- 2026-12-16: Initial draft (architect), answering QA's request for map 4.2.
- 2026-12-24: PRIV added to `import/**` and `query/**` (review of M10).
