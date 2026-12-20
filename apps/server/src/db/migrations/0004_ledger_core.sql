-- M1-01: ledger core schema (data-model sections 2 and 3, ADR 0003, ADR 0015, ADR 0018).
-- provider, account, import_batch (minimal), category (+ category_resolved), transaction, setting.
-- Money is bigint agorot. The parent of a transaction is never stored: it is read through category.parent_id.

-- provider: fixed set of V1, as data. `amex` exists only as history (D-083).
CREATE TABLE provider (
  code text PRIMARY KEY,
  name_he text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('bank', 'card')),
  history_only boolean NOT NULL DEFAULT false
);
-- name_he holds an English placeholder until the owner-approved Hebrew labels arrive through the i18n resources.
INSERT INTO provider (code, name_he, kind, history_only) VALUES
  ('discount', 'Discount', 'bank', false),
  ('poalim_agudat', 'Poalim Agudat', 'bank', false),
  ('cal', 'Cal', 'card', false),
  ('isracard', 'Isracard', 'card', false),
  ('max', 'Max', 'card', false),
  ('amex', 'American Express', 'card', true);

CREATE TABLE account (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE CHECK (key <> ''),
  provider_code text NOT NULL REFERENCES provider (code),
  display_name text NOT NULL CHECK (display_name <> ''),
  source_identifiers text[] NOT NULL DEFAULT '{}',
  opening_balance_minor bigint NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true
);
CREATE INDEX account_provider_idx ON account (provider_code);

-- The key is part of every transaction id (ADR 0013): it never changes.
CREATE FUNCTION account_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.key <> OLD.key THEN
    RAISE EXCEPTION 'account.key is immutable';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER account_guard BEFORE UPDATE ON account
  FOR EACH ROW EXECUTE FUNCTION account_guard();

-- import_batch (minimal shape of FR-IMP-08). A batch row is never deleted; undone batches stay as history.
CREATE TABLE import_batch (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('file', 'migration', 'collector')),
  status text NOT NULL DEFAULT 'committed' CHECK (status IN ('committed', 'undone')),
  provider_code text REFERENCES provider (code),
  file_name text,
  committed_at timestamptz NOT NULL DEFAULT now(),
  committed_by uuid REFERENCES app_user (id),
  rows_added integer NOT NULL DEFAULT 0 CHECK (rows_added >= 0),
  rows_duplicate integer NOT NULL DEFAULT 0 CHECK (rows_duplicate >= 0),
  rows_unparseable integer NOT NULL DEFAULT 0 CHECK (rows_unparseable >= 0),
  file_date_min date,
  file_date_max date,
  export_local_at timestamp,
  first_row jsonb,
  last_row jsonb,
  report jsonb NOT NULL DEFAULT '{}'::jsonb,
  template_snapshot jsonb,
  undone_at timestamptz,
  undone_by uuid REFERENCES app_user (id),
  undo_reason text,
  CHECK (status <> 'undone' OR (undone_at IS NOT NULL AND undone_by IS NOT NULL))
);
CREATE INDEX import_batch_provider_idx ON import_batch (provider_code);

CREATE FUNCTION import_batch_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'import_batch rows are never deleted';
  END IF;
  IF OLD.status = 'undone' AND NEW.status <> 'undone' THEN
    RAISE EXCEPTION 'an undone import batch cannot be committed again';
  END IF;
  IF NEW.status = 'undone' AND OLD.status = 'committed'
     AND EXISTS (SELECT 1 FROM transaction WHERE import_batch_id = OLD.id) THEN
    RAISE EXCEPTION 'an import batch with transactions cannot be undone';
  END IF;
  RETURN NEW;
END;
$$;

