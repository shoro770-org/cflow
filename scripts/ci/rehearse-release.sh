#!/usr/bin/env bash
# Migration rehearsal (ADR 0014, F-11): start from the PREVIOUS release's schema (the migrations of the base
# branch) filled with synthetic rows, then run the new image's release step against it.
# Usage: rehearse-release.sh <base-ref> <release-database-url> <app-database-url> <image>
# The first address is the role that owns the tables, the second the role of the running server (ADR 0023).
set -euo pipefail
base_ref="$1"; database_url="$2"; app_database_url="$3"; image="$4"
migrations="apps/server/src/db/migrations"

psql "$database_url" -v ON_ERROR_STOP=1 -q -c "CREATE TABLE IF NOT EXISTS schema_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())"
previous=$(git ls-tree --name-only "$base_ref" "$migrations/" 2>/dev/null | grep -E '/[0-9]{4}_[a-z0-9_]+\.sql$' | sort || true)
for file in $previous; do
  # One transaction per migration, as the migration runner does.
  git show "$base_ref:$file" | psql "$database_url" -v ON_ERROR_STOP=1 -q --single-transaction
  id=$(basename "$file" .sql)
  psql "$database_url" -v ON_ERROR_STOP=1 -q -c "INSERT INTO schema_migrations (id) VALUES ('$id')"
done
echo "previous release schema: $(echo "$previous" | grep -c . || true) migration(s)"

# Synthetic rows at the previous schema (only when its tables exist). Invented values only.
if psql "$database_url" -tAc "SELECT to_regclass('app_user') IS NOT NULL" | grep -q t; then
  psql "$database_url" -v ON_ERROR_STOP=1 -q -c "INSERT INTO app_user (email, display_name) VALUES ('owner@example.test', 'Owner Display'), ('spouse@example.test', 'Spouse Display') ON CONFLICT DO NOTHING"
  # From 0011 on, a ledger with users has an operator; the earlier migrations ran here before any user existed.
  if echo "$previous" | grep -q '/0011_'; then
    psql "$database_url" -v ON_ERROR_STOP=1 -q -c "UPDATE app_user SET role = 'operator' WHERE email = 'owner@example.test'"
  fi
fi

docker run --rm --network host -e RELEASE_DATABASE_URL="$database_url" -e DATABASE_URL="$app_database_url" \
  -e MAIN_USER_EMAIL=owner@example.test -e OTHER_USERS=empty-ledger -e NODE_ENV=test "$image" \
  pnpm --filter @cflow/server release
