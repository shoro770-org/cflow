# 0010 Supported browsers
Status: accepted
Date: 2026-12-17
Owner: software architect

## Context
D-040 and NFR-PLAT-01: current and previous major versions of the mainstream desktop browsers; the list is recorded in the architecture overview and used in the V1 acceptance run.

## Decision
Supported: Google Chrome, Microsoft Edge, Mozilla Firefox, Apple Safari (macOS), each in its current and previous major version, on desktop. Build target is a browserslist query `last 2 Chrome major versions, last 2 Edge major versions, last 2 Firefox major versions, last 2 Safari major versions`. The code may use modern CSS (logical properties, grid, container queries) and ES2022 features available in all of those; no polyfills. Automated end-to-end tests run on Playwright's Chromium, Firefox and WebKit builds (WebKit stands in for Safari); a manual smoke run on real Edge and Safari is part of M9 acceptance. Mobile browsers and older versions are not tested; the layout is desktop-sized first (NFR-USE-01).

## Why
Matches the owner's decision with the least tooling; WebKit coverage catches Safari-specific RTL and date issues.

## Consequences
When a browser ships a new major version the supported pair moves; the browserslist query follows automatically and the monthly dependency update refreshes the data.
