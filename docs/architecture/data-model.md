# cflow data model
Status: accepted
Date: 2026-12-17
Owner: software architect

Entities, key fields, relationships and invariants for V1. Types are logical (PostgreSQL in
practice, ADR 0003). All examples are invented. Money is integer agorot (ADR 0015; derived charity values use the exact `Micro` unit, nothing is ever rounded); dates are calendar
dates; `ts` means a timestamp with time zone.

## 1. Overview of relationships

```
provider 1---* import_template      provider 1---* account
account 1---* transaction           import_batch 1---* transaction
category(parent) 1---* category(sub) 1---* transaction (sub only; parent derived at read time)
category(cancelled) ---replacement---> category (active), see ADR 0018
category(sub) 1---* rule            rule 0..1---* transaction (classified_rule_id, provenance)
user 1---* session                  user 1---* audit_entry (actor)
transaction ...... audit_entry      (entity_id text, no foreign key)
setting (key/value)                 
```

## 2. Entities

### provider
Fixed set in V1, data so more can be added. `code` (PK: `discount`, `poalim_agudat`, `cal`, `isracard`, `max`), `name_he`, `kind` (`bank` | `card`), `history_only` (boolean, default false). Amex is not a provider (D-071), but its legacy rows are migrated as history (D-083): the migration seeds one extra provider row `amex` (`kind` card, `history_only` true, name "American Express"). A `history_only` provider has no import template, is never offered in the upload, and exists only so migrated rows and their accounts keep the provider label; it cannot be reactivated without a new decision.

### account (a bank account or a card of the household)
`id`, `key` (UNIQUE, IMMUTABLE opaque code such as `card-a`; used inside transaction IDs; never derived from a real number), `provider_code` FK, `display_name`, `source_identifiers` (text[]: the labels that the history migration connected to this account, so that a second run finds it again; they hold the last four digits and are never shown on the account), `opening_balance_minor` (default 0, FR-SET-06), `active`.
Invariants: `key` never changes or is reused; a file identifier maps to at most one account per provider.

### import_template
One row per provider (`provider_code` UNIQUE, current version): `mapping` (JSON validated by a versioned schema: header rows to skip, column mapping incl. optional reference/extras, debit/credit columns, date format, delimiter, encoding hint, sign convention), `identity_profile` (JSON: `reference_mode` none|check|identity, `extras` list), `updated_at`, `updated_by`.
Invariant: changing a template affects only later imports; the batch keeps a snapshot.

### import_batch
`id`, `kind` (`file` | `migration` | `collector`, later), `status` (`committed` | `undone`), `provider_code`, `file_name` (the only place a file name is stored), `committed_at`, `committed_by`, `rows_added`, `rows_duplicate`, `rows_unparseable`, `file_date_min`, `file_date_max`, `export_local_at` (naive timestamp from the file preamble, nullable; the provider's time zone is not assumed), `first_row` and `last_row` (JSON snapshot of the first and last parsed data rows in FILE ORDER: date, amount, direction, description, account identifier, reference; before classification), `report` (JSON: counts, row numbers with reason codes for unparseable rows, duplicate row numbers with the matching existing transaction id, zero-amount row numbers, "possible changed row" notes (row number, the related transaction id and the reason `reference_differs` or `reference_on_other_row`, never the reference itself; ADR 0013 reference handling), warning counts and identical-row group counts keyed by the file line of the group's first row; no file content and no row text), `template_snapshot` (JSON), `undone_at`, `undone_by`, `undo_reason` (nullable).
Undo (M2-07a): `import.undo` deletes the batch's transactions and sets `status`, `undone_at`, `undone_by`, `undo_reason` in one transaction under the advisory lock of the data set and the provider; the batch keeps every history field. "Manually modified" (interim, M3 refines it): `classification_source = 'manual'` or `maaser_flag` or `notes IS NOT NULL`. `export_local_at` is read by the history view as naive text; the import does not fill it yet.
Invariants: a batch row is never deleted (undone batches stay in the history, FR-IMP-13); `status = undone` implies `undone_at` and `undone_by` are set; after undo no transaction references the batch; nothing else from the file is stored.

