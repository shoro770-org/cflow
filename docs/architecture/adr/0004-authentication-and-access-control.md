# 0004 Authentication and access control
Status: accepted
Date: 2026-12-16
Accepted: 2026-12-16 (owner answers relayed by the coordinator)
Owner: software architect
Amended by: ADR 0023 (many invited users with one operator, each with their own data set)

Revised after owner feedback round 1 (Sign in with Google evaluated). Replaces the 2026-12-15 text of this draft.

## Context
Two household users with identical rights now; per-user-type permissions later (NFR-EXT-01, D-013). No shared static secret (NFR-SEC-01). Unauthenticated requests return no data (NFR-PRIV-01). Audit records who acted (NFR-AUD-01).

Plain explanation of an authenticator app (for the owner): it is a small app on your phone (for example Google Authenticator) that shows a 6-digit code which changes every 30 seconds; after typing your password you also type the current code, so someone who stole your password still cannot get in without your phone.

## Options considered
A. **Sign in with Google (OpenID Connect)** limited to an allow-list of the two household Google accounts; no passwords stored by cflow.
B. **Own passwords (argon2id) + authenticator-app code (TOTP)**, own recovery.
C. **Combination**: Google as primary, own password + TOTP as a second, break-glass way in.

Facts read from Google's pages on 2026-12-16 (developers.google.com OpenID Connect guide; support.google.com OAuth consent/verification page): the ID token carries `sub`, `email`, `email_verified`; Google says never to use the email as the unique key and to use `sub`, "unique to a Google Account even if the user changes their email address"; the token may carry an `amr` claim listing how the user signed in (for example `mfa`, `pwd`, `swk` for a passkey) "if present"; Google verification of the app "is not required" while the publishing status is Testing or the user type is Personal or Internal. NOT verified here: whether a Google Cloud billing account is needed to create the OAuth client, and the test-user cap; confirm at setup.

## Comparison

| | A. Google sign-in | B. Own password + TOTP | C. Both |
|---|---|---|---|
| Security | Strong if both accounts use Google 2-Step Verification or passkeys (the owner should enable it; cflow can additionally require the `amr` claim to include `mfa` or `swk` when present, but cannot rely on it being present). No password database to leak. Attack surface: redirect handling (state, nonce, PKCE, exact redirect URI, token validation). | Strong with TOTP; we store password hashes and encrypted TOTP seeds, so a database leak has more to lose; we own brute-force protection and the code. | Largest surface: both paths must be secured. |
| Setup effort (owner) | One-time: create a free Google Cloud project, an OAuth client and a consent screen in Testing status, add the two accounts as test users; paste client ID and secret into the host's secret settings. Roughly 20 minutes with a guide. | None beyond choosing a password and scanning a QR code once. | A plus B. |
| Build effort | Small: standard OIDC library, allow-list check. | Medium: hashing, throttling, TOTP, enrolment, reset flows. | Largest. |
| What Google learns | That these two accounts signed in to an app with this name and address, and when (login events). Never any financial data. | Nothing (unless the owner also uses Google elsewhere). | Same as A. |
| Lock-in and recovery | Tied to the two Google accounts. If one account is lost, Google's own account recovery applies; the other household user can add a replacement email to the allow-list (audited). If both are lost, owner break-glass: change the allow-list through the host's secret settings (bootstrap setting) and sign in with a new account. | Recovery by the other user (reset) or by the owner through the host console; lost phone needs backup codes. | Break-glass is built in, at the cost of more code. |
| Permission-ready design | Same: a `user` row keyed by Google `sub` with a `role`; every action still goes through the command layer. | Same. | Same. |
| Audit identity | `user.id` (internal) mapped from `sub`; email and display name stored for readability, never used as the key. | `user.id`. | `user.id`. |
| Local development and tests | Needs a fake identity provider: tests use a local mock OIDC provider (library or tiny stub) and a development-only sign-in switch that is compiled out of production builds; CI never contacts Google. | Straightforward. | Both. |

