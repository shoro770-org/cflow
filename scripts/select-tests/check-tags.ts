// Tag-index consistency (ADR 0020 section 1): every automated test names its case id, every named id is in
// the index, and every case listed in scripts/select-tests/automated-cases.txt has a test.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { checkTestTags, parseTagIndex } from "./lib.js";

const TEST_FILE = /\.(test|spec)\.tsx?$/;
const SKIP = new Set(["node_modules", "dist", "coverage", "test-results", "fixtures"]);

function* testFiles(dir: string): Generator<string> {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* testFiles(path);
    else if (TEST_FILE.test(name)) yield path;
  }
}

const testNames: string[] = [];
for (const root of ["apps", "packages", "e2e", "scripts"]) {
  for (const file of testFiles(root)) {
    for (const m of readFileSync(file, "utf8").matchAll(
      /\b(?:it|test)(?:\.each\([^)]*\))?\(\s*[`"']([^`"']+)[`"']/g,
    )) {
      if (m[1] !== undefined) testNames.push(m[1]);
    }
  }
}
const index = new Set(
  parseTagIndex(readFileSync("docs/qa/test-cases/tag-index.md", "utf8")).map((row) => row.id),
);
const requiredFile = "scripts/select-tests/automated-cases.txt";
const required = new Set(
  (existsSync(requiredFile) ? readFileSync(requiredFile, "utf8") : "")
    .split("\n")
    .map((line) => line.replace(/#.*$/, "").trim())
    .filter(Boolean),
);
const { unknown, missing } = checkTestTags(testNames, index, required);
for (const id of unknown)
  process.stderr.write(`A test names ${id}, which is not in the tag index\n`);
for (const id of missing)
  process.stderr.write(`${id} is listed as automated but no test carries it\n`);
for (const id of required)
  if (!index.has(id))
    process.stderr.write(`${id} is listed as automated but is not in the tag index\n`);
if (unknown.length > 0 || missing.length > 0 || [...required].some((id) => !index.has(id)))
  process.exit(1);
process.stdout.write(`test tags: ok (${testNames.length} tests)\n`);
