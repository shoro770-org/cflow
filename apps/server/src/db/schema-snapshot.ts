import type { Sql } from "./client.js";

// A deterministic description of the live schema (tables, columns, indexes, triggers, keys, rights of
// the application roles and of everybody, functions and row-level security) for the repository snapshot that TC-HOST-006 compares against. Regenerate with `pnpm --filter @cflow/server schema:snapshot`
// when a migration changes the schema on purpose.
export async function schemaSnapshot(sql: Sql): Promise<string[]> {
  const columns = await sql<{ line: string }[]>`
    SELECT table_name || '.' || column_name || ' ' || data_type || (CASE WHEN is_nullable = 'NO' THEN ' not null' ELSE '' END) AS line
    FROM information_schema.columns
    WHERE table_schema = 'public'
    ORDER BY table_name, column_name`;
  const indexes = await sql<{ line: string }[]>`
    SELECT 'index ' || tablename || '.' || indexname AS line FROM pg_indexes WHERE schemaname = 'public' ORDER BY 1`;
  const triggers = await sql<{ line: string }[]>`
    SELECT 'trigger ' || event_object_table || '.' || trigger_name || ' ' || event_manipulation AS line
    FROM information_schema.triggers WHERE trigger_schema = 'public' ORDER BY 1`;
  const grants = await sql<{ line: string }[]>`
    SELECT 'grant ' || grantee || '.' || table_name || ' ' || string_agg(privilege_type, ',' ORDER BY privilege_type) AS line
    FROM information_schema.role_table_grants
    WHERE table_schema = 'public' AND grantee IN ('cflow_app', 'cflow_backup')
    GROUP BY grantee, table_name ORDER BY 1`;
  // Rights that the table list above does not show: on single columns, on the schema, and whatever everybody (PUBLIC)
  // may do. Everybody may call a function, so what counts is whose rights it uses: one that runs with its owner's rights would skip row-level security.
  const otherGrants = await sql<{ line: string }[]>`
    SELECT 'grant ' || CASE WHEN x.grantee = 0 THEN 'PUBLIC' ELSE x.grantee::regrole::text END || '.' || x.name || ' '
      || string_agg(x.privilege_type, ',' ORDER BY x.privilege_type) AS line
    FROM (
      SELECT a.grantee, a.privilege_type, c.relname || '(' || att.attname || ')' AS name
        FROM pg_class c JOIN pg_attribute att ON att.attrelid = c.oid, aclexplode(att.attacl) a
        WHERE c.relnamespace = 'public'::regnamespace
      UNION ALL
      SELECT a.grantee, a.privilege_type, c.relname FROM pg_class c, aclexplode(c.relacl) a
        WHERE c.relnamespace = 'public'::regnamespace AND a.grantee = 0
      UNION ALL
      SELECT a.grantee, a.privilege_type, 'schema ' || n.nspname FROM pg_namespace n, aclexplode(n.nspacl) a
        WHERE n.nspname = 'public'
    ) x
    WHERE x.grantee = 0 OR x.grantee::regrole::text IN ('cflow_app', 'cflow_backup')
    GROUP BY x.grantee, x.name`;
  const functions = await sql<{ line: string }[]>`
    SELECT 'function ' || proname || CASE WHEN prosecdef THEN ' runs as its owner' ELSE ' runs as the caller' END AS line
    FROM pg_proc WHERE pronamespace = 'public'::regnamespace`;
  // Keys, references and row-level security: what keeps the data sets of two users apart (ADR 0023).
  const keys = await sql<{ line: string }[]>`
    SELECT 'key ' || conrelid::regclass || ' ' || pg_get_constraintdef(oid) AS line
    FROM pg_constraint WHERE connamespace = 'public'::regnamespace AND contype IN ('p', 'u', 'f')`;
  const security = await sql<{ line: string }[]>`
    SELECT 'row security ' || relname || CASE WHEN relrowsecurity THEN ' on' ELSE ' off' END AS line
    FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'`;
  const policies = await sql<{ line: string }[]>`
    SELECT 'policy ' || tablename || '.' || policyname || ' ' || cmd || ' to ' || array_to_string(roles, ',')
      || ' using ' || coalesce(qual, '-') || ' check ' || coalesce(with_check, '-') AS line
    FROM pg_policies WHERE schemaname = 'public'`;
  const views = await sql<{ line: string }[]>`
    SELECT 'view ' || relname || ' ' || coalesce(array_to_string(reloptions, ','), '-') AS line
    FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'v'`;
  // Sorted here and not by the database, whose order depends on the collation of the machine.
  const sorted = (rows: readonly { line: string }[]) => rows.map((row) => row.line).sort();
  return [
    ...[...columns, ...indexes, ...triggers, ...grants].map((row) => row.line),
    ...sorted(otherGrants),
    ...sorted(functions),
    ...sorted(keys),
    ...sorted(security),
    ...sorted(policies),
    ...sorted(views),
  ].map((line) => line.replace(/\s+/g, " "));
}
