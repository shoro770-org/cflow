# 0007 AI-readiness and where a future AI feature plugs in
Status: accepted
Date: 2026-12-17
Owner: software architect

## Context
NFR-AI-01, D-024, R-008: AI analysis is a central later feature; V1 must make it feasible, contains no AI function, and sends nothing to an AI provider. No AI may ever reach credentials (NFR-SEC-02). What data may go to a provider is undecided (R-008).

## Decision
V1 provides the data foundation only:
1. Typed, consistent fields: category ids, flag, type, refund indicator, original and effective dates, integer amounts, classification source (`rule`, `default`, `manual`, `migrated`; enum values can be added, for example `ai_accepted`), classified-by rule id, approval state and reason fields; no free-text encodings.
2. Full history: the append-only audit trail with previous values and reasons.
3. Stable IDs, import batches and rule order; every table has a documented meaning in `data-model.md`.

Where AI plugs in later (not built):
- A server module `ai-gateway` behind the same command layer. It reads data only through an allow-listed "AI data view" (a read-only database role limited to views that omit file names, account identifiers, notes by default and everything credential-like), applies the anonymization policy decided under R-008, and records every outbound call in an `ai_outbound_log` (what fields, how many rows, when; not the content).
- The AI provider key lives in the server's secret scope; bank credentials live in the collector's scope (ADR 0005). The gateway has no path to the collector's secrets and no read access to anything outside the AI data view.
- AI output is a suggestion record (for example a proposed category with confidence), never a direct change. Accepting it is a user action that becomes a normal manual classification with provenance `ai_accepted`, audited, and respects approval protection.
- AI features are Actions in the catalog, so they can be gated per user type.

## Why
Suggestions-only plus an allow-listed read view keeps the AI useful and bounded: it cannot change approved history, cannot see credentials, and what it was shown is auditable.

## Consequences
No schema work for AI is needed now beyond the enum extension and the typed columns above. The privacy decision (R-008) must precede any outbound call. Claude Code as a development tool is separate from this product feature and has no production access (ADR 0005).
