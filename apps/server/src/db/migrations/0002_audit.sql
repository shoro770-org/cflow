-- F-05: append-only audit trail (ADR 0009). Written in the same transaction as the change it records.
CREATE TABLE audit_entry (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  occurred_at timestamptz NOT NULL,
  actor_user_id uuid NOT NULL REFERENCES app_user (id),
  action text NOT NULL,
  entity_type text NOT NULL,
  -- Plain text without a foreign key, so entries survive the removal of the entity they describe.
  entity_id text NOT NULL,
  changes jsonb NOT NULL DEFAULT '[]'::jsonb,
  reason text,
  operation_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX audit_entry_entity_idx ON audit_entry (entity_type, entity_id, id);
CREATE INDEX audit_entry_operation_idx ON audit_entry (operation_id) WHERE operation_id IS NOT NULL;

-- No UPDATE, DELETE or TRUNCATE for anyone connected through the application, whatever role it uses.
CREATE FUNCTION audit_entry_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_entry is append-only';
END;
$$;
CREATE TRIGGER audit_entry_no_change BEFORE UPDATE OR DELETE ON audit_entry
  FOR EACH ROW EXECUTE FUNCTION audit_entry_append_only();
CREATE TRIGGER audit_entry_no_truncate BEFORE TRUNCATE ON audit_entry
  FOR EACH STATEMENT EXECUTE FUNCTION audit_entry_append_only();
