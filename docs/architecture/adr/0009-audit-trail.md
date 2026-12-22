# 0009 Audit trail
Status: accepted
Date: 2026-12-17
Owner: software architect
Amended by: ADR 0023 (audit entries are removed only by the release role, for one user: by their erasure, or by a restore that replaces their trail with the one in a copy and records itself as `user.restore`)

## Context
NFR-AUD-01, FR-DATE-07, FR-APR-04/05/06, FR-IMP-13, FR-RUL-11: record who, when, previous value and optional reason for classification, flag, notes, effective date, approval and import undo; history is never silently overwritten.

## Decision
- One table `audit_entry` (fields in data-model.md): `id`, `occurred_at`, `actor_user_id`, `action` (from the Action catalog), `entity_type`, `entity_id` (plain text, no foreign key, so entries survive deletion of an undone batch's rows), `changes` (list of field, old, new), `reason` (nullable), `operation_id` (groups one bulk operation), `details` (JSON, counts and ids only).
- Written by the command layer in the SAME database transaction as the change; a change without its audit entry cannot commit. One entry per changed transaction for bulk operations plus one summary entry for the operation.
- Append-only: the application's database role has no UPDATE or DELETE on the table. Retention: forever (small).
- Audited: transaction category, flag, notes, effective date and its reason and source (user or import), approval state, manual-mark clearing, import commit and undo (with the lists of modified and approved rows removed), the one-time `rekey` of an adopted legacy row, rule changes, category changes (rename, re-parent, cancel with replacement and the rules retargeted, re-point, reactivate, delete, ADR 0018), template, setting and opening-balance changes, user and session security events.
- Not audited: reads, filters, view preferences.
- The UI shows a transaction's history (previous category, who, when, reason) from this table.
- Audit entries contain ids and changed values only; never the file name or file content.

## Why
Co-committing with the change and revoking UPDATE/DELETE makes the trail trustworthy without a heavy event-sourcing design.

## Consequences
Every new mutation must go through the command layer (enforced by the route-registration test of ADR 0004).
