#!/usr/bin/env bash
# Migration rehearsal (ADR 0014, F-11), as on the production database: the tables belong to a role without superuser
# rights. It starts from the PREVIOUS release's schema with a small invented ledger, and checks four things:
#   1. a wrong setting or a dry run leaves the database as it was, and no password reaches the output;
#   2. the release moves the ledger and changes no count and no total, with each answer about the other user;
#   3. the server's role signs in and sees only the open data set, and the server refuses any other role;
#   4. the written way back works (runbook section 8): the database of before, and the previous version on it.
# Usage: rehearse-release.sh <previous-ref> <admin-url> <image> <previous-image>
# <admin-url> has no database name: postgres://user:password@host:port. The image runs on the same host network.
# The database rehearsal_empty_ledger stays, for the steps that follow in the job.
set -euo pipefail
previous_ref="$1"; admin="$2"; image="$3"; previous_image="$4"
migrations="apps/server/src/db/migrations"
server="${admin#*@}"
here="$(cd "$(dirname "$0")" && pwd)"
output="$(mktemp)"
# Throwaway passwords of the throwaway database; the workflow uses the same two.
release_password=throwaway-release-password
app_password=throwaway-ci-role-password

owner_url() { echo "postgres://release_owner:$release_password@$server/$1"; }
app_url() { echo "postgres://cflow_app:$app_password@$server/$1"; }
db() { local url="$1"; shift; psql "$url" -v ON_ERROR_STOP=1 -qtA "$@"; }
fail() { echo "REHEARSAL FAILED: $1"; cat "$output"; exit 1; }
applied() { db "$(owner_url "$1")" -c "SELECT count(*) FROM schema_migrations"; }

# in_image <image> <release-url or ""> <app-url> [command...]: with no command, what production runs.
in_image() {
  local img="$1" release="$2" app="$3"; shift 3
  local settings=(-e NODE_ENV=test -e PORT=10001 -e MAIN_USER_EMAIL=owner@example.test -e "DATABASE_URL=$app")
  if [ -n "$release" ]; then settings+=(-e "RELEASE_DATABASE_URL=$release"); fi
  timeout 60 docker run --rm --name cflow-rehearsal --network host "${settings[@]}" -e "OTHER_USERS=${other_users:-}" \
    "$img" "$@" > "$output" 2>&1
}

# refused <what> <expected message> <in_image arguments...>
refused() {
  local what="$1" message="$2"; shift 2
  if in_image "$@"; then fail "$what was accepted"; fi
  grep -q "$message" "$output" || fail "$what: the message is missing"
  if grep -q "throwaway" "$output"; then fail "$what: a password reached the output"; fi
  echo "refused as it should be: $what"
}

# Counts, and the total per category and month, of the main user (of everybody before the ledger had owners).
figures() {
  local t mine="coalesce(to_jsonb(t)->>'owner_id', u.id::text) = u.id::text AND u.email = 'owner@example.test'"
  for t in account import_batch transaction audit_entry migration_check migration_acceptance; do
    db "$(owner_url "$1")" -c "SELECT '$t', count(*) FROM $t t, app_user u
      WHERE $mine AND NOT to_jsonb(t) @> '{\"details\": {\"by\": \"release\"}}'"
  done
  db "$(owner_url "$1")" -c "SELECT c.name, to_char(t.original_date, 'YYYY-MM'), count(*), sum(t.amount_minor),
      count(*) FILTER (WHERE t.approval_state = 'approved')
    FROM transaction t JOIN category c ON c.id = t.category_id, app_user u WHERE $mine GROUP BY 1, 2 ORDER BY 1, 2"
}

