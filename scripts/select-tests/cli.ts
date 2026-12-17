// `pnpm select-tests --base origin/main [--pr-body file] [--json]`: prints the plan CI computes (ADR 0020).
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  computeSelection,
  parseAreaMap,
  parseDependencies,
  parseTagIndex,
  type SelectionInput,
} from "./lib.js";

const args = process.argv.slice(2);
const option = (name: string) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};
const base = option("--base") ?? "origin/main";
const bodyFile = option("--pr-body");

function read(path: string): string | null {
  return existsSync(path) ? readFileSync(path, "utf8") : null;
}

function changedPaths(): string[] | null {
  try {
    const out = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], {
      encoding: "utf8",
    });
    return out.split("\n").filter(Boolean);
  } catch {
    return null;
  }
}

function workspace(): Pick<SelectionInput, "packageGraph" | "packagePaths"> {
  const packagePaths: Record<string, string> = {};
  const packageGraph: Record<string, string[]> = {};
  for (const group of ["apps", "packages"]) {
    if (!existsSync(group)) continue;
    for (const dir of readdirSync(group)) {
      const file = join(group, dir, "package.json");
      const text = read(file);
      if (text === null) continue;
      const pkg = JSON.parse(text) as { name: string; dependencies?: Record<string, string> };
      packagePaths[`${group}/${dir}`] = pkg.name;
      packageGraph[pkg.name] = Object.keys(pkg.dependencies ?? {}).filter((d) =>
        d.startsWith("@cflow/"),
      );
    }
  }
  return { packageGraph, packagePaths };
}

const areaMap = read("docs/architecture/code-area-map.md");
const dependenciesText = read("docs/qa/area-dependencies.yml");
const tagText = read("docs/qa/test-cases/tag-index.md");
const dependencies = dependenciesText === null ? null : parseDependencies(dependenciesText);
const knownAreas = new Set(
  Object.keys(dependencies?.depends ?? {}).concat(Object.values(dependencies?.risk ?? {}).flat()),
);
const selection = computeSelection({
  changedPaths: changedPaths(),
  areaRules: areaMap === null ? null : parseAreaMap(areaMap, knownAreas),
  dependencies,
  tags: tagText === null ? null : parseTagIndex(tagText),
  prText: bodyFile === undefined ? "" : (read(bodyFile) ?? ""),
  ...workspace(),
});

if (args.includes("--json")) {
  process.stdout.write(`${JSON.stringify(selection, null, 2)}\n`);
} else {
  const lines = [
    `FULL: ${selection.full ? "yes" : "no"}${selection.reasons.length > 0 ? ` (${selection.reasons.join("; ")})` : ""}`,
    `Packages: ${selection.packages.join(", ") || "none"}`,
    `Areas: ${selection.areas.join(", ") || "none"}`,
    `Golden set: ${selection.golden ? "yes" : "no"}`,
    `Selected cases: ${selection.cases.length}`,
  ];
  process.stdout.write(`${lines.join("\n")}\n`);
}
