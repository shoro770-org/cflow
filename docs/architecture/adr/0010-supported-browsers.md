# 0010 Supported browsers
Status: accepted
Date: 2026-12-17
Owner: software architect
Amended by: D-095 (supported browser is Chrome, desktop and mobile; text aligned 2026-12-17), D-104 ("mobile" means Chrome on Android only)

## Context
D-040 (superseded by D-095) and NFR-PLAT-01: the supported browser list is recorded in the architecture overview and used in the V1 acceptance run.

## Decision
Supported (D-095, supersedes D-040): Google Chrome, current and previous major version, on desktop and on Android (D-104). Other browsers, including Chrome on iPhone, are expected to work but are not tested and carry no support claim. Build target is a browserslist query `last 2 Chrome major versions`. The code may use modern CSS (logical properties, grid, container queries) and ES2022 features available in Chrome; no polyfills. Tested browsers (D-094): automated browser tests run on Chrome only (Playwright Chromium), at a desktop and a mobile viewport; real devices or other browsers only when a case names a platform-specific reason. Tested and supported are now the same browser. At the mobile viewport only viewing is required (sign-in, dashboard, charity widget, D-096); the layout is desktop-first (NFR-USE-01). Older versions are not tested.

## Why
Matches the owner's decisions with the least tooling. Known risk: Safari-, iPhone- or Firefox-specific RTL and date issues are not caught by CI and no support is claimed for them; a user on another browser may meet them.

## Consequences
When a browser ships a new major version the supported pair moves; the browserslist query follows automatically and the monthly dependency update refreshes the data.

## Changelog
- 2026-12-17: Body aligned with D-094 and D-095 (Chrome only, desktop and mobile; Edge, Firefox and Safari no longer claimed).
- 2026-12-17: "On mobile" narrowed to Chrome on Android; iPhone expected to work, not tested (D-104).