### category
Single table for both levels. `id`, `name`, `kind` (`income` | `expense` | `transfer` | `unclassified`), `parent_id` (NULL for parent categories, FK to a parent for sub categories), `reserved_key` (nullable: `unclassified`, `internal_transfer`, `charity`), `sort_order`, `status` (`active` | `cancelled`), `replacement_id` (nullable FK, required when cancelled), `cancelled_at`, `cancelled_by`, `cancel_reason` (optional).
Invariants: a sub category has exactly one parent of the same kind; depth is 2; reserved categories cannot be deleted, cancelled, used as a replacement or have their kind changed (FR-CAT-03); each reserved category is a sub category under a reserved parent of the same name so every transaction can reference a sub category; a cancelled category has an ACTIVE, non-reserved sub category of the same kind as replacement, never itself, and walking `replacement_id` never cycles nor exceeds depth 10 (trigger); a cancelled category cannot be assigned to a new transaction or be the target of a rule (ADR 0018); a category that was ever used is cancelled, not deleted; `charity` is kind `expense` and its rules carry no flag. View `category_resolved(category_id, active_category_id)` rolls cancelled categories up to their first active replacement; reports and the default category filter use it.

Service (M1-07, `apps/server/src/categories`): every change is the action `category.change` through the command layer with one audit entry (rule retargeting adds one `rule` entry per rule sharing the operation id). Re-parent, cancel, re-point, reactivate and delete require explicit confirmation; previews are read-only. Reserved categories and their reserved parents cannot be deleted, cancelled, re-parented or receive other subs. Rules are reached through a `RuleStore` port until the rule table arrives with M3.

### rule
`id`, `list` (`income` | `expense`), `position` (integer, UNIQUE per list, deferrable so reorder is one transaction), `keyword`, `keyword_norm`, `match_mode` (`substring` default | `whole_word`), `is_system` (seeded rule, shown with a "system rule" label; moving or deleting needs explicit confirmation), `target_category_id` (a sub category), `maaser_flag` (boolean), `created_at/by`, `updated_at/by`.
Invariants: keyword is non-empty after normalization (FR-RUL-03); target kind matches the list (income rules target income categories, expense rules target expense, `charity`, `internal_transfer` or `unclassified`); the seeded payment-app rules ("bit", "paybox") are system rules with `match_mode = whole_word`, sit first in the expense list and target `unclassified` (FR-RUL-04, owner decision D-062: whole-word matching for the seeded rules; whether users may also set `whole_word` on their own rules: yes, every rule has the switch, off by default for new rules, D-081; whole word means the keyword is delimited on both sides by the start or end of the normalized text or a character that is not a letter or digit, so "bit" matches "BIT*PAY" but not "orbit" or "bit2"); first match in `position` order wins (FR-RUL-02).

