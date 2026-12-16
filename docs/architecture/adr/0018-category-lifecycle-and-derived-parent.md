# 0018 Category lifecycle (cancel with replacement) and parent derived at read time
Status: accepted
Date: 2026-12-16
Accepted: 2026-12-16 (owner answers relayed by the coordinator)
Owner: software architect

Implements: D-045 (re-parent always applies to all transactions), D-046 (cancel with replacement; delete and rename redesigned). Replaces the stored-parent design of the 2026-12-15 data model and the FR-CAT-02 rename, FR-CAT-05 delete-and-reassign concepts. Related: FR-CAT-01..04, FR-APR-03.

## Context
The owner wants (1) re-parenting of a sub category to apply everywhere, approved rows included, with no split parents; (2) a way to retire a category without losing traceability: "cancelled from now on" with a replacement used by charts and reports (example: "Grocery shop" cancelled, replaced by "Shopping"); old transactions keep their original category.

## Decision

### 1. Parent is derived, not stored
A transaction stores only its sub category (`category_id`). Its parent is always `category.parent_id` at read time, and reports use the parent of the ROLLED-UP category (section 2). `transaction.parent_category_id` is removed. Consequences: re-parenting changes one `category` row and every report and filter follows immediately for all transactions, approved ones included; no split parents are possible by construction; the approval trigger (ADR 0003) is not involved because no transaction row changes.
- Past reports change retroactively when the mapping changes. Therefore a re-parent shows a confirmation preview: per year, the totals of the old parent and the new parent before and after (same idea as FR-APR-09), and requires explicit confirmation. The category row is audited (old parent, new parent, optional reason, number of transactions affected as computed at that moment).
- The legacy reconciliation (FR-MIG-02) must still be reproducible after a later re-parent: the migration run stores its reconciliation report (per category and month totals, plus the mapping used) in the migration batch `report`; the live report can be recomputed "as at migration" from the audit history of category parents when needed.

### 2. Cancelled categories and replacement
`category` gains: `status` (`active` | `cancelled`), `replacement_id` (nullable FK to `category`), `cancelled_at`, `cancelled_by`, `cancel_reason` (optional). Rules:
1. Only sub categories are cancelled. A parent with no active sub categories is hidden from pickers; it is not "cancelled" (it simply has nothing to assign). Parents are renamed and re-parented-into freely.
2. Reserved categories (`unclassified`, `internal_transfer`, `charity`) cannot be cancelled and cannot be a replacement (a roll-up into them would change totals, charity or exclusion semantics).
3. Cancel requires a replacement: an ACTIVE, non-reserved sub category of the SAME kind (income or expense), not the category itself. A chain is allowed: if the replacement is later cancelled, roll-up follows the chain to the first active category.
4. Cancelled means: cannot be chosen for any new assignment (manual classification, queue, bulk assign, re-apply, create-rule, import classification, migration of new rules) and cannot be the target of a new or edited rule; its old transactions keep `category_id` unchanged (traceability, approved rows untouched, IDs untouched).
5. Roll-up: view `category_resolved(category_id, active_category_id)` built with a recursive query over `replacement_id` (depth limit 10, enforced). Dashboards, charts, month matrix, charity category share, cash-flow, group-by-category and the default category filter use `active_category_id` and its parent. The ledger shows both: the stored category (column `category`) and the roll-up (column `category_rollup`), each filterable and sortable (FR-XC-01); a cancelled category displays with a text marker "cancelled, reported under <replacement>".
6. Flags, type, refund indicator and charity period never change by roll-up: they stay as stored on the transaction (the flag is per transaction; type/refund come from the stored category's kind, which equals the replacement's kind by rule 3).

### 3. Cycle and consistency protection
- A cancelled category's replacement must be active at the moment it is set; an active category is never cancelled while it is the replacement of a still-needed chain without the chain being extended: cancelling X with replacement R is allowed even if others point to X (their chains now continue X to R).
- A trigger on `category` rejects any change that would make a walk along `replacement_id` revisit a row or exceed depth 10 (cycle impossible if rule 3 holds; the trigger is the safety net).
- Changing a cancelled category's replacement ("re-point") is allowed and revalidated by the same rules.
- Reactivation: a cancelled category can be restored to `active` (clears `replacement_id`); roll-up of its old transactions stops; chains passing through it end at it. Reactivation shows the same retroactive-report preview. Name clash with an active sibling blocks it.

### 4. Rules pointing to the category
Cancelling X lists the rules whose target is X (count and rows) in the confirmation and, on confirm, RETARGETS them to the replacement in the same operation (audited per rule with old and new target and a shared operation id). Reactivation does not retarget back automatically; it offers "restore these N rules" from the same operation id. Defense: classification resolves a rule target through `category_resolved` if it ever points to a cancelled category, never assigning a cancelled one.

### 5. Approved transactions, imports, migration
- Approved transactions keep their category (nothing is rewritten); FR-APR-03 no longer lists re-parent or cancel as something to protect against, because neither rewrites transactions; re-apply of rules still skips approved rows.
- Import and re-apply classify only into active categories.
- Migration inserts the legacy categories as active; the owner may cancel afterwards. Reconciliation compares on STORED categories as of the migration run.

### 6. Rename, delete, merge
- Rename: always allowed, relabels everywhere (no totals change), audited, unique among siblings of the same kind (case-insensitive). Reserved categories may be renamed in label only (their marker is internal).
- Delete: only for a category that has never been used (no transactions, no rules, not a replacement, never referenced); hard delete, audited. Anything used is cancelled instead. FR-CAT-05 "delete and reassign in one step" is replaced by "cancel with replacement".
- Merge: not a separate feature; cancel A with replacement B (roll-up) is the non-destructive merge. If the owner also wants to physically move A's transactions to B, that is an ordinary bulk classification (respecting approval; approved rows only through the explicit "include approved" choice of FR-APR-04).

### 7. Audit
Every category change is an audit entry on `entity_type = category`: rename, re-parent, cancel (replacement, reason, rules retargeted), re-point, reactivate, delete. Retroactive effects are described in `details` as counts, not by rewriting any transaction.

## Why
Deriving the parent and rolling up at read time gives the owner the "one parent in every view" and "reports follow the replacement" behavior with no data rewriting, no approval conflicts and complete reversibility; the stored original category keeps full traceability and AI-ready provenance.

## Consequences
- Reports are not frozen: a later mapping change alters past reports; hence previews and audit. An "as at date" report is possible later from the audit trail.
- Queries join `category_resolved`; for thousands of rows this is trivial; it is a view, not stored data.
- The column registry gets `category` and `category_rollup` columns (ADR 0016).

## Owner answers (2026-12-16, Q-068: yes to all four)
Rules move automatically to the replacement; retroactive report changes with preview and audit are accepted; a cancelled category can be reactivated; a never-used category can be deleted.

## Owner questions that were asked (plain language)
1. When a category is cancelled, should its rules move automatically to the replacement? Recommended yes, shown in the confirmation (Q-068).
2. Is it acceptable that past reports change when a category is re-parented or cancelled (with a before/after preview and an audit entry)? Recommended yes (that is the point of D-045 and D-046); a frozen "as at" report can come later.
3. May a cancelled category be brought back? Recommended yes, with the same preview.
4. Is a never-used category deletable outright? Recommended yes.
