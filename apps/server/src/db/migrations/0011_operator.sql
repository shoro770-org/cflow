-- M10-06: the operator invites, removes and resets users (ADR 0023 decision 8, D-136). The role gives no access to
-- another user's ledger: row-level security looks at the open data set only.
ALTER TABLE app_user DROP CONSTRAINT app_user_role_check;
ALTER TABLE app_user ADD CONSTRAINT app_user_role_check CHECK (role IN ('member', 'operator'));

-- The main user of the release (0010) becomes the operator. A database that already ran 0010 on its own and has
-- exactly one active user needs no setting.
DO $$
DECLARE
  main_email CONSTANT text := lower(btrim(coalesce(current_setting('cflow.main_user_email', true), '')));
BEGIN
  UPDATE app_user SET role = 'operator'
    WHERE active AND (lower(email) = main_email
      OR (main_email = '' AND (SELECT count(*) FROM app_user WHERE active) = 1));
  IF EXISTS (SELECT 1 FROM app_user) AND NOT EXISTS (SELECT 1 FROM app_user WHERE role = 'operator') THEN
    IF main_email <> '' THEN
      RAISE EXCEPTION 'MAIN_USER_EMAIL names no active user';
    END IF;
    RAISE EXCEPTION 'MAIN_USER_EMAIL is required: name the user who manages the others';
  END IF;
END;
$$;
