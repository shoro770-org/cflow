-- Review fixes of M10-06: who can get into a data set, and who can become the operator (ADR 0004, ADR 0023 decision 8).

-- A reset lets a Google account bind to a data set that already has rows. It stays open for a limited time only:
-- NULL is a user who never needed that (bound, or invited and still empty), a time in the past is closed.
ALTER TABLE app_user ADD COLUMN binding_open_until timestamptz;
GRANT UPDATE (binding_open_until) ON app_user TO cflow_app;

-- The server cannot choose a role any more: an invitation makes a member, and only the function below, only while
-- there is no active operator, makes an operator.
REVOKE INSERT (role) ON app_user FROM cflow_app;

-- The emergency way in: the e-mail of the host setting BOOTSTRAP_EMAIL, already verified by the server. Returns the
-- user who is now the operator, or NULL when there is an active operator or the address belongs to a row that
-- another Google account is bound to.
CREATE FUNCTION cflow_break_glass(p_email text, p_sub text, p_name text) RETURNS uuid
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
  target public.app_user%ROWTYPE;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('allow-list'));
  IF EXISTS (SELECT 1 FROM public.app_user WHERE role = 'operator' AND active) THEN
    RETURN NULL;
  END IF;
  SELECT * INTO target FROM public.app_user WHERE google_sub = p_sub FOR UPDATE;
  IF NOT FOUND THEN
    SELECT * INTO target FROM public.app_user WHERE lower(email) = lower(p_email) FOR UPDATE;
  END IF;
  IF target.id IS NULL THEN
    INSERT INTO public.app_user (email, google_sub, display_name, role)
      VALUES (p_email, p_sub, p_name, 'operator') RETURNING * INTO target;
    RETURN target.id;
  END IF;
  IF target.google_sub IS DISTINCT FROM p_sub AND target.google_sub IS NOT NULL THEN
    RETURN NULL;
  END IF;
  UPDATE public.app_user SET role = 'operator', active = true, google_sub = p_sub, binding_open_until = NULL,
    display_name = coalesce(display_name, p_name) WHERE id = target.id;
  RETURN target.id;
END;
$$;

-- A removed user who is invited again comes back as a member, whatever they were before.
CREATE FUNCTION cflow_make_member(p_user uuid) RETURNS void
  LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
  UPDATE public.app_user SET role = 'member' WHERE id = p_user AND NOT active;
$$;

REVOKE ALL ON FUNCTION cflow_break_glass(text, text, text), cflow_make_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cflow_break_glass(text, text, text), cflow_make_member(uuid) TO cflow_app;