### transaction
| Field | Notes |
|-------|-------|
| `id` text PK | ID v1 (ADR 0013), e.g. `t1_a025...`; immutable |
| `id_version`, `content_key`, `occurrence` | `1`; content hash without occurrence; 1-based occurrence among identical rows |
| `identity_status` | `native` (from a provider file or collector), `legacy` (migrated, not yet matched to a provider row), `confirmed` (a legacy row matched or adopted by a provider row, ADR 0013) |
| `import_batch_id` NOT NULL FK | every row traces to its batch; migrated rows belong to a `migration` batch (FR-IMP-08) |
| `account_id` FK | also gives provider |
| `original_date` date NOT NULL | from the file, immutable; for card providers the PURCHASE date (D-047) |
| `billing_date` date NULL | card billing (charge) date from the file when present; informational, never edited |
| `installment_no`, `installment_total` smallint NULL | "n of N" from the file for installment rows (ADR 0019); filterable |
| `effective_date` date NULL | override; NULL means same as original (FR-DATE-01) |
| `effective_date_source` | `user` or `import` (automatic installment billing date, reason "installment", ADR 0019); NULL when no effective date |
| `effective_date_reason` text NULL | last reason, shown beside the dates (FR-DATE-02); full history in the audit |
| `direction` | `debit` or `credit`, from the file, immutable |
| `amount_minor` bigint NOT NULL | agorot, 0 <= amount <= 9,999,999,999 (CHECK; maximum 99,999,999.99); zero is valid and stored (D-088); never rounded: a file amount with more than 2 decimals is unparseable, above the maximum is unparseable (`amount_too_large`) |
| `type` | `income` or `expense`, derived (section 3) |
| `is_refund` boolean | derived; true only for type expense |
| `description` text, `description_norm` text | as parsed (control characters removed); normalized text for matching and search |
| `provider_ref` text NULL | the provider's reference when present (diagnostics only; not part of the ID unless proven reliable, D-049, ADR 0013) |
| `id_extras` text NULL | normalized identity extras that were hashed |
| `category_id` | the stored sub category (NOT NULL, `unclassified` when unknown); the parent is derived through `category.parent_id` at read time (D-045, ADR 0018); never a parent column on the transaction |
| `maaser_flag` boolean NOT NULL | |
| `classification_source` | `rule`, `default` (no rule matched), `manual`, `migrated` (extendable, ADR 0007) |
| `classified_rule_id` NULL FK ON DELETE SET NULL | the rule that produced the classification |
| `notes` text NULL | user-entered, never touched by imports or rules |
| `approval_state` | `unapproved` (default) or `approved`; `approved_at`, `approved_by` |
| `created_at`, `updated_at` | |

Invariants (database CHECK, trigger or constraint):
1. `0 <= amount_minor <= 9,999,999,999` (agorot) (zero rows are stored, D-088; they carry type from the direction and affect no total); `direction = debit` implies `type = expense` and `is_refund = false`.
2. `is_refund` implies `type = expense`; a card credit is always `type = expense, is_refund = true`.
3. `approval_state = approved` implies the sub category is not `unclassified` (FR-APR-01). A direct edit that would set an approved row to `unclassified` is refused ("unapprove first").
4. An approved row's `category_id` and `maaser_flag` change only inside a transaction that set the explicit "allow approved change" variable, which only the explicit-choice commands do (FR-APR-03/04/06); a trigger enforces it.
5. `original_date`, `direction`, `amount_minor` never change after insert; `id` changes only through the audited `rekey` of a `legacy` row (ADR 0013).
6. `classification_source = manual` rows are skipped by every automatic process (FR-RUL-05).
7. Parent grouping is derived: there is no stored parent, hence no split parents; re-parenting or cancelling a category changes reports (previewed and audited) but never a transaction row.
8. A transaction exists only while its batch is `committed`.
9. `effective_date_source` is set exactly when `effective_date` is set; automatic setting happens only for installment rows at import.
10. A user-set effective date lies within 12 months before or after `original_date` (D-078, FR-DATE-01): enforced in the domain function and, for rows with `effective_date_source = user`, by a CHECK (`effective_date BETWEEN original_date - interval '12 months' AND original_date + interval '12 months'`). A bulk set reports the rows refused for this reason and changes the others (FR-DATE-01). The automatic installment date (source `import`, ADR 0019) is not limited, because the billing date of a late installment can lie further out.

### audit_entry (append-only, ADR 0009)
`id` bigserial, `occurred_at` ts, `actor_user_id`, `action` (Action catalog name), `entity_type` (`transaction`, `rule`, `category`, `setting`, `template`, `import_batch`, `account`, `user`), `entity_id` text (no FK), `changes` JSON list of `{field, old, new}`, `reason` NULL, `operation_id` uuid NULL (groups a bulk operation), `details` JSON (counts and ids only).
Invariants: no UPDATE or DELETE by the application role; written in the same database transaction as the change.

