-- M10-04: an owner on every ledger row, keys per owner, row-level security (ADR 0023 decisions 1, 2 and 4).
--
-- Existing data goes to ONE named user, the main user. The release passes two settings for this transaction:
--   cflow.main_user_email  whose data the existing ledger is (required when the database has users)
--   cflow.other_users      what happens to the other active users: 'deactivate' or 'empty-ledger' (required when
--                          there are any)
-- Nothing is guessed: without them the migration stops and changes nothing. No id, amount, category, approval or
-- text of an existing row changes; the migration compares every row before and after and stops on a difference.

-- The previous version is still serving: every table is taken before the first count, so nothing is written between
-- a count and the move. The release step sets a lock_timeout, so it gives up instead of waiting with tables in hand.
LOCK TABLE app_user, account, category, rule, setting, import_batch, transaction, audit_entry, migration_check,
  migration_acceptance IN ACCESS EXCLUSIVE MODE;

-- Whose data set is open in this database transaction (apps/server/src/db/owner.ts); NULL when none is.
CREATE FUNCTION cflow_owner() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('cflow.owner_id', true), '')::uuid
$$;

-- What every ledger table holds, without the owner: row count and a hash over all rows. Dropped at the end.
CREATE TEMPORARY TABLE ledger_before (name text PRIMARY KEY, n bigint NOT NULL, hash text NOT NULL) ON COMMIT DROP;
CREATE FUNCTION pg_temp.ledger_content(name text, OUT n bigint, OUT hash text) LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE format(
    'SELECT count(*), md5(coalesce(string_agg(row_hash, '''' ORDER BY row_hash), '''')) FROM (
       SELECT md5((to_jsonb(t) - ''owner_id'')::text) AS row_hash FROM %I t) s', name) INTO n, hash;
END;
$$;

DO $$
DECLARE
  ledger_tables CONSTANT text[] := ARRAY['account', 'category', 'rule', 'setting', 'import_batch', 'transaction',
    'audit_entry', 'migration_check', 'migration_acceptance'];
  main_email CONSTANT text := nullif(btrim(coalesce(current_setting('cflow.main_user_email', true), '')), '');
  other_users CONSTANT text := nullif(coalesce(current_setting('cflow.other_users', true), ''), '');
  main_user uuid;
  t text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app_user) THEN
    -- A new installation: the rows that earlier migrations seeded belong to nobody. Every user gets their own
    -- starter rows at the first sign-in (cflow_starter_data below).
    IF EXISTS (SELECT 1 FROM account) OR EXISTS (SELECT 1 FROM import_batch) OR EXISTS (SELECT 1 FROM transaction) THEN
      RAISE EXCEPTION 'the ledger holds rows but there is no user to own them';
    END IF;
    ALTER TABLE category DISABLE TRIGGER USER;
    DELETE FROM rule;
    DELETE FROM category;
    DELETE FROM setting;
    ALTER TABLE category ENABLE TRIGGER USER;
  ELSE
    IF main_email IS NULL THEN
      RAISE EXCEPTION 'MAIN_USER_EMAIL is required: name the user who owns the existing data';
    END IF;
    SELECT id INTO main_user FROM app_user WHERE lower(email) = lower(main_email) AND active;
    IF main_user IS NULL THEN
      RAISE EXCEPTION 'MAIN_USER_EMAIL names no active user';
    END IF;
    IF EXISTS (SELECT 1 FROM app_user WHERE active AND id <> main_user)
       AND coalesce(other_users, '') NOT IN ('deactivate', 'empty-ledger') THEN
      RAISE EXCEPTION 'OTHER_USERS is required (deactivate or empty-ledger): there are other active users';
    END IF;
  END IF;

  FOREACH t IN ARRAY ledger_tables LOOP
    INSERT INTO ledger_before SELECT t, c.n, c.hash FROM pg_temp.ledger_content(t) c;
    -- A constant default fills the existing rows without an UPDATE, so no trigger fires: the audit trail stays
    -- append-only and approved rows stay approved.
    EXECUTE format('ALTER TABLE %I ADD COLUMN owner_id uuid NOT NULL DEFAULT %L', t,
      coalesce(main_user, '00000000-0000-0000-0000-000000000000'::uuid));
    -- From here on a new row belongs to the open data set, and fails when none is open.
    EXECUTE format('ALTER TABLE %I ALTER COLUMN owner_id SET DEFAULT cflow_owner()', t);
    EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (owner_id) REFERENCES app_user (id)', t,
      t || '_owner_fkey');
  END LOOP;
