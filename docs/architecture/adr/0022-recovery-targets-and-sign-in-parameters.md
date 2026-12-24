# 0022 Recovery targets (RPO and RTO) and sign-in session, transport and throttling parameters
Status: accepted
Date: 2026-12-16
Owner: software architect
Accepted: 2026-12-16 (D-069 for section B; section A is not a V1 requirement, D-068, and stays as non-binding guidance)
Refines: ADR 0008 (backups), ADR 0004 (Google sign-in). Answers QA findings QR-14 and QR-16.

## Context
The free-first design (ADR 0002, 0008) has a daily encrypted export plus Neon's 6-hour restore window; sign-in is Google with own sessions (ADR 0004). The PRD does not state how much data may be lost or how long a restore may take, nor session lifetime, transport and throttling values. Defaults below are proposals for the owner; they are targets, not guarantees (free tiers have no service promise).

## Decision (proposed defaults, plain language first)

### A. How much may be lost, and how long may recovery take
RPO = how much recent work could be lost; RTO = how long until the app works again.

| Situation | What we restore from | Possible loss (RPO) | Time to recover (RTO) target |
|---|---|---|---|
| A mistake or bad release is noticed within 6 hours | Neon instant restore | minutes | about 30 minutes |
| The database host loses data, the account has a problem, or a mistake is noticed after 6 hours | the latest encrypted daily export, restored into a new database with the runbook | up to 24 hours of work, except imports (below) | about 4 hours; at worst one working day (new free project, restore, check totals, switch the app's database setting) |
| The hosting service is gone for days | same export, new host (plain container plus plain PostgreSQL) | up to 24 hours | one to two days |

Recommended defaults: **RPO 24 hours, RTO 4 hours**, with two reductions that cost nothing:
1. An encrypted export is also triggered automatically right after every import commit, import undo, migration step and bulk approval, so the work that is expensive to redo is covered within seconds (RPO near zero for imports).
2. The app shows "last backup" age and a banner after 36 hours without a successful backup.
What can still be lost, in the worst case: manual classifications and notes entered since the last export (up to a day). Files are not stored, but the owner still has the bank and card files and can re-import them (duplicates are skipped).
Options: (A) as above, recommended; (B) additionally export every 6 hours (4 small scheduled runs a day; still free; RPO 6 hours; uses a little more of the GitHub Free allowance); (C) pay for longer recovery (Neon Launch, up to 7 days of restore, about a few dollars a month) which also shortens RTO for most cases. Q-072 (the PRD questions Q-072 and Q-073 carry the same numbers; this ADR gives the architect's proposal).
Restore drill cadence: before the first real file, at M9, every 6 months; each drill measures the real RTO and records it.

### B. Sign-in parameters (Sign in with Google, ADR 0004)
**Transport.** HTTPS only: the host terminates TLS (1.2 or higher, provider-managed); HTTP is redirected; HSTS for one year; cookies are `Secure`, `HttpOnly`, `SameSite=Lax`, named with the `__Host-` prefix; no third-party scripts; strict CSP.

**Session lifetime (three options; Q-073).**
| Option | Idle limit | Absolute limit | Re-sign-in for sensitive actions | Comment |
|---|---|---|---|---|
| A (convenient, ADR 0004 draft) | 14 days | 90 days | within the last 15 minutes | fewest sign-ins |
| **B (recommended)** | **8 hours** | **30 days** | **within the last 15 minutes** | one-click Google sign-in makes it cheap; suits a monthly-use finance app on shared home computers |
| C (strict) | 30 minutes | 12 hours | within the last 5 minutes | most secure, most annoying |
Sensitive actions that ask Google to confirm again (authorization with `max_age`): import undo, user management, backup download, changing the extra percentage, cancelling or re-parenting a category when MORE THAN 50 transactions are affected (owner ruling D-088; the earlier proposal was 500). "Session until logout" (Q-055) is not used because it has no upper limit; logout revokes the session on the server; "sign out everywhere" is available.

**Throttling (in-memory counters on the single instance; reset on restart, which is acceptable at this size).**
- Sign-in start and callback endpoints: 10 attempts per IP address per 10 minutes.
- A Google account that is not on the allow-list: 5 attempts per IP address per hour, then a 15-minute block; each is logged by reason only (no email in logs) and counted in a banner for the signed-in users ("3 sign-in attempts by accounts that are not allowed since your last visit").
- API: 600 requests per minute per session (generous; protects against runaway scripts).
- Upload and preview: 30 provider files per 10 minutes per user (D-145; import, compatibility check and template sample together), and 30 uploads of the legacy sheet, whose wizard sends the same files at each step (ADR 0006 limits still apply).
- Reading files: one at a time on the instance, whoever sent it. An upload takes its place before its file is received and gives it back with the answer, or when the connection closes or the file does not arrive within two minutes. There are six places, one per user: a seventh user gets `503 busy` at once, and a second file of the same user `503 previous_upload`. A file waits for its turn at most 45 seconds, longer than the longest reading (30 seconds).
- Backup trigger endpoint: 5 calls per hour, token required.
All limits return a clear message and `Retry-After`; none blocks the allow-listed users in normal use. A refused attempt is not counted, so whoever comes back at the stated time is let in; the 15-minute block of accounts that are not allowed is the exception.

**Other defaults already decided and repeated for the PRD.** State, nonce and PKCE on every sign-in; exact redirect URI; `email_verified` required; identity key `sub`; informational warning when `amr` lacks `mfa`/`swk`; CSRF header on state-changing requests; closed CORS.

## Why
Stating numbers makes the requirements testable (QR-14, QR-16) and lets the owner trade comfort against safety with a recommendation instead of guessing.

## Consequences
Test cases can assert the numbers (session expiry, throttle responses, backup-after-import). The PRD session may promote these values into NFR-BAK-01 (RPO and RTO) and NFR-AUTH-01 (session, transport, throttling). If the owner chooses differently, only constants change.

## Critical questions (owner) - answered
Both are answered: Q-072 is not a V1 requirement (D-068; section A stays as non-binding guidance) and Q-073 is accepted as option B (D-069). Kept for history:
1. Q-072: Is "lose at most about a day of manual classification, be back within about 4 hours" acceptable (recommended A), or export every 6 hours (B), or pay for 7-day restore (C)?
2. Q-073: Session lifetime: A (14 days idle), B (8 hours idle, 30 days absolute; recommended) or C (30 minutes idle)?

## Changelog
- 2026-12-17: Large category change threshold is more than 50 transactions, not 500 (owner ruling D-088).
- 2026-12-24: 30 provider files in 10 minutes instead of 10 (D-145).
- 2026-12-22: Refused attempts are not counted, and an upload takes its place before its file is received (review of M10-10).
