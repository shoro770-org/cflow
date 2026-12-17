# cflow goal
Status: draft
Date: 2026-12-17
Owner: product

Why cflow exists, for whom, and what it is not. Rarely changes. Requirements live in [PRD.md](PRD.md); the first usable cut is in [mvp.md](mvp.md).

## Why

One family tracks its money today with a spreadsheet (data, rules, settings) fed by a locally run script. It works, but it is manual, fragile and hard to correct, and the charity obligation has to be worked out by hand.

cflow replaces that flow with a web application the household controls. The household uploads the exports of its banks and cards, gets one deduplicated and categorized ledger, sees where the money goes, sees how much charity is still owed, and fixes classifications itself.

Longer term, the data is the foundation for a household finance assistant in which AI analysis and suggestions are a main driver (PRD section 1, NFR-AI-01). That is a vision, not a promise for the first versions.

## For whom

- The household: two users, the owner and the spouse, with the same view and the same rights (PRD section 2, D-013).
- One family only. cflow is not a product for other households.
- Used in a browser, mostly monthly: upload exports, review what is unclassified, read the dashboard and the charity status. The UI is Hebrew, right to left.

## What success looks like

1. After an upload, the household knows within minutes where last month's money went, without touching a spreadsheet.
2. The charity status (required, donated, remaining) is always visible and exactly right.
3. Nobody has to trust the tool blindly: every number can be traced to rows, and past data stays protected once approved.
4. The household's financial data stays private and recoverable (hosting gates and backups, D-050).

The measurable V1 criteria are in PRD section 1; the first usable cut is defined in [mvp.md](mvp.md).

## Non-goals

- Budgeting (PRD 3.3).
- Any AI access to credentials, now or later (PRD 3.3, NFR-SEC-02).
- Storing bank or card credentials in V1: intake is by file upload only.
- An installable or native mobile app: it is a web application (NFR-PLAT-01).
- Serving other households, or multiple tenants.
- Providers beyond Discount, Poalei Agudat Israel, Cal, Isracard and Max (Amex is out, D-071).

Items that are "later, not now" (automatic pulls, cash-flow forecast, alerts, comparisons, AI) are listed in PRD section 3.2; they are not non-goals.

## Changelog
- 2026-12-17: Created (the index row was "planned"); draft until the owner approves.
