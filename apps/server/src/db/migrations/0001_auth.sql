-- F-04: allow-listed users and server-side sessions (ADR 0004, ADR 0022). No passwords are stored.
CREATE TABLE app_user (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  google_sub text,
  display_name text,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('member')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX app_user_email_key ON app_user (lower(email));
CREATE UNIQUE INDEX app_user_google_sub_key ON app_user (google_sub) WHERE google_sub IS NOT NULL;

CREATE TABLE auth_session (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_user (id),
  token_hash text NOT NULL UNIQUE,
  csrf_token text NOT NULL,
  created_at timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL,
  absolute_expires_at timestamptz NOT NULL,
  last_signin_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE INDEX auth_session_user_idx ON auth_session (user_id);