END;
$$;

-- Keys per owner. The ids that are uuids stay unique across the database; (owner_id, id) is what references use.
ALTER TABLE account DROP CONSTRAINT account_key_key;
ALTER TABLE account ADD CONSTRAINT account_owner_id_key UNIQUE (owner_id, id);
ALTER TABLE account ADD CONSTRAINT account_owner_key_key UNIQUE (owner_id, key);
ALTER TABLE category DROP CONSTRAINT category_reserved_key_key;
ALTER TABLE category ADD CONSTRAINT category_owner_id_key UNIQUE (owner_id, id);
ALTER TABLE category ADD CONSTRAINT category_owner_reserved_key UNIQUE (owner_id, reserved_key);
DROP INDEX category_active_name_key;
CREATE UNIQUE INDEX category_active_name_key ON category
  (owner_id, kind, COALESCE(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name))
  WHERE status = 'active';
ALTER TABLE rule ADD CONSTRAINT rule_owner_id_key UNIQUE (owner_id, id);
ALTER TABLE rule DROP CONSTRAINT rule_list_position_key;
ALTER TABLE rule ADD CONSTRAINT rule_list_position_key UNIQUE (owner_id, list, position) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE import_batch ADD CONSTRAINT import_batch_owner_id_key UNIQUE (owner_id, id);
ALTER TABLE setting DROP CONSTRAINT setting_pkey;
ALTER TABLE setting ADD CONSTRAINT setting_pkey PRIMARY KEY (owner_id, key);
-- The id formula stays v1 (ADR 0013): two owners may hold the same transaction id.
ALTER TABLE transaction DROP CONSTRAINT transaction_pkey;
ALTER TABLE transaction ADD CONSTRAINT transaction_pkey PRIMARY KEY (owner_id, id);

-- References stay inside one owner. PostgreSQL checks foreign keys without row-level security, so the owner has
-- to be part of the reference itself.
ALTER TABLE category DROP CONSTRAINT category_parent_id_fkey;
ALTER TABLE category ADD CONSTRAINT category_parent_id_fkey
  FOREIGN KEY (owner_id, parent_id) REFERENCES category (owner_id, id);
ALTER TABLE category DROP CONSTRAINT category_replacement_id_fkey;
ALTER TABLE category ADD CONSTRAINT category_replacement_id_fkey
  FOREIGN KEY (owner_id, replacement_id) REFERENCES category (owner_id, id);
ALTER TABLE rule DROP CONSTRAINT rule_target_category_id_fkey;
ALTER TABLE rule ADD CONSTRAINT rule_target_category_id_fkey
  FOREIGN KEY (owner_id, target_category_id) REFERENCES category (owner_id, id);
ALTER TABLE transaction DROP CONSTRAINT transaction_import_batch_id_fkey;
ALTER TABLE transaction ADD CONSTRAINT transaction_import_batch_id_fkey
  FOREIGN KEY (owner_id, import_batch_id) REFERENCES import_batch (owner_id, id);
ALTER TABLE transaction DROP CONSTRAINT transaction_account_id_fkey;
ALTER TABLE transaction ADD CONSTRAINT transaction_account_id_fkey
  FOREIGN KEY (owner_id, account_id) REFERENCES account (owner_id, id);
ALTER TABLE transaction DROP CONSTRAINT transaction_category_id_fkey;
ALTER TABLE transaction ADD CONSTRAINT transaction_category_id_fkey
  FOREIGN KEY (owner_id, category_id) REFERENCES category (owner_id, id);
ALTER TABLE transaction DROP CONSTRAINT transaction_classified_rule_fkey;
ALTER TABLE transaction ADD CONSTRAINT transaction_classified_rule_fkey
  FOREIGN KEY (owner_id, classified_rule_id) REFERENCES rule (owner_id, id) ON DELETE SET NULL (classified_rule_id);
ALTER TABLE migration_check DROP CONSTRAINT migration_check_account_id_fkey;
ALTER TABLE migration_check ADD CONSTRAINT migration_check_account_id_fkey
  FOREIGN KEY (owner_id, account_id) REFERENCES account (owner_id, id);
