# 0010 Supported browsers
Status: draft
Date: 2026-12-15
Owner: software architect
Amended by: D-095 (supported browser is Chrome, desktop and mobile; Architect to align the text)

## Context
D-040 and NFR-PLAT-01: current and previous major versions of the mainstream desktop browsers; the list is recorded in the architecture overview and used in the V1 acceptance run.

## Decision
Supported: Google Chrome, Microsoft Edge, Mozilla Firefox, Apple Safari (macOS), each in its current and previous major version, on desktop. Build target is a browserslist query `last 2 Chrome major versions, last 2 Edge major versions, last 2 Firefox major versions, last 2 Safari major versions`. The code may use modern CSS (logical properties, grid, container queries) and ES2022 features available in all of those; no polyfills. Tested browsers (D-094): automated browser tests run on Chrome only (Playwright Chromium), at a desktop and a mobile viewport; real devices or other browsers only when a case needs them. The supported list above is a product claim and is not changed by D-094; whether it should shrink to the tested browser is open (Q-084). Older versions are not tested; the layout is desktop-sized first (NFR-USE-01).

## Why
Matches the owner's decision with the least tooling. Known risk of D-094: Safari- or Firefox-specific RTL and date issues are not caught by CI.

## Consequences
When a browser ships a new major version the supported pair moves; the browserslist query follows automatically and the monthly dependency update refreshes the data.
