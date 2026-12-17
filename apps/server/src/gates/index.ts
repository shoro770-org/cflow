import type { Sql } from "../db/client.js";

// Gates that must be recorded before the first real file is imported (NFR-HOST-01, D-050): a passed restore
// drill and the provider terms re-read. A record holds a date, a result and counts only.
export const REQUIRED_GATES = ["restore_drill", "provider_terms"] as const;
export type GateName = (typeof REQUIRED_GATES)[number];

export class GateError extends Error {
  constructor(readonly missing: GateName[]) {
    super(`Real-data import is refused: gate not recorded as passed (${missing.join(", ")})`);
  }
}

export async function recordGate(
  sql: Sql,
  name: GateName,
  result: { passed: boolean; counts?: Record<string, number> },
  at: Date,
): Promise<void> {
  const detail = JSON.stringify({ counts: result.counts ?? {} });
  await sql`
    INSERT INTO gate_record (name, recorded_at, passed, detail) VALUES (${name}, ${at}, ${result.passed}, ${detail}::text::jsonb)
    ON CONFLICT (name) DO UPDATE SET recorded_at = EXCLUDED.recorded_at, passed = EXCLUDED.passed, detail = EXCLUDED.detail`;
}

/** Called by the production (real-data) import before it writes anything. */
export async function requireGates(sql: Sql): Promise<void> {
  const rows = await sql<{ name: GateName }[]>`SELECT name FROM gate_record WHERE passed`;
  const passed = new Set(rows.map((row) => row.name));
  const missing = REQUIRED_GATES.filter((name) => !passed.has(name));
  if (missing.length > 0) throw new GateError(missing);
}
