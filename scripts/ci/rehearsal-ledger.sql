-- A small invented ledger for the migration rehearsal (rehearse-release.sh). It loads into the schema before owners
-- (M10-04) and after it: the owner setting is read only by the later one.
INSERT INTO app_user (email, display_name) VALUES
  ('owner@example.test', 'Owner Display'), ('spouse@example.test', 'Spouse Display');
SELECT set_config('cflow.owner_id', id::text, false) FROM app_user WHERE email = 'owner@example.test';

INSERT INTO category (name, kind) VALUES ('Food', 'expense');
INSERT INTO category (name, kind, parent_id) SELECT 'Grocery', 'expense', id FROM category WHERE name = 'Food';
INSERT INTO rule (list, position, keyword, keyword_norm, target_category_id)
  SELECT 'expense', 3, 'CANARY shop', 'canary shop', id FROM category WHERE name = 'Grocery';
INSERT INTO account (key, provider_code, display_name, opening_balance_minor) VALUES ('card-a', 'cal', 'Card A', 12345);
INSERT INTO import_batch (kind, provider_code, file_name, committed_by)
  SELECT 'file', 'cal', 'invented.csv', id FROM app_user WHERE email = 'spouse@example.test';
-- 200 rows over four months; every third one approved by the second user.
INSERT INTO transaction (id, content_key, import_batch_id, account_id, original_date, direction, amount_minor, type,
    description, description_norm, category_id, classification_source, approval_state, approved_at, approved_by)
  SELECT 't1_' || n, 't1_' || n, b.id, a.id, date '2026-01-01' + n % 120, 'debit', 1000 + n * 37, 'expense',
    'CANARY shop', 'canary shop', c.id, 'manual',
    CASE WHEN n % 3 = 0 THEN 'approved' ELSE 'unapproved' END,
    CASE WHEN n % 3 = 0 THEN timestamptz '2026-05-01 08:00Z' END, CASE WHEN n % 3 = 0 THEN u.id END
  FROM generate_series(1, 200) n, import_batch b, account a, category c, app_user u
  WHERE c.name = 'Grocery' AND u.email = 'spouse@example.test';
INSERT INTO audit_entry (occurred_at, actor_user_id, action, entity_type, entity_id)
  SELECT now(), id, 'transaction.note', 'transaction', 't1_1' FROM app_user;