## Decision
**Recommend A: Sign in with Google (OIDC), allow-list of two accounts, no cflow passwords.** One decision, simpler for the owner (no passwords to remember, no extra app, Google's own recovery), fewer secrets for us to guard. The owner must turn on Google 2-Step Verification (or passkeys) on both accounts; cflow shows a warning on the settings page if the last sign-in lacked `mfa`/`swk` in `amr` (informational, since the claim is optional).
Fallback if the owner dislikes depending on Google: B (own password + TOTP), kept fully specified below so the choice can flip without redesign; C is not recommended (largest surface).

### Design (A)
- Authorization code flow with PKCE, `state` and `nonce`, exact redirect URI on the host address; server validates `iss`, `aud`, `exp`, `nonce`, `email_verified = true`; identity key is `sub`. Scopes: `openid email profile` only. No refresh tokens, no Google API access.
- Allow-list: table `user` with `google_sub` (set on first sign-in) and `email` (pre-registered by the existing user or by the bootstrap setting); a Google account not on the list gets a plain "not authorized" page and no data. Adding a user is an audited action `user.manage`.
- Bootstrap and break-glass: the host setting `BOOTSTRAP_EMAIL` names the first user, who becomes the operator. It works only while there is no active operator, and then also repairs the list: an existing user with that address, a member or a removed one included, becomes the operator of their own data. While there is an active operator it is ignored. Each use is audited and logged. The database enforces this (`cflow_break_glass`, migration 0015): the server's role cannot choose a role itself.
- A changed or lost Google account (review of M10-06): a reset lets the next Google account with the listed address have that user's data, for 24 hours; the operator is told so before. A changed address, the operator's own included, is an operator command (`user change-address`), and so is handing over the role (`user hand-over`): runbook section 10. Google does not vouch for addresses outside Gmail and Workspace, so a reset is only as safe as the address.
- Sessions: own server-side sessions in the database after sign-in: random 256-bit token in an HttpOnly, Secure, SameSite=Lax cookie, hash stored, sliding expiry (8 hours idle, 30 days absolute; values and the Google re-confirmation window of 15 minutes are in ADR 0022, D-069), revocation, "sign out everywhere". Optional re-sign-in with Google for sensitive actions (import undo, user.manage) older than 15 minutes.
- CSRF: SameSite plus double-submit header on state-changing requests; CORS closed; security headers (CSP without inline script, HSTS, no-sniff, frame-deny, referrer none).
- The Google OAuth client secret lives only in the host's secret settings (ADR 0005); it is rotatable.
- Permission-ready: every mutation is a named Action from the catalog in `packages/contracts`; all run through `run(actor, action, input)` which calls `authorize(actor, action, resource)`, performs the change and writes the audit entry in one transaction. The rule: every user may do everything in their own data set, and the `user.*` actions belong to the operator, except ending one's own sessions (`operatorManagesUsers`, `apps/server/src/command`). A test fails if a mutating route lacks an Action.

### Design if B is chosen
argon2id passwords (minimum 12 characters), login throttling, mandatory TOTP with encrypted seed and backup codes, invite link without email, reset of the other user's password by the other user (audited) and owner recovery through the host console; sessions, CSRF and Actions as above.

See also ADR 0022, which sets the session lifetime, transport and throttling values (D-069) and supersedes the 14 and 90 day example above.

## Consequences
The mock provider and the compiled-out dev sign-in are part of F-04. Google may change its console or terms; the allow-list and session layer stay ours, so switching to B or adding passkeys later changes only the sign-in step. Q-027 is replaced by the Google question below.

## Critical question (owner)
Use Google sign-in for both household accounts, or separate cflow passwords with an authenticator-app code (Q-066)? Owner's answer (2026-12-16): Google sign-in accepted.

## History
2026-12-15 text recommended own passwords plus TOTP; replaced at the owner's request after an evaluation of Google sign-in.
2026-12-17: Session lifetime corrected to 8 hours idle and 30 days absolute (D-069, ADR 0022); the 14/90 days were a draft value.
2026-12-23: `BOOTSTRAP_EMAIL` works only while there is no active operator; time limit of a reset; address change and hand-over; the operator's rule is part of the policy (review of M10-06).