### setting
`key` PK, `value` JSON validated per key by a registry. Keys: `extra_percentage_hundredths` (0 for a new user; the user of before the release keeps the stored value, `0012_charity_choice.sql`), `ui_language` (`he`), `ui_direction` (`auto` | `rtl` | `ltr`), `opening_charity_balance_minor` (0), `currency` (`ILS`), `charity_tracking` (`ask` for a new user, then `on` | `off`; D-139, `0012_charity_choice.sql`), `income_counts_for_maaser` (`true` for a new user: income carries the ma'aser flag unless it is taken off; `false` for the user of before the release; FR-SET-07, same migration).

### user, session
`user`: `id`, `email` (allow-list entry), `google_sub` (NULL until the first sign-in; the identity key, ADR 0004), `display_name`, `role` (`member` or `operator`), `active`, `created_at`, `last_login_at`; only if the password variant is chosen also `password_hash` (argon2id), `totp_secret_encrypted`, `totp_enabled`. `session`: `id`, `user_id`, `token_hash`, `created_at`, `last_seen_at`, `expires_at`, `revoked_at`, `last_amr` (informational). `login_attempt`: throttle data (no secrets).

## 3. Derived values (single domain function `deriveTypeAndRefund`, D-043)

A credit (bank or card) is income or a refund according to the KIND of the category it lands in, not by text matching:

| Row | Category | Result |
|-----|----------|--------|
| debit (bank or card) | any | `type = expense`, `is_refund = false` |
| credit | classified into an income-side category (kind `income`) | `type = income`, `is_refund = false` |
| credit | classified into an expense-side category (kind `expense`, including `charity`) | `type = expense`, `is_refund = true` |
| credit | `unclassified`, card credit | provisional `expense`, `is_refund = true` |
| credit | `unclassified`, bank credit with "זיכוי" in the description | provisional `expense`, `is_refund = true` |
| credit | `unclassified`, any other bank credit | provisional `income`, `is_refund = false` |
| any | `internal_transfer` | follows the direction rule (debit expense, credit income); excluded from totals by category kind |

A matching rule wins over the wording; a credit is matched against the income list first and then the expense list, first match winning (D-074, D-043). When the user classifies a credit, the chosen category's kind decides, with no separate switch. A cancelled category's roll-up never changes type or refund (replacements have the same kind, ADR 0018).

Totals use the signed effect: income +amount; expense +amount; refund -amount; rows whose (rolled-up) category kind is `transfer` are excluded (FR-CAT-04). A row's type and refund indicator are recomputed whenever its category changes, in the same transaction.

## 4. Computed, not stored
Category and period totals (grouped by the parent of the rolled-up category), month-by-category matrix, charity figures and running balance (exact, ADR 0015), unclassified counts, import duplicate reports, date-basis views. Nothing aggregated is stored, so nothing goes stale.

### Users and sessions (F-04)
`app_user(id, email, google_sub, display_name, role, active, created_at, binding_open_until)`: the allow-list; `google_sub` is the identity key (set on first sign-in, unique), `email` is unique case-insensitively and only pre-registers a row; `role` is `member` or `operator` (invites, removes and resets users; no access to their ledgers; migration `0011_operator.sql`); `binding_open_until` is until when a reset row accepts a new Google account (empty: never reset, or bound since; migration `0015_user_access.sql`); no password or password-hash column exists. `auth_session(id, user_id, token_hash, csrf_token, created_at, last_seen_at, absolute_expires_at, last_signin_at, revoked_at)`: server-side sessions, the token itself is never stored (SHA-256 hash only); idle limit 8 hours and absolute limit 30 days (ADR 0022). Migration `0001_auth.sql`.

### Audit trail (F-05)
`audit_entry(id, occurred_at, actor_user_id, action, entity_type, entity_id, changes, reason, operation_id, details)` as in ADR 0009: written by the command layer in the same transaction as the change, `entity_id` is plain text (no foreign key), `action` is a name of the catalog in `packages/contracts`. Append-only: triggers refuse UPDATE, DELETE and TRUNCATE whatever role the application uses. Migration `0002_audit.sql`.

### Backup runs and gate record (F-08)
`backup_run(id, kind scheduled|download, started_at, finished_at, ok, size_bytes)`: times, size and result of backups; never data. `gate_record(name restore_drill|provider_terms, recorded_at, passed, detail)`: the gates of NFR-HOST-01 (D-050); `detail` holds counts only. Migration `0003_backup_gates.sql`. The full-copy export registry (`apps/server/src/jobs/backup/export.ts`) lists the tables that are backed up and restored: users and the audit trail at F0; sessions, backup runs and the migration log are not restored data.

### Ledger core (M1-01)
Migration `0004_ledger_core.sql` creates `provider` (seeded with the six codes, `amex` history only), `account`, `import_batch` (minimal shape, never deleted, undo refused while transactions reference it), `category` with the view `category_resolved(category_id, active_category_id)`, `transaction` and `setting` (seeded with the defaults above; `opening_charity_balance_minor` is stored as a JSON string of integer agorot). The three reserved categories and their reserved parents are inserted by the migration (names are English labels, renamable). Enforced in the database: invariants 1, 2, 3, 5, 8, 9 and 10 of the transaction, the type and refund consistency with the category kind (section 3), no assignment of a cancelled category, the category rules of this section 2 (same-kind parent, depth 2, reserved protections, replacement active, non-reserved, same kind, no cycle, chain of at most 10). Enforced later: the foreign key of `transaction.classified_rule_id` (migration 0005, M3-02) and invariant 4, the approved change variable (migration 0006, M3-07a). The partial index on unclassified rows cannot be expressed on `category_id` alone and is left to M1-03. `provider.name_he` holds English placeholders until the Hebrew labels come through the i18n resources. The domain function `deriveTypeAndRefund` (`packages/domain/src/classification/`) implements the table of section 3.

### Rules (M3-02)
Migration `0005_rules.sql` creates `rule` (section 2): two lists with positions 1..n per list, the key `(list, position)` unique and deferred so a reorder shifts many positions in one transaction, `keyword_norm` from the single normalization (ADR 0013), `match_mode` substring or whole word (off by default, D-081), `is_system` for the seeds, `maaser_flag`. A guard trigger refuses a change of list or system mark, a target that is not a sub category, a target kind that does not fit the list, a cancelled target on insert or retarget, and the ma'aser flag on a rule that targets the charity category (D-118). The income list may target income or internal-transfer categories (ds-rules income rule 4); the expense list may target expense, internal-transfer or unclassified categories. The migration seeds the two payment-app system rules ("bit", "paybox", whole word) first in the expense list, targeting the reserved Unclassified (D-062, FR-RUL-04).

### Ledger views (M1-03..M1-06)
Amounts shown in any filtered view are the sums of the rows shown (signed effect as in section 3). The running balance of an account is its opening balance plus credits minus debits in (original date, id) order and is not changed by filters. The unclassified indicator follows the selected period only. The text filter uses `lower(description)` until the ADR 0013 normalization fills `description_norm` (the seed only lower-cases it; the import arrives in M2). The provider column `name_he` holds English placeholders until the owner-approved Hebrew labels arrive.

### Database roles (M10-02, ADR 0023)
Migration `0009_roles.sql` creates `cflow_app` (the running server: owns nothing, reads and writes the tables, only adds to `audit_entry`, `migration_check` and `migration_acceptance`, only reads `provider` and `gate_record`) and `cflow_backup` (reads every table that is backed up, writes only `backup_run`). A new table is out of reach for both until its migration grants it; the schema snapshot lists the rights.

### Owner of the ledger (M10-04, ADR 0023)
Migration `0010_owner.sql` adds `owner_id` (NOT NULL, FK `app_user`) to the nine ledger tables: `account`, `category`, `rule`, `setting`, `import_batch`, `transaction`, `audit_entry`, `migration_check`, `migration_acceptance`. Its default is `cflow_owner()`, the data set opened by the current database transaction (`cflow.owner_id`), so an insert without an open data set fails.

- Keys per owner: `transaction (owner_id, id)`, `setting (owner_id, key)`, `account (owner_id, key)`, `category (owner_id, reserved_key)`, the active category name and `rule (owner_id, list, position)`. "UNIQUE" in section 2 means unique in one data set.
- References between ledger tables are `(owner_id, ...)`: a row can never point at a row of another owner, whatever role writes it. `owner_id` never changes (trigger `owner_guard`).
- Row-level security is on for all nine: `cflow_app` sees and writes the open data set only, `cflow_backup` reads all, the owner of the tables is not limited. `category_resolved` runs with the caller's rights.
- `cflow_starter_data(owner)` gives a new data set its reserved categories, the two payment-app rules and the default settings (moved here from the seeds of 0004 and 0005); it runs at every sign-in and does nothing the second time.
- Existing data moves to the user named by `MAIN_USER_EMAIL`; the migration compares every row before and after and stops on a difference (operations runbook section 8).

A new ledger table needs `owner_id`, both policies, a `(owner_id, ...)` reference for every ledger table it points at, and a place in the export registry.

### Migration bookkeeping (F-02)
`schema_migrations(id text primary key, applied_at timestamptz)` is created by the migration runner (`apps/server/src/db/migrate.ts`), not by a migration file. It records which plain SQL migrations ran; it holds no household data. Migrations are forward-only files named `NNNN_name.sql` in `apps/server/src/db/migrations/`.

## 5. Indexes (starting set)
Since M10-04 every index of `transaction` and `audit_entry` starts with `owner_id`.
`transaction(original_date)`, `(account_id, original_date)`, `(category_id)`, `(import_batch_id)`, `(approval_state)`, partial index on `category_id` where unclassified, trigram on `description_norm` if search is slow; `audit_entry(entity_type, entity_id, occurred_at)`; `rule(list, position)` unique deferrable; `category(replacement_id)`; `transaction(identity_status)` partial index where `legacy`.

## 6. Retention and sensitivity
Sensitive columns: `description`, `notes`, `amount_minor`, `file_name`, `first_row`/`last_row`, `account.source_identifiers`. None is ever written to logs (ADR 0006). Uploaded files are never stored. Real data never appears in docs, seeds or tests.

## Changelog
- 2026-12-15: Initial draft (architect).
- 2026-12-16: Owner feedback round 1: parent derived at read time and no stored parent (D-045); category cancel with replacement (D-046, ADR 0018); credit type by category kind (D-043); exact amounts, no rounding (D-044); purchase date, billing date and installment fields (D-047, ADR 0019); `identity_status` and the audited `rekey` for migrated rows (D-048, D-049, ADR 0013); reference demoted to diagnostics.
- 2026-12-17: amount_minor allows zero and has the maximum 99,999,999.99 (D-088, FR-IMP-08).
- 2026-12-17: History-only provider `amex` (D-083); whole-word and credit-order wording settled (D-081, D-074); 12-month effective-date invariant (D-078).
- 2026-12-17: Migration bookkeeping table `schema_migrations` (builder, F-02).
- 2026-12-17: `app_user` and `auth_session` tables (builder, F-04).
- 2026-12-17: `audit_entry` table with append-only triggers (builder, F-05).
- 2026-12-17: `backup_run` and `gate_record` tables (builder, F-08).
- 2026-12-20: Ledger core tables, triggers and `category_resolved` (builder, M1-01).
- 2026-12-20: Ledger views note: totals of filtered views, running balance, placeholders (builder, M1 close).
- 2026-12-20: Import undo and the interim definition of a manually modified row (builder, M2-07a).
- 2026-12-22: Database roles `cflow_app` and `cflow_backup` (M10-02, ADR 0023).
- 2026-12-22: Owner of the ledger: `owner_id`, keys and references per owner, row-level security, starter data (M10-04, ADR 0023).
- 2026-12-23: `app_user.binding_open_until`; the server's role chooses no role (migration 0015, ADR 0004).
