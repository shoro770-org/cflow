-- M3-02: classification rules (data-model section 2 "rule", FR-RUL-01..04, D-062, D-074, D-081, D-118).
-- Two ordered lists; the first match in position order wins (the engine lives in packages/domain).
CREATE TABLE rule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  list text NOT NULL CHECK (list IN ('income', 'expense')),
  position integer NOT NULL CHECK (position >= 1),
  keyword text NOT NULL CHECK (btrim(keyword) <> '' AND char_length(keyword) <= 500),
  -- The keyword after the single normalization of the ID, the search and the matcher (ADR 0013).
  keyword_norm text NOT NULL CHECK (keyword_norm <> ''),
  match_mode text NOT NULL DEFAULT 'substring' CHECK (match_mode IN ('substring', 'whole_word')),
  -- A seeded rule: shown as "system rule"; moving or deleting it needs explicit confirmation (FR-RUL-04).
  is_system boolean NOT NULL DEFAULT false,
  target_category_id uuid NOT NULL REFERENCES category (id),
  maaser_flag boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES app_user (id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES app_user (id),
  -- Deferred, so a reorder shifts many positions inside one transaction (data-model section 5).
  CONSTRAINT rule_list_position_key UNIQUE (list, position) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX rule_target_idx ON rule (target_category_id);

CREATE FUNCTION rule_guard() RETURNS trigger LANGUAGE plpgsql AS $$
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

  SELECT * INTO target FROM category WHERE id = NEW.target_category_id;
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
    SELECT parent_id INTO charity_parent FROM category WHERE reserved_key = 'charity';
    IF target.reserved_key = 'charity' OR target.parent_id = charity_parent THEN
      RAISE EXCEPTION 'a rule that targets the charity category carries no maaser flag';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER rule_guard BEFORE INSERT OR UPDATE ON rule
  FOR EACH ROW EXECUTE FUNCTION rule_guard();

-- The foreign key that 0004 left for this table: deleting a rule keeps the rows it classified.
ALTER TABLE transaction ADD CONSTRAINT transaction_classified_rule_fkey
  FOREIGN KEY (classified_rule_id) REFERENCES rule (id) ON DELETE SET NULL;
CREATE INDEX transaction_classified_rule_idx ON transaction (classified_rule_id)
  WHERE classified_rule_id IS NOT NULL;

-- The seeded payment-app rules (FR-RUL-04, D-062): whole words "bit" and "paybox", first in the expense
-- list, target the reserved Unclassified category, flag off.
INSERT INTO rule (list, position, keyword, keyword_norm, match_mode, is_system, target_category_id)
SELECT 'expense', s.position, s.keyword, s.keyword, 'whole_word', true, c.id
FROM (VALUES (1, 'bit'), (2, 'paybox')) AS s (position, keyword)
CROSS JOIN category c
WHERE c.reserved_key = 'unclassified';
