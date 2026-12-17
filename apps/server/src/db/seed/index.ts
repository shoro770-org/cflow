import type { Sql } from "../client.js";

// Skeleton of the shared synthetic seed (NFR-PRIV-01, CONVENTIONS "Sensitive data rule"): invented data only,
// never a real export. The ledger seed (DS-CORE and friends) arrives with M1-02; the generator, its
// determinism checksums and the classification seed are specified in docs/qa/test-data.md.
export const SYNTHETIC_SEED_VERSION = 0;

export async function loadSyntheticSeed(sql: Sql): Promise<void> {
  void sql;
  // Nothing to load until the ledger tables exist (M1).
}
