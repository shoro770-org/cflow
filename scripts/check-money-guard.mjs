#!/usr/bin/env node
// ADR 0015 section 1: no rounding or floating-point operation on money.
// Usage: node scripts/check-money-guard.mjs [dir ...]  (default: the server and domain sources)
// SQL files (.sql) and TypeScript query code are scanned for rounding, float casts and float types;
// TypeScript is also scanned for Math rounding, toFixed and parseFloat.
// A line may carry `money-guard-ok` with a reason (display-only chart positioning, never money).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const DEFAULT_DIRS = ["apps/server/src", "packages/domain/src", "packages/contracts/src"];
const SKIP_DIRS = new Set(["node_modules", "dist", "coverage"]);

const SQL_BANS = [
  /\bround\s*\(/i,
  /\bceil(ing)?\s*\(/i,
  /\bfloor\s*\(/i,
  /\btrunc\s*\(/i,
  /::\s*(float\d*|double precision|real)\b/i,
  /\b(double precision|float4|float8)\b/i,
  /\bmoney\b\s*(,|\)|$)/i,
];
const TS_BANS = [
  /\bMath\.(round|ceil|floor|trunc|fround)\b/,
  /\.toFixed\s*\(/,
  /\bparseFloat\s*\(/,
];

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* walk(path);
    else yield path;
  }
}

const dirs = process.argv.length > 2 ? process.argv.slice(2) : DEFAULT_DIRS;
const findings = [];
for (const dir of dirs) {
  try {
    statSync(dir);
  } catch {
    continue;
  }
  for (const file of walk(dir)) {
    const ext = extname(file);
    if (ext !== ".sql" && ext !== ".ts" && ext !== ".tsx") continue;
    const bans = ext === ".sql" ? SQL_BANS : [...SQL_BANS.slice(0, 6), ...TS_BANS];
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (line.includes("money-guard-ok")) return;
        const code =
          ext === ".sql" ? line.replace(/--.*$/, "") : line.replace(/^\s*(\/\/|\*|\/\*).*$/, "");
        if (bans.some((re) => re.test(code))) findings.push(`${file}:${i + 1}: ${line.trim()}`);
      });
  }
}

if (findings.length > 0) {
  process.stderr.write(
    "Rounding or floating point on money is not allowed (ADR 0015):\n" +
      findings.map((f) => `  ${f}`).join("\n") +
      "\n",
  );
  process.exit(1);
}
process.stdout.write("money-guard: ok\n");