-- category: one table for both levels (ADR 0018).
CREATE TABLE category (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (btrim(name) <> ''),
  kind text NOT NULL CHECK (kind IN ('income', 'expense', 'transfer', 'unclassified')),
  parent_id uuid REFERENCES category (id),
  reserved_key text UNIQUE CHECK (reserved_key IN ('unclassified', 'internal_transfer', 'charity')),
  sort_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
  replacement_id uuid REFERENCES category (id),
  cancelled_at timestamptz,
  cancelled_by uuid REFERENCES app_user (id),
  cancel_reason text,
  -- Cancelled exactly when a replacement is set; only sub categories are cancelled (ADR 0018 rule 1).
  CHECK ((status = 'cancelled') = (replacement_id IS NOT NULL)),
  CHECK (status = 'active' OR (parent_id IS NOT NULL AND cancelled_at IS NOT NULL)),
  CHECK (replacement_id IS NULL OR replacement_id <> id),
  -- Reserved categories are sub categories with a fixed kind (FR-CAT-03).
  CHECK (reserved_key IS NULL OR (
    parent_id IS NOT NULL AND status = 'active' AND (
      (reserved_key = 'unclassified' AND kind = 'unclassified')
      OR (reserved_key = 'internal_transfer' AND kind = 'transfer')
      OR (reserved_key = 'charity' AND kind = 'expense'))))
);
CREATE INDEX category_parent_idx ON category (parent_id);
CREATE INDEX category_replacement_idx ON category (replacement_id);
-- A name is unique among ACTIVE siblings of the same kind, case-insensitive (ADR 0018 section 6).
CREATE UNIQUE INDEX category_active_name_key ON category
  (kind, COALESCE(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name))
  WHERE status = 'active';

CREATE FUNCTION category_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  parent_row category%ROWTYPE;
  target category%ROWTYPE;
  cur uuid;
  nxt uuid;
  hops integer;
  incoming integer;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.reserved_key IS NOT NULL THEN
      RAISE EXCEPTION 'reserved category % cannot be deleted', OLD.reserved_key;
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.reserved_key IS DISTINCT FROM OLD.reserved_key THEN
      RAISE EXCEPTION 'the reserved marker of a category never changes';
    END IF;
    IF OLD.reserved_key IS NOT NULL AND (NEW.kind <> OLD.kind OR NEW.status <> 'active') THEN
      RAISE EXCEPTION 'reserved category % cannot change kind or be cancelled', OLD.reserved_key;
    END IF;
    IF NEW.kind <> OLD.kind AND EXISTS (SELECT 1 FROM category WHERE parent_id = OLD.id) THEN
      RAISE EXCEPTION 'a category with sub categories cannot change kind';
    END IF;
    IF NEW.parent_id IS NOT NULL AND OLD.parent_id IS NULL
       AND EXISTS (SELECT 1 FROM category WHERE parent_id = OLD.id) THEN
      RAISE EXCEPTION 'category depth is 2: a parent with sub categories cannot become a sub category';
    END IF;
  END IF;

  -- A sub category has exactly one parent of the same kind; depth is 2.
  IF NEW.parent_id IS NOT NULL THEN
    SELECT * INTO parent_row FROM category WHERE id = NEW.parent_id;
    IF parent_row.parent_id IS NOT NULL THEN
      RAISE EXCEPTION 'category depth is 2: the parent must be a parent category';
    END IF;
    IF parent_row.kind <> NEW.kind THEN
      RAISE EXCEPTION 'a sub category has the kind of its parent';
    END IF;
  END IF;

  -- Replacement rules (ADR 0018 section 2 rule 3, section 3), checked when the link is set or changed.
  IF NEW.replacement_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.replacement_id IS DISTINCT FROM OLD.replacement_id
          OR NEW.status IS DISTINCT FROM OLD.status) THEN
    SELECT * INTO target FROM category WHERE id = NEW.replacement_id;
    -- Cycle first: walking the replacement chain from the target must never return to this row.
    cur := NEW.replacement_id;
    hops := 1;
    LOOP
      IF cur = NEW.id THEN
        RAISE EXCEPTION 'replacement cycle';
      END IF;
      SELECT replacement_id INTO nxt FROM category WHERE id = cur;
      EXIT WHEN nxt IS NULL;
      cur := nxt;
      hops := hops + 1;
      IF hops > 10 THEN
        RAISE EXCEPTION 'replacement chain longer than 10';
      END IF;
    END LOOP;
    IF target.status <> 'active' THEN
      RAISE EXCEPTION 'the replacement must be an active category';
    END IF;
    IF target.reserved_key IS NOT NULL THEN
      RAISE EXCEPTION 'a reserved category cannot be a replacement';
    END IF;
    IF target.parent_id IS NULL THEN
      RAISE EXCEPTION 'the replacement must be a sub category';
    END IF;
    IF target.kind <> NEW.kind THEN
      RAISE EXCEPTION 'the replacement must have the same kind';
    END IF;
    -- Longest chain of cancelled categories that already point at this row, plus the outgoing hops.
    WITH RECURSIVE inbound(id, depth) AS (
      SELECT id, 1 FROM category WHERE replacement_id = NEW.id
      UNION ALL
      SELECT c.id, i.depth + 1 FROM category c JOIN inbound i ON c.replacement_id = i.id WHERE i.depth < 11
    )
    SELECT COALESCE(max(depth), 0) INTO incoming FROM inbound;
    IF incoming + hops > 10 THEN
      RAISE EXCEPTION 'replacement chain longer than 10';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER category_guard BEFORE INSERT OR UPDATE OR DELETE ON category
  FOR EACH ROW EXECUTE FUNCTION category_guard();