ALTER TABLE migration_acceptance DROP CONSTRAINT migration_acceptance_batch_id_fkey;
ALTER TABLE migration_acceptance ADD CONSTRAINT migration_acceptance_batch_id_fkey
  FOREIGN KEY (owner_id, batch_id) REFERENCES import_batch (owner_id, id);

-- Every query is limited to one owner, so the owner leads the indexes of the two large tables.
DROP INDEX transaction_original_date_idx, transaction_account_date_idx, transaction_category_idx,
  transaction_batch_idx, transaction_approval_idx, transaction_legacy_idx, transaction_classified_rule_idx;
CREATE INDEX transaction_original_date_idx ON transaction (owner_id, original_date);
CREATE INDEX transaction_account_date_idx ON transaction (owner_id, account_id, original_date);
CREATE INDEX transaction_category_idx ON transaction (owner_id, category_id);
CREATE INDEX transaction_batch_idx ON transaction (owner_id, import_batch_id);
CREATE INDEX transaction_approval_idx ON transaction (owner_id, approval_state);
CREATE INDEX transaction_legacy_idx ON transaction (owner_id, identity_status) WHERE identity_status = 'legacy';
CREATE INDEX transaction_classified_rule_idx ON transaction (owner_id, classified_rule_id)
  WHERE classified_rule_id IS NOT NULL;
DROP INDEX audit_entry_entity_idx, audit_entry_operation_idx;
CREATE INDEX audit_entry_entity_idx ON audit_entry (owner_id, entity_type, entity_id, id);
CREATE INDEX audit_entry_operation_idx ON audit_entry (owner_id, operation_id) WHERE operation_id IS NOT NULL;

-- A row never moves to another owner, whoever asks.
CREATE FUNCTION owner_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'the owner of a row never changes';
END;
$$;
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['account', 'category', 'rule', 'setting', 'import_batch', 'transaction', 'audit_entry',
      'migration_check', 'migration_acceptance'] LOOP
    EXECUTE format('CREATE TRIGGER owner_guard BEFORE UPDATE ON %I FOR EACH ROW
      WHEN (NEW.owner_id IS DISTINCT FROM OLD.owner_id) EXECUTE FUNCTION owner_guard()', t);
    -- Row-level security: the running server sees and writes only the rows of the open data set, and none when no
    -- data set is open. The backup role reads everything. The release role owns the tables and is not limited.
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY open_data_set ON %I TO cflow_app
      USING (owner_id = (SELECT cflow_owner())) WITH CHECK (owner_id = (SELECT cflow_owner()))', t);
    EXECUTE format('CREATE POLICY whole_backup ON %I FOR SELECT TO cflow_backup USING (true)', t);
  END LOOP;
END;
$$;
-- A view applies the policies of its owner unless it is told to use the caller's.
ALTER VIEW category_resolved SET (security_invoker = true);

-- The reserved charity category is looked up inside the rule's own data set (was: anywhere).
CREATE OR REPLACE FUNCTION rule_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  target category%ROWTYPE;
  charity_parent uuid;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.list <> OLD.list THEN
      RAISE EXCEPTION 'the list of a rule never changes';
    END IF;
    IF NEW.is_system <> OLD.is_system THEN
      RAISE EXCEPTION 'the system mark of a rule never changes';
    END IF;
  END IF;

  SELECT * INTO target FROM category WHERE owner_id = NEW.owner_id AND id = NEW.target_category_id;
  -- The target is a sub category (FR-RUL-01) whose kind fits the list. Internal transfer serves both lists
  -- (ds-rules income rule 4); unclassified serves the expense list (the seeded payment-app rules).
  IF target.parent_id IS NULL THEN
    RAISE EXCEPTION 'the target of a rule is a sub category';
  END IF;
  IF (NEW.list = 'income' AND target.kind NOT IN ('income', 'transfer'))
     OR (NEW.list = 'expense' AND target.kind NOT IN ('expense', 'transfer', 'unclassified')) THEN
    RAISE EXCEPTION 'the target kind does not fit the rule list';
  END IF;
  -- A cancelled category is never the target of a new or changed rule (ADR 0018 rule 4).
  IF (TG_OP = 'INSERT' OR NEW.target_category_id IS DISTINCT FROM OLD.target_category_id)
     AND target.status <> 'active' THEN
    RAISE EXCEPTION 'a cancelled category cannot be the target of a rule';
  END IF;
  -- D-118: a rule that targets the charity category (the reserved charity sub or a sibling under the
  -- reserved charity parent) never carries the ma'aser flag.
  IF NEW.maaser_flag THEN
    SELECT parent_id INTO charity_parent FROM category
      WHERE owner_id = NEW.owner_id AND reserved_key = 'charity';
    IF target.reserved_key = 'charity' OR target.parent_id = charity_parent THEN
      RAISE EXCEPTION 'a rule that targets the charity category carries no maaser flag';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- What a new data set starts with: the reserved categories (FR-CAT-03), the two payment-app rules (FR-RUL-04,
-- D-062) and the default settings. The same rows that 0004 and 0005 used to seed once for the whole database.
-- Safe to call again: a data set that has its reserved categories is left as it is.
CREATE FUNCTION cflow_starter_data(for_owner uuid) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  r record;
  parent uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('starter-data:' || for_owner, 0));
  IF EXISTS (SELECT 1 FROM category WHERE owner_id = for_owner AND reserved_key IS NOT NULL) THEN
    RETURN;
  END IF;
  -- Each reserved category is a sub category under a reserved parent of the same name.
  FOR r IN SELECT * FROM (VALUES
      ('Unclassified', 'unclassified', 'unclassified', 9001),
      ('Internal transfer', 'transfer', 'internal_transfer', 9002),
      ('Charity', 'expense', 'charity', 9003)) AS s (name, kind, reserved_key, sort_order) LOOP
    INSERT INTO category (owner_id, name, kind, sort_order)
      VALUES (for_owner, r.name, r.kind, r.sort_order) RETURNING id INTO parent;
    INSERT INTO category (owner_id, name, kind, parent_id, reserved_key, sort_order)
      VALUES (for_owner, r.name, r.kind, parent, r.reserved_key, 0);
  END LOOP;
  -- Whole words "bit" and "paybox", first in the expense list, to the reserved Unclassified category, flag off.
  INSERT INTO rule (owner_id, list, position, keyword, keyword_norm, match_mode, is_system, target_category_id)
    SELECT for_owner, 'expense', s.position, s.keyword, s.keyword, 'whole_word', true, c.id
    FROM (VALUES (1, 'bit'), (2, 'paybox')) AS s (position, keyword)
    CROSS JOIN category c WHERE c.owner_id = for_owner AND c.reserved_key = 'unclassified';
  INSERT INTO setting (owner_id, key, value) VALUES
    (for_owner, 'extra_percentage_hundredths', '1000'::jsonb),
    (for_owner, 'ui_language', '"he"'::jsonb),
    (for_owner, 'ui_direction', '"auto"'::jsonb),
    (for_owner, 'opening_charity_balance_minor', '"0"'::jsonb),
    (for_owner, 'currency', '"ILS"'::jsonb);
