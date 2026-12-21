-- M3-07: the approval guard (data-model invariant 4, ADR 0003, FR-APR-03/04/06).
-- The category and the ma'aser flag of an approved row change only inside a database transaction that set the
-- explicit "allow approved change" variable; only the explicit-choice commands set it (a direct edit of one row,
-- the "include approved" path). Every other column stays writable, so deleting a rule can still clear its
-- reference on approved rows (ON DELETE SET NULL), and approve/unapprove change only the approval columns.
CREATE FUNCTION transaction_approval_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.approval_state = 'approved'
     AND (NEW.category_id IS DISTINCT FROM OLD.category_id OR NEW.maaser_flag IS DISTINCT FROM OLD.maaser_flag)
     AND coalesce(current_setting('cflow.allow_approved_change', true), '') <> 'on' THEN
    RAISE EXCEPTION 'an approved transaction changes only by an explicit choice'
      USING ERRCODE = 'check_violation';
  END IF;
  -- An unapproved row carries no approver; an approved one keeps who approved it and when.
  IF NEW.approval_state = 'unapproved' THEN
    NEW.approved_at := NULL;
    NEW.approved_by := NULL;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER transaction_approval_guard BEFORE UPDATE ON transaction
  FOR EACH ROW EXECUTE FUNCTION transaction_approval_guard();
