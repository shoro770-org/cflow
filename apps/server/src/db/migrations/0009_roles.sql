-- M10-02: database roles (ADR 0023 decision 5). The release role runs the migrations and owns every table.
-- `cflow_app` is the role of the running server: it owns nothing, cannot bypass row-level security and cannot
-- change or delete an audit entry. `cflow_backup` reads everything and is used only by the backup job.
-- Roles belong to the whole database server, not to one database, so they may exist already. They are created
-- without a login; the release step gives them one (apps/server/src/release/roles.ts).
DO $$
DECLARE
  name text;
BEGIN
  FOREACH name IN ARRAY ARRAY['cflow_app', 'cflow_backup'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = name) THEN
      BEGIN
        EXECUTE format('CREATE ROLE %I NOLOGIN', name);
      EXCEPTION WHEN duplicate_object OR unique_violation THEN
        NULL; -- another database of the same server created it at the same moment
      END;
    END IF;
  END LOOP;
END;
$$;

-- Nothing is granted by default: a new table is out of reach until its migration grants it.
GRANT USAGE ON SCHEMA public TO cflow_app, cflow_backup;

GRANT SELECT ON provider, gate_record, category_resolved TO cflow_app;
GRANT SELECT, INSERT, UPDATE ON auth_session, account, import_batch, setting TO cflow_app;
-- Of a user the server changes only the sign-in binding, the shown name and whether they are active; never the
-- address, the id or the role.
GRANT SELECT, INSERT (email, google_sub, display_name, role), UPDATE (google_sub, display_name, active)
  ON app_user TO cflow_app;
-- The server notes a finished download and never touches the record of the off-site backup (guard below).
GRANT SELECT, INSERT ON backup_run TO cflow_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON category, rule, transaction TO cflow_app;
GRANT SELECT, INSERT ON audit_entry, migration_check, migration_acceptance TO cflow_app;

GRANT SELECT ON app_user, provider, account, category, import_batch, rule, transaction, migration_check,
  migration_acceptance, setting, gate_record, audit_entry TO cflow_backup;
GRANT SELECT, INSERT, UPDATE ON backup_run TO cflow_backup;

CREATE FUNCTION backup_run_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'the server records downloads only, not off-site backups'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;
CREATE TRIGGER backup_run_guard BEFORE INSERT ON backup_run FOR EACH ROW
  WHEN (current_user = 'cflow_app' AND NEW.kind <> 'download') EXECUTE FUNCTION backup_run_guard();
