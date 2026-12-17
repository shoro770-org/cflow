import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { connect } from "./client.js";
import { MIGRATIONS_DIR, migrate } from "./migrate.js";
import { schemaSnapshot } from "./schema-snapshot.js";

// Applies every migration to an empty database and writes the snapshot next to the migrations.
const url = process.env["SNAPSHOT_DATABASE_URL"];
if (url === undefined)
  throw new Error("SNAPSHOT_DATABASE_URL must point at an empty throwaway database");
const sql = connect(url);
try {
  await migrate(sql);
  const lines = await schemaSnapshot(sql);
  await writeFile(join(MIGRATIONS_DIR, "..", "schema.snapshot.txt"), `${lines.join("\n")}\n`);
} finally {
  await sql.end();
}