END;
$$;

-- Before anything is added for the other users: the existing rows are exactly what they were.
-- control-totals:check
DO $$
DECLARE
  b record;
  c record;
BEGIN
  FOR b IN SELECT * FROM ledger_before LOOP
    SELECT * INTO c FROM pg_temp.ledger_content(b.name);
    IF c.n <> b.n OR c.hash <> b.hash THEN
      RAISE EXCEPTION 'the move changed the rows of %, nothing was saved', b.name;
    END IF;
  END LOOP;
END;
$$;
DROP TABLE ledger_before;
DROP FUNCTION pg_temp.ledger_content(text);

-- The other active users, as the release was told. Each step leaves an audit entry in the main user's trail.
DO $$
DECLARE
  main_user uuid;
  choice CONSTANT text := coalesce(current_setting('cflow.other_users', true), '');
  other record;
BEGIN
  SELECT id INTO main_user FROM app_user
    WHERE lower(email) = lower(btrim(coalesce(current_setting('cflow.main_user_email', true), '')));
  FOR other IN SELECT id FROM app_user WHERE active AND id <> main_user ORDER BY created_at, id LOOP
    IF choice = 'deactivate' THEN
      UPDATE app_user SET active = false WHERE id = other.id;
      UPDATE auth_session SET revoked_at = now() WHERE user_id = other.id AND revoked_at IS NULL;
      INSERT INTO audit_entry (owner_id, occurred_at, actor_user_id, action, entity_type, entity_id, details)
        VALUES (main_user, now(), main_user, 'user.remove', 'user', other.id::text, '{"by": "release"}'::jsonb);
    ELSE
      PERFORM cflow_starter_data(other.id);
    END IF;
  END LOOP;
END;
$$;
