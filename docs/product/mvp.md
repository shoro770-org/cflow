# MVP: the first version the household can use at home
Status: accepted
Date: 2026-12-17
Owner: product

Defines the first cut of V1 that the household can actually use with real data at home, and what comes after. Milestone facts (scope, tasks, done criteria) stay in `docs/milestones/` (slice files from PR #63, not yet on main) and in the [build plan](../architecture/build-plan.md); this file only decides in or after. Goal: [goal.md](goal.md). Requirements: [PRD.md](PRD.md). Decision: D-112 (accepted) in the [decision log](../decisions/log.md).

## 1. MVP definition

The MVP is usable when, on the production site and with real data, the household can:

1. Sign in (invited Google accounts; two household accounts when this was written, D-136) on a deployed, backed-up site whose restore drill has passed.
2. Upload the exports of the providers it uses (Max, Isracard, Discount; D-112), preview, confirm, dedupe and undo.
3. Have rows classified by its own rules, work through the unclassified queue, and approve rows.
4. Create and rename its own categories in the app (real categories never live in the repo) and set the extra charity percentage and the opening balances.
5. Read the dashboard (totals, month-by-category matrix, filter, sort and group on every field) and the charity status (required, donated, remaining, running balance).

Agreed in D-112: not needed on day one: charts, effective dates, the cash-flow view, history migration, the templates editor, user management. They follow in V1 (section 4).

## 2. Cut options

| Criterion | A. Smallest demo | B. Recommended: fresh start | C. Fresh start plus 2026 history | D. Full V1 |
|-----------|------------------|-----------------------------|----------------------------------|------------|
| Milestones | F0, M1, M2, M3 | F0, M1, M2, M3, M4, M6 (categories and settings), M7 (providers with a sample), M9 (security review, walk-through) | B plus M8 | all |
| Real data usable | Not really: no charity, no categories UI, one provider | Yes, from a cutover month | Yes, with 2026 | Yes |
| Charity (core goal) | No | Yes, from an opening balance | Yes, from history | Yes |
| Spreadsheet retired | No | After one parallel month (D-112) | Sooner, rules and history carried over | Sooner |
| Owner effort before first use | Low | Medium: bank sample, categories and rules built up through use | High: migration spec (M8-00), compatibility check | Highest |
| Main risk | Nothing to rely on | Rules are re-created by hand over time | R-004 migration mismatch on the critical path (R-009) | Scope growth (R-009) |
| Time to real use | Short, but useless | Medium | Long | Longest |

Option B is chosen (D-112). Reasons: it is the smallest cut that serves the goal (ledger plus charity on real data) and keeps the migration risk off the critical path. Option C is the first step after B.

## 3. Milestone decisions

| Milestone | Decision | One-line reason |
|-----------|----------|-----------------|
| F0 Foundation | MVP | Sign-in, deployment, backups and the restore drill must exist before any real file (D-050 gates). |
| M1 Ledger and dashboard core | MVP | The dashboard is the daily view and the base of every other screen. |
| M2 Import one provider | MVP | Without upload and dedupe there is no real data. |
| M3 Classification and approval | MVP | Without rules, the queue and approval, every imported row is unclassified. |
| M4 Charity | MVP | The charity status is a core goal (PRD success criterion 3). |
| M5 Effective date, charts, cash flow | After | Nice to read, not needed to know where money went or what is owed; charity keeps the original date anyway. |
| M6 Management and settings | MVP: categories (M6-01) and settings (M6-03) only | Real categories and the opening balances must be entered in the app; the rest (templates editor, users, confirmations) can wait. |
| M7 Remaining providers | MVP for providers with a sample; the others after | The household needs its main bank and cards; a provider without a sample blocks nothing (D-112). |
| M8 Migration of 2026 | After, first in line | It is the biggest risk (R-004) and needs the owner's spec; a cutover month with an opening balance avoids it (D-112). |
| M9 Hardening | MVP: security review (M9-02) and a household walk-through only; the rest after | Real data is on the internet from day one; the performance run, the full regression set and the full acceptance matrix can follow. |

Task-level notes (the architect confirms the slicing): M6-02, M6-04, M6-05 and M5 move behind the MVP gate; M7-02 (Poalei Agudat Israel) and Cal follow their samples; M9-01 is already the F-08 gate and runs before real data.

## 4. After the MVP, in this order

1. M8 migration of 2026 (carries rules, mapping and history; adoption keeps later imports from duplicating).
2. M10 user isolation (D-136, D-137).
3. M5 effective date, charts, cash-flow view.
4. Remaining M6 (templates editor, users, confirmations) and the remaining providers as samples arrive.
5. Full M9: performance, full regression and household acceptance, which closes V1.

## 5. Dependencies outside the code

- A sample export of at least one bank (income feeds the charity base). Isracard and Max samples exist (D-065); Discount, Poalei Agudat Israel and Cal do not. The owner supplies a Discount sample outside the repo (D-112).
- The hosting gates before the first real file: restore drill and re-reading the providers' terms (D-050, R-010, R-018).
- The owner's category and rules input, entered in the app, never in the repo.

## Changelog
- 2026-12-17: Created (MVP cut and milestone decisions).
- 2026-12-17: Accepted by the owner (D-112): option B and the defaults for the four product questions; question references replaced by D-112.
- 2026-12-24: M10 added to the order after the MVP (D-137).
