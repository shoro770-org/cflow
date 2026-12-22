import type { Sql } from "./client.js";

// A deterministic description of the live schema (tables, columns, indexes, triggers, rights of the
// application roles) for the repository
// snapshot that TC-HOST-006 compares against. Regenerate with `pnpm --filter @cflow/server schema:snapshot`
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
  return [...columns, ...indexes, ...triggers, ...grants].map((row) => row.line);
}
