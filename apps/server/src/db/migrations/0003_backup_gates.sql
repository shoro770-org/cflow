-- F-08: backup runs (timestamps, sizes and results only, never data) and the gate record of NFR-HOST-01.
CREATE TABLE backup_run (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('scheduled', 'download')),
  started_at timestamptz NOT NULL,
  finished_at timestamptz,
  ok boolean NOT NULL DEFAULT false,
  size_bytes bigint
);
CREATE INDEX backup_run_kind_idx ON backup_run (kind, started_at);

-- Gates that must be recorded before any real file is imported (D-050): counts and results only.
CREATE TABLE gate_record (
  name text PRIMARY KEY CHECK (name IN ('restore_drill', 'provider_terms')),
  recorded_at timestamptz NOT NULL,
  passed boolean NOT NULL,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb
);