# The previous release. The two application roles do not exist yet unless an earlier migration made them.
db "$admin/postgres" -c "CREATE ROLE release_owner LOGIN CREATEROLE PASSWORD '$release_password'"
db "$admin/postgres" -c "CREATE DATABASE rehearsal OWNER release_owner"
db "$(owner_url rehearsal)" -c "CREATE TABLE schema_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())"
previous=$(git ls-tree --name-only "$previous_ref" "$migrations/" | grep -E '/[0-9]{4}_[a-z0-9_]+\.sql$' | sort)
for file in $previous; do
  # One transaction per migration, as the migration runner does.
  git show "$previous_ref:$file" | db "$(owner_url rehearsal)" --single-transaction
  db "$(owner_url rehearsal)" -c "INSERT INTO schema_migrations (id) VALUES ('$(basename "$file" .sql)')"
done
db "$(owner_url rehearsal)" --single-transaction -f "$here/rehearsal-ledger.sql" > /dev/null
if grep -q '/0011_' <<< "$previous"; then
  # From 0011 on, a ledger with users has an operator.
  db "$(owner_url rehearsal)" -c "UPDATE app_user SET role = 'operator' WHERE email = 'owner@example.test'"
fi
before=$(figures rehearsal)
echo "previous release: $(wc -l <<< "$previous") migration(s); its ledger:"; echo "$before"

for other_users in empty-ledger deactivate; do
  name="rehearsal_${other_users//-/_}"
  # A copy of the database of before: the same thing as "restore to the noted time" in Neon.
  db "$admin/postgres" -c "CREATE DATABASE $name TEMPLATE rehearsal OWNER release_owner"
  release="$(owner_url "$name")"; app="$(app_url "$name")"

  if [ "$other_users" = empty-ledger ]; then
    refused "a server role that owns the tables" "DATABASE_URL must sign in as cflow_app" "$image" "$release" "$release"
    refused "a password with a slash" "Invalid configuration: DATABASE_URL" "$image" "$release" "${app/ci-role/ci/role}"
    in_image "$image" "$release" "$app" pnpm --filter @cflow/server release -- --dry-run || fail "the dry run"
    grep -q "dry_run_nothing_saved" "$output" || fail "the dry run reported nothing"
    [ "$(applied "$name")" = "$(wc -l <<< "$previous")" ] || fail "a refused release or a dry run changed the database"
  fi

  in_image "$image" "$release" "$app" pnpm --filter @cflow/server release || fail "the release ($other_users)"
  diff <(echo "$before") <(figures "$name") || fail "the release changed the ledger ($other_users)"

  # The server's own role: nothing without an open data set, everything of the owner with one.
  owner_id=$(db "$release" -c "SELECT id FROM app_user WHERE email = 'owner@example.test'")
  [ "$(db "$app" -c "SELECT count(*) FROM transaction")" = 0 ] || fail "rows without an open data set"
  seen=$(PGOPTIONS="-c cflow.owner_id=$owner_id" db "$app" -c "SELECT count(*) FROM transaction")
  [ "$seen" = 200 ] || fail "the server's role sees $seen of 200 transactions"
  echo "released with $other_users: same counts and totals"
done

refused "starting the server as the owner of the tables" "must sign in as cflow_app" \
  "$image" "" "$(owner_url rehearsal_deactivate)" pnpm --filter @cflow/server start

# The way back: the database of before, and the previous version with the settings that it knows.
release=""; app="$(owner_url rehearsal)"
if grep -q '/0009_' <<< "$previous"; then release="$app"; app="$(app_url rehearsal)"; fi
in_image "$previous_image" "$release" "$app" &
for _ in $(seq 1 25); do
  if curl -fsS http://localhost:10001/health 2>/dev/null | grep -q '"ok"'; then healthy=yes; break; fi
  sleep 2
done
docker stop cflow-rehearsal > /dev/null 2>&1 || true
wait || true
[ "${healthy:-no}" = yes ] || fail "the previous version does not start on the restored database"
diff <(echo "$before") <(figures rehearsal) || fail "the way back changed the ledger"
echo "the way back works: the previous version runs on the restored database"
