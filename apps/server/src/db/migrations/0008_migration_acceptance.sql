-- M8-07: the owner's acceptance of the history migration (FR-MIG-07, migration spec section 11).
-- One row per acceptance, pointing at the migration batch that was accepted and naming the account keys that
-- had no compatibility check (skipped, TC-MIG-027). No content, no counts.
CREATE TABLE migration_acceptance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES import_batch (id),
  accepted_by uuid NOT NULL REFERENCES app_user (id),
  accepted_at timestamptz NOT NULL,
  skipped_accounts text[] NOT NULL DEFAULT '{}'
);
CREATE INDEX migration_acceptance_batch_idx ON migration_acceptance (batch_id);
