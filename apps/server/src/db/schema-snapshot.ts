import type { Sql } from "./client.js";

// A deterministic description of the live schema (tables, columns, indexes, triggers) for the repository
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
  return [...columns, ...indexes, ...triggers].map((row) => row.line);
}
