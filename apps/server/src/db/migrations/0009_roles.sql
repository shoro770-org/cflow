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
GRANT SELECT, INSERT, UPDATE ON app_user, auth_session, account, import_batch, setting, backup_run TO cflow_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON category, rule, transaction TO cflow_app;
GRANT SELECT, INSERT ON audit_entry, migration_check, migration_acceptance TO cflow_app;

GRANT SELECT ON app_user, provider, account, category, import_batch, rule, transaction, migration_check,
  migration_acceptance, setting, gate_record, audit_entry TO cflow_backup;
GRANT SELECT, INSERT, UPDATE ON backup_run TO cflow_backup;
