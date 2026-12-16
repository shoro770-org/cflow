# 0002 Hosting and deployment target
Status: accepted
Date: 2026-12-16
Accepted: 2026-12-16 (owner answers relayed by the coordinator)
Owner: software architect

Revised after owner feedback round 1 (free-first, no custom domain). Replaces the 2026-12-15 text of this draft.

## Context
NFR-PLAT-01: cflow is a hosted web service. R-005: financial data hosted outside the home needs care. The owner wants free options wherever possible, no custom domain, and free backups. Needs: HTTPS, one app process, PostgreSQL, low effort, a privacy posture acceptable for real financial data.

All facts below were read from the providers' own pages on 2026-12-16 (URLs in "Sources"). Items I could not verify are marked UNVERIFIED and must be checked before the first real file is uploaded.

## What the free tiers really offer (verified 2026-12-16)

| Provider and tier | Verified facts | Fit for cflow |
|---|---|---|
| Render, Free web service | 750 free instance hours per workspace per month; spins down after 15 minutes without inbound traffic and takes about one minute to spin up again; no persistent disk; local files are lost on redeploy, restart and spin-down; Frankfurt, Germany is an available region; Render's own page says "Do not use them for production applications". | Works technically (state lives in the database), but the vendor says not for production, and every first visit after 15 idle minutes waits about a minute. In-memory upload preview is lost if the service spins down (a preview is only minutes long, and the preview traffic keeps it awake). |
| Render, Free Postgres | 1 GB cap; expires 30 days after creation; 14-day grace period, then the database and all data are deleted. | Unusable. |
| Neon, Free Postgres | Free plan: 100 CU-hours per project per month, 1 GB storage per project, 5 GB egress, scale to zero after 5 minutes idle, instant restore (point-in-time) window of 6 hours limited to 1 GB of changes, 1 manual snapshot; AWS Europe (Frankfurt) region available; region fixed at creation. | Good fit for the data size (a few MB per year). Weak recovery: only 6 hours of history, so independent backups are mandatory. First query after idle wakes the compute (a second or so; UNVERIFIED figure). |
| Supabase, Free | Free projects are paused after 1 week of inactivity; 500 MB database; 2 active projects. | Rejected: a monthly-use app would be paused between sessions. |
| Koyeb | Pricing page lists a "Free" instance type (0.25 vCPU, 1 GB) and a serverless Postgres whose free tier is described only as "Free 5h" compute; scale to zero; Frankfurt available. The page does not state the monthly limit clearly. | Rejected for now: unclear limits. |
| Oracle Cloud Always Free | Always Free VM and Autonomous Database exist in the tenancy's home region; idle instances may be reclaimed (7-day utilization below 20 percent); Israel home region not checked. | Rejected: we would administer a server; reclamation risk for a rarely used app. |
| Google Cloud Run free allowance | 2 million requests, 180,000 vCPU-seconds, 360,000 GiB-seconds per month (request-based); Tel Aviv (me-west1) is in the region tables; needs a billing account; no always-free Cloud SQL (30-day trial only). | Possible for the app, but needs a billing account (a card on file) and still needs a free database elsewhere. Rejected as the default. |
| Fly.io | Pricing page not reachable from this environment. | UNVERIFIED; not considered. |
| Free domain | None. Hosts give a free address under their own domain (for example `<name>.onrender.com`). A free top-level domain from a reputable provider was not found. | Use the host address (Q-029 answered). |

## Options considered
1. **Free-first** (recommended start): Render Free web service in Frankfurt + Neon Free Postgres in Frankfurt + free off-site backups (ADR 0008). Cost 0 USD per month. Address `<name>.onrender.com`.
2. **Low-cost fallback**: Render paid web service (the pricing page lists a 512 MB, 0.5 CPU instance at 7 USD per month; always on, can attach a disk, no spin-down) + Neon Launch plan (usage-based: 0.106 USD per CU-hour compute, 0.35 USD per GB-month storage, up to 7 days of point-in-time restore at 0.20 USD per GB-month). Expected total about 7 to 12 USD per month for this tiny database (my estimate, not a quote; verify when ordering).
3. **Everything paid and managed** (previous recommendation): Render paid web + Render paid Postgres, about 15 to 30 USD per month.
4. Own server (VPS) or Israel region cloud: not recommended, more upkeep or more cost (previous analysis kept as history in the changelog below).

## Decision
Start with option 1 (free-first) for production V1 (there is no staging copy, D-060; no custom domain, D-061), under these conditions, and switch to option 2 the day any condition fails:
1. The restore drill passes (ADR 0008) BEFORE any real file is uploaded; a failed drill blocks real data.
2. The owner has read and accepted the risks below (done: D-050).
3. Before the first real file: re-read both providers' current terms, privacy policy and data-processing terms for free accounts (not verified in this research) and confirm they are acceptable for private financial data; record the date in the runbook.
4. The app image is a plain container and the database is plain PostgreSQL, so moving to option 2 or 3 is a configuration change and a restore, not a rewrite.

## Real risks of free (plain language)
- The vendor itself says Render Free is not for production; terms can change, and resources can be suspended (for example when the monthly 750 hours are exhausted, which a service that is mostly asleep will not reach).
- Cold starts: after 15 idle minutes the first page takes about a minute to appear; the database also sleeps after 5 minutes and wakes on the next query.
- Recovery window on Neon Free is only 6 hours; it does not replace backups.
- No service-level promise; an outage or an account problem has no remedy.
- A preview that waits in server memory (ADR 0006) disappears if the service restarts; the user uploads again.
- Free plans may be changed or withdrawn; the exit path (export and restore) must stay tested.
- Data location: Frankfurt (EU). Whether hosting outside Israel is acceptable under Israeli privacy rules is a legal question for the owner, not an architectural one.

## Consequences
- One app instance only (in-memory staging). Production secrets only in the hosts' secret settings (ADR 0005).
- One Render service and one Neon project (production). There is no staging copy (D-060); extra free Neon projects (the free plan allows 100) are used only for throwaway restore drills. Release safety without staging: ADR 0014. No custom domain (D-061): the host-provided address is used; one can be added later without code changes.
- Monthly cost 0 for V1; fallback about 7 to 12 USD.

## Critical question (owner)
Accept free-first for real financial data with the risks above, or pay about 7 to 12 USD a month from the start? Owner's answer (2026-12-16): free-first accepted, with both gates (restore drill and re-reading the providers' terms, Q-064); move to paid if cold starts annoy or any gate fails (Q-025).

## Sources (read 2026-12-16)
Render: render.com/docs/free, render.com/docs/regions, render.com/pricing. Neon: neon.com/docs/introduction/plans, neon.com/docs/introduction/regions. Supabase: supabase.com/pricing. Koyeb: koyeb.com/pricing. Oracle: docs.oracle.com Always Free Resources. Google Cloud: cloud.google.com/run/pricing, cloud.google.com/free.

## History
2026-12-15 text recommended a paid EU managed PaaS (about 15 to 30 USD per month) with a custom domain; superseded by this revision at the owner's request.