-- Roll-up of cancelled categories to their first active replacement; reports use active_category_id.
CREATE VIEW category_resolved AS
WITH RECURSIVE walk(category_id, current_id, replacement_id, depth) AS (
  SELECT id, id, replacement_id, 0 FROM category
  UNION ALL
  SELECT w.category_id, c.id, c.replacement_id, w.depth + 1
  FROM walk w JOIN category c ON c.id = w.replacement_id
  WHERE w.depth < 10
)
SELECT category_id, current_id AS active_category_id FROM walk WHERE replacement_id IS NULL;

-- Reserved categories: each is a sub category under a reserved parent of the same name (FR-CAT-03), so every
-- transaction can reference a sub category. Labels may be renamed; the marker (reserved_key) is internal.
WITH parents AS (
  INSERT INTO category (name, kind, sort_order) VALUES
    ('Unclassified', 'unclassified', 9001),
    ('Internal transfer', 'transfer', 9002),
    ('Charity', 'expense', 9003)
  RETURNING id, kind
)
INSERT INTO category (name, kind, parent_id, reserved_key, sort_order)
SELECT
  CASE p.kind WHEN 'unclassified' THEN 'Unclassified' WHEN 'transfer' THEN 'Internal transfer' ELSE 'Charity' END,
  p.kind,
  p.id,
  CASE p.kind WHEN 'unclassified' THEN 'unclassified' WHEN 'transfer' THEN 'internal_transfer' ELSE 'charity' END,
  0
FROM parents p;

-- transaction (data-model section 2). No parent column: the parent is category.parent_id at read time (D-045).
CREATE TABLE transaction (
  id text PRIMARY KEY,
  id_version smallint NOT NULL DEFAULT 1,
  content_key text NOT NULL,
  occurrence integer NOT NULL DEFAULT 1 CHECK (occurrence >= 1),
  identity_status text NOT NULL DEFAULT 'native' CHECK (identity_status IN ('native', 'legacy', 'confirmed')),
  import_batch_id uuid NOT NULL REFERENCES import_batch (id),
  account_id uuid NOT NULL REFERENCES account (id),
  original_date date NOT NULL,
  billing_date date,
  installment_no smallint,
  installment_total smallint,
  effective_date date,
  effective_date_source text CHECK (effective_date_source IN ('user', 'import')),
  effective_date_reason text,
  direction text NOT NULL CHECK (direction IN ('debit', 'credit')),
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0 AND amount_minor <= 9999999999),
  type text NOT NULL CHECK (type IN ('income', 'expense')),
  is_refund boolean NOT NULL DEFAULT false,
  description text NOT NULL,
  description_norm text NOT NULL,
  provider_ref text,
  id_extras text,
  category_id uuid NOT NULL REFERENCES category (id),
  maaser_flag boolean NOT NULL DEFAULT false,
  classification_source text NOT NULL CHECK (classification_source IN ('rule', 'default', 'manual', 'migrated')),
  -- The rule table arrives with M3; the foreign key (ON DELETE SET NULL) is added there.
  classified_rule_id uuid,
  notes text,
  approval_state text NOT NULL DEFAULT 'unapproved' CHECK (approval_state IN ('unapproved', 'approved')),
  approved_at timestamptz,
  approved_by uuid REFERENCES app_user (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Invariant 1 and 2: a debit is an expense and never a refund; a refund is an expense.
  CHECK (direction <> 'debit' OR (type = 'expense' AND NOT is_refund)),
  CHECK (NOT is_refund OR type = 'expense'),
  -- Installment fields come as a pair.
  CHECK ((installment_no IS NULL) = (installment_total IS NULL)),
  CHECK (installment_no IS NULL OR (installment_no >= 1 AND installment_no <= installment_total)),
  -- Invariant 9: the source is set exactly when the effective date is set.
  CHECK ((effective_date IS NULL) = (effective_date_source IS NULL)),
  -- Invariant 10: a user-set effective date is within 12 months of the original date.
  CHECK (effective_date_source IS DISTINCT FROM 'user'
    OR effective_date BETWEEN original_date - interval '12 months' AND original_date + interval '12 months'),
  CHECK (approval_state <> 'approved' OR approved_at IS NOT NULL)
);
CREATE INDEX transaction_original_date_idx ON transaction (original_date);
CREATE INDEX transaction_account_date_idx ON transaction (account_id, original_date);
CREATE INDEX transaction_category_idx ON transaction (category_id);
CREATE INDEX transaction_batch_idx ON transaction (import_batch_id);
CREATE INDEX transaction_approval_idx ON transaction (approval_state);
CREATE INDEX transaction_legacy_idx ON transaction (identity_status) WHERE identity_status = 'legacy';

