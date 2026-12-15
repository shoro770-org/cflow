# 0004 Authentication and access control
Status: draft
Date: 2026-12-15
Owner: software architect

## Context
Two household users with identical rights now; per-user-type permissions later (NFR-EXT-01, D-013). No shared static secret (NFR-SEC-01). Unauthenticated requests return no data (NFR-PRIV-01). The audit trail records who acted (NFR-AUD-01).

## Options considered
A. Own module: password (argon2id) + TOTP second factor, server-side sessions in the database. B. "Sign in with Google" limited to two allowed accounts. C. Passkeys (WebAuthn) only. D. Email magic links (needs an email service, a third party, and mail access = login).

## Decision
Option A, recommended; the second factor is an owner decision (Q-027).
- Users table with `role` (V1: one role, `member`, holding every action). No public sign-up page. The first user is created through a one-time bootstrap token set by the owner in the host's secret settings and disabled after first use; the second user is invited by the first (one-time link, shown in the app, no email).
- Passwords: argon2id, minimum length 12, no composition rules. Login rate-limiting per account and per address, with exponential delay. Optional TOTP enrolment; if the owner chooses, it is mandatory (Q-027). TOTP secrets are encrypted at rest with a key from the environment.
- Sessions: random 256-bit token in an HttpOnly, Secure, SameSite=Lax cookie; only a hash of the token is stored; sliding expiry (default 14 days idle, 90 days absolute), revocation on password change and a "sign out everywhere" action.
- CSRF: SameSite plus a double-submit header on every state-changing request; CORS closed (same origin only). Security headers (CSP without inline script, HSTS, no sniff, frame-deny, referrer none).
- Password recovery without email: the other household user can reset a password (audited), plus a documented owner-only recovery through the host console (bootstrap token again).
- Permission-ready: every mutation is a named Action from one catalog in `packages/contracts` (for example `import.commit`, `import.undo`, `tx.classify`, `tx.approve`, `tx.set_effective_date`, `rule.edit`, `category.edit`, `settings.edit`, `template.edit`, `user.manage`). All mutations run through one command layer: `run(actor, action, input)` checks `authorize(actor, action, resource)` then performs the change and writes the audit entry in one database transaction. V1 policy: `member` is allowed everything. A test fails if an API route that mutates data is not registered with an Action.

## Why
Self-contained, no third party in the login path, no email provider, fully testable; the command layer is the single place where permissions, audit and approval protection attach, which is what makes later "view-only" a policy change, not a feature rewrite.

## Consequences
We own security-sensitive code (small, reviewed in M9). Lost second factor needs the recovery path. Passkeys or Google sign-in can be added later behind the same session layer.

## Critical question
Require an authenticator-app code at login? Owner's call (Q-027). Recommended: yes.
