import { cpSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MIGRATIONS_DIR } from "../../src/db/migrate.js";

// A migration directory holding only the first `count` real migrations: "the previous release".
export function previousRelease(count: number, extra: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), "release-"));
  for (const file of readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .slice(0, count)) {
    cpSync(join(MIGRATIONS_DIR, file), join(dir, file));
  }
  for (const [name, text] of Object.entries(extra)) writeFileSync(join(dir, name), text);
  return dir;
}