CREATE FUNCTION transaction_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  batch_status text;
  cat category%ROWTYPE;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- Invariant 5: the facts of the file never change; the id changes only by the audited rekey of a legacy row.
    IF NEW.original_date <> OLD.original_date OR NEW.direction <> OLD.direction
       OR NEW.amount_minor <> OLD.amount_minor THEN
      RAISE EXCEPTION 'original_date, direction and amount_minor never change after insert';
    END IF;
    IF NEW.id <> OLD.id AND OLD.identity_status <> 'legacy' THEN
      RAISE EXCEPTION 'the id of a transaction changes only through the rekey of a legacy row';
    END IF;
  END IF;

  -- Invariant 8: a transaction exists only while its batch is committed.
  IF TG_OP = 'INSERT' OR NEW.import_batch_id IS DISTINCT FROM OLD.import_batch_id THEN
    SELECT status INTO batch_status FROM import_batch WHERE id = NEW.import_batch_id;
    IF batch_status IS DISTINCT FROM 'committed' THEN
      RAISE EXCEPTION 'the import batch of a transaction must be committed';
    END IF;
  END IF;

  SELECT * INTO cat FROM category WHERE id = NEW.category_id;

  -- A cancelled category is never assigned to a new or changed row (ADR 0018 rule 4).
  IF (TG_OP = 'INSERT' OR NEW.category_id IS DISTINCT FROM OLD.category_id) AND cat.status <> 'active' THEN
    RAISE EXCEPTION 'a cancelled category cannot be assigned';
  END IF;

  -- Type and refund follow the kind of the category (D-043, data-model section 3).
  IF TG_OP = 'INSERT' OR NEW.category_id IS DISTINCT FROM OLD.category_id
     OR NEW.type IS DISTINCT FROM OLD.type OR NEW.is_refund IS DISTINCT FROM OLD.is_refund THEN
    IF cat.kind = 'income' AND (NEW.direction <> 'credit' OR NEW.type <> 'income' OR NEW.is_refund) THEN
      RAISE EXCEPTION 'an income category takes credits typed income only';
    ELSIF cat.kind = 'expense' AND NEW.direction = 'credit' AND NOT (NEW.type = 'expense' AND NEW.is_refund) THEN
      RAISE EXCEPTION 'a credit in an expense category is a refund';
    ELSIF cat.kind = 'transfer' AND NEW.direction = 'credit' AND (NEW.type <> 'income' OR NEW.is_refund) THEN
      RAISE EXCEPTION 'a credit in the internal transfer category follows its direction';
    END IF;
  END IF;

  -- Invariant 3: an approved row is never unclassified.
  IF NEW.approval_state = 'approved' AND cat.kind = 'unclassified' THEN
    RAISE EXCEPTION 'an approved transaction cannot be unclassified';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER transaction_guard BEFORE INSERT OR UPDATE ON transaction
  FOR EACH ROW EXECUTE FUNCTION transaction_guard();

-- import_batch_guard refers to transaction, so it is attached after that table exists.
CREATE TRIGGER import_batch_guard BEFORE UPDATE OR DELETE ON import_batch
  FOR EACH ROW EXECUTE FUNCTION import_batch_guard();

-- setting: key and JSON value; the value is validated per key by the settings registry in code.
CREATE TABLE setting (
  key text PRIMARY KEY,
  value jsonb NOT NULL
);
INSERT INTO setting (key, value) VALUES
  ('extra_percentage_hundredths', '1000'::jsonb),
  ('ui_language', '"he"'::jsonb),
  ('ui_direction', '"auto"'::jsonb),
  ('opening_charity_balance_minor', '"0"'::jsonb),
  ('currency', '"ILS"'::jsonb);
