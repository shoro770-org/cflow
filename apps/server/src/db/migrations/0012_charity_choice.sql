-- M10-09: charity tracking is a choice for new users (D-139): 'ask' until the user answers, then 'on' or 'off'.
-- Whoever used the application before keeps it on: the main user of 0010 (the operator) and any user with
-- transactions. An empty data set opened by the release is a new user and is asked.
INSERT INTO setting (owner_id, key, value)
  SELECT u.id, 'charity_tracking',
         CASE WHEN u.role = 'operator' OR EXISTS (SELECT 1 FROM transaction t WHERE t.owner_id = u.id)
              THEN '"on"'::jsonb ELSE '"ask"'::jsonb END
  FROM app_user u WHERE EXISTS (SELECT 1 FROM setting s WHERE s.owner_id = u.id);

-- The extra percentage on top of ma'aser is an option for a new user, so it starts at 0. Whoever used the
-- application before keeps the stored value.
UPDATE setting e SET value = '0'::jsonb
  FROM setting c
  WHERE e.key = 'extra_percentage_hundredths'
    AND c.owner_id = e.owner_id AND c.key = 'charity_tracking' AND c.value = '"ask"'::jsonb;

-- Whether all income counts for ma'aser unless marked otherwise. A new user: yes, also while tracking is off and the
-- flag is hidden, so switching it on later finds all their income. The user of before: no, their own marks decide.
INSERT INTO setting (owner_id, key, value)
  SELECT owner_id, 'income_counts_for_maaser', to_jsonb(value = '"ask"'::jsonb)
  FROM setting WHERE key = 'charity_tracking';

-- The starter rows of 0010 with two more settings and no extra percentage. The categories and the two
-- payment-app rules are the same.
CREATE OR REPLACE FUNCTION cflow_starter_data(for_owner uuid) RETURNS void LANGUAGE plpgsql AS $$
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
    (for_owner, 'extra_percentage_hundredths', '0'::jsonb),
    (for_owner, 'ui_language', '"he"'::jsonb),
    (for_owner, 'ui_direction', '"auto"'::jsonb),
    (for_owner, 'opening_charity_balance_minor', '"0"'::jsonb),
    (for_owner, 'currency', '"ILS"'::jsonb),
    (for_owner, 'charity_tracking', '"ask"'::jsonb),
    (for_owner, 'income_counts_for_maaser', 'true'::jsonb);
END;
$$;
