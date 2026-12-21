-- M8-05: the record of the owner-run compatibility check (FR-MIG-07, ADR 0021 section 6).
-- Pass/fail and counts only: never a description, an amount or a file name.
CREATE TABLE migration_check (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES account (id),
  passed boolean NOT NULL,
  counts jsonb NOT NULL,
  checked_by uuid NOT NULL REFERENCES app_user (id),
  checked_at timestamptz NOT NULL
);
CREATE INDEX migration_check_account_idx ON migration_check (account_id, checked_at DESC);
