#!/usr/bin/env node
// ADR 0012: CSS uses logical properties only (start/end, never left/right).
// Scans style sources under apps/ and packages/ and fails on physical direction properties.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const ROOTS = ["apps", "packages"];
const EXTENSIONS = new Set([".css", ".scss", ".ts", ".tsx", ".html"]);
const SKIP_DIRS = new Set(["node_modules", "dist", "coverage"]);

const PHYSICAL = [
  /\b(margin|padding)-(left|right)\b/,
  /\b(margin|padding)(Left|Right)\b/,
  /\bborder-(left|right)(-\w+)?\b/,
  /\bborder(Left|Right)\w*\b/,
  /\b(float|clear|text-align)\s*:\s*(left|right)\b/,
  /\b(textAlign|float|clear)\s*:\s*["'](left|right)["']/,
  /(^|[\s;{"'])(left|right)\s*:\s*[-\w.%(]/m,
  /\bborder-(top|bottom)-(left|right)-radius\b/,
  /\bborder(Top|Bottom)(Left|Right)Radius\b/,
];

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* walk(path);
    else if (EXTENSIONS.has(extname(path))) yield path;
  }
}

const findings = [];
for (const root of ROOTS) {
  let exists = true;
  try {
    statSync(root);
  } catch {
    exists = false;
  }
  if (!exists) continue;
  for (const file of walk(root)) {
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (line.includes("logical-css-ok")) return;
        if (PHYSICAL.some((re) => re.test(line))) findings.push(`${file}:${i + 1}: ${line.trim()}`);
      });
  }
}

if (findings.length > 0) {
  process.stderr.write(
    "Physical CSS direction found; use logical properties (inline-start/end, block-start/end):\n" +
      findings.map((f) => `  ${f}`).join("\n") +
      "\n",
  );
  process.exit(1);
}
process.stdout.write("logical-css: ok\n");
