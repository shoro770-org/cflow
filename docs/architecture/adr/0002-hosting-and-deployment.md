# 0002 Hosting and deployment target
Status: draft
Date: 2026-12-15
Owner: software architect

## Context
NFR-PLAT-01 makes cflow a hosted web service; R-005 says financial data hosted outside the home needs
care. Needs: HTTPS, one always-on app process, PostgreSQL with automatic backups, low operational effort,
no cost surprises, EU-or-better privacy posture. Prices below are approximate list prices seen in
December 2026 research and MUST be re-checked when ordering (they change and differ by region and VAT).

## Options considered
| | A. Managed PaaS in the EU (Render, Frankfurt) | B. Small VPS in the EU (Hetzner) with Docker | C. Google Cloud in Israel (Cloud Run + Cloud SQL, Tel Aviv region) |
|---|---|---|---|
| Typical monthly cost (production only) | about 15 to 30 USD (web service about 7, Postgres about 6 to 19 plus storage) | about 6 to 12 EUR for the server, plus about 1 to 3 for off-site backup storage | about 30 to 60 USD (Cloud SQL has a fixed minimum) |
| Operations effort | low: deploy from GitHub, managed TLS, managed DB with provider backups | high: OS patching, Docker, firewall, Postgres upgrades, backups are ours | medium: cloud console complexity, IAM |
| Privacy | EU data protection regime; provider is a US company with EU region | EU (German/Finnish) company and data centers; we control the box | data stays in Israel; US company |
| Failure modes | provider outage, price change | single server failure; our mistakes | misconfiguration, cost |
| Fit for Claude-maintained code | best: no server administration | worst: needs an administrator's discipline | acceptable |

D. A home server/NAS was considered and rejected: availability, backups and security depend on the home setup and the owner.

## Decision
Option A: a managed PaaS, EU region (Frankfurt), recommended vendor Render, running the single Docker image from ADR 0001, one managed PostgreSQL with provider backups, plus an independent encrypted off-platform backup (ADR 0008). Final vendor is confirmed at the foundation task (F-07) against the then-current price list; any PaaS offering Docker, managed Postgres with point-in-time recovery and an EU region qualifies, because the app is a plain container and plain PostgreSQL.

## Why
Lowest operational effort and fewest things for a non-engineer owner to look after; EU residency is adequate for the privacy goal; cost is bounded; portability is high. The Israeli-region option (C) is the only one that keeps data in Israel and costs about double; it is the owner's call (Q-025). Hosting abroad may be subject to Israeli privacy-law rules on cross-border transfer; this is a legal question the owner should confirm, not an architectural one.

## Consequences
- One app instance only (in-memory upload staging, ADR 0017). Scaling out is not needed.
- Provider holds the data at rest (encrypted disks); we add TLS in transit and encrypted off-site backups.
- Production secrets live only in the provider's secret settings, entered by the owner (ADR 0005).
- Monthly cost target about 15 to 30 USD including the off-site backup; staging adds about 10 to 15 USD only while it exists (ADR 0014).

## Critical question
Hosting region and cost ceiling: owner's decision (Q-025). Default if unanswered: option A.
