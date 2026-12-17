// Test impact selection (ADR 0020 section 3, QA rules S1 to S7). Pure functions: no file or git access here,
// so the rules can be tested with fixtures (TC-PLAT-005). Unknown input always degrades to FULL, never to less.

export interface AreaRule {
  patterns: string[];
  /** Areas the path selects; empty when `full` or `docsOnly`. */
  areas: string[];
  full: boolean;
  docsOnly: boolean;
  /** Maps a feature folder name to its area, for patterns with an `<area>` placeholder. */
  folderAreas: Record<string, string>;
  hasPlaceholder: boolean;
  /** The final "anything else" row: a path that reaches it is unmapped. */
  catchAll: boolean;
}

export interface TagRow {
  id: string;
  pri: string;
  level: string;
  area: string;
  risk: string;
  tier: string;
  data: string;
  req: string[];
}

export interface Dependencies {
  risk: Record<string, string[]>;
  depends: Record<string, string[]>;
}

export interface Selection {
  full: boolean;
  reasons: string[];
  packages: string[];
  areas: string[];
  golden: boolean;
  smoke: boolean;
  cases: string[];
  namePattern: string;
}

export interface SelectionInput {
  changedPaths: string[] | null;
  areaRules: AreaRule[] | null;
  dependencies: Dependencies | null;
  tags: TagRow[] | null;
  /** Text of the pull request description: requirement ids found in it select their cases (S4). */
  prText?: string;
  /** package name -> names of workspace packages it depends on. */
  packageGraph?: Record<string, string[]>;
  /** path prefix -> package name, for example "packages/domain" -> "@cflow/domain". */
  packagePaths?: Record<string, string>;
}

const KNOWN_RISKY = ["money", "data", "migration"];
const REQUIREMENT_ID = /\b(?:(?:FR|NFR|BR)-[A-Z0-9]+(?:-\d+)?(?:#\d+)?|D-\d{3})\b/g;

export function globToRegExp(glob: string, folderPlaceholder = false): RegExp {
  let out = "";
  for (let i = 0; i < glob.length; i++) {
    const rest = glob.slice(i);
    if (rest.startsWith("**/")) {
      out += "(?:.*/)?";
      i += 2;
    } else if (rest.startsWith("**")) {
      out += ".*";
      i += 1;
    } else if (rest.startsWith("*")) out += "[^/]*";
    else if (folderPlaceholder && rest.startsWith("<area>")) {
      out += "(?<folder>[^/]+)";
      i += 5;
    } else out += glob[i]?.replace(/[.+?^${}()|[\]\\]/g, "\\$&") ?? "";
  }
  return new RegExp(`^${out}$`);
}

/** Parses the table of docs/architecture/code-area-map.md. Cells it cannot read select FULL. */
export function parseAreaMap(markdown: string, knownAreas: Set<string>): AreaRule[] {
  const rules: AreaRule[] = [];
  for (const line of markdown.split("\n")) {
    if (!line.startsWith("|") || /^\|\s*-/.test(line) || /^\|\s*Path pattern/.test(line)) continue;
    const cells = line
      .split("|")
      .slice(1, -1)
      .map((cell) => cell.trim());
    const [pathCell = "", areaCell = "", noteCell = ""] = cells;
    const patterns = [...pathCell.matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? "");
    if (patterns.length === 0) {
      if (/^anything else/i.test(pathCell)) patterns.push("**");
      else continue;
    }
    const full = /\bFULL\b/.test(areaCell) || /^anything else/i.test(pathCell);
    const docsOnly = /docs check only/i.test(areaCell);
    const areas = [...areaCell.matchAll(/\b[A-Z][A-Z0-9]{1,5}\b/g)]
      .map((m) => m[0])
      .filter((a) => knownAreas.has(a));
    const folderAreas: Record<string, string> = {};
    for (const m of noteCell.matchAll(/`(\w+)`=([A-Z0-9]+)/g))
      if (m[1] && m[2]) folderAreas[m[1]] = m[2];
    const hasPlaceholder = patterns.some((p) => p.includes("<area>"));
    // A cell with no readable area (for example "by tag data:") cannot be narrowed: FULL.
    const unreadable =
      !full && !docsOnly && !hasPlaceholder && areas.length === 0 && !/by tag/i.test(areaCell);
    rules.push({
      patterns,
      areas,
      full: full || unreadable,
      docsOnly,
      folderAreas,
      hasPlaceholder,
      catchAll: /^anything else/i.test(pathCell),
    });
  }
  return rules;
}

/** Parses the generated tag index table of docs/qa/test-cases/tag-index.md. */
export function parseTagIndex(markdown: string): TagRow[] {
  const rows: TagRow[] = [];
  for (const line of markdown.split("\n")) {
    const m = /^\| (TC-[A-Z0-9]+-\d+) \|/.exec(line);
    if (!m) continue;
    const cells = line
      .split("|")
      .slice(1, -1)
      .map((cell) => cell.trim());
    const [id = "", pri = "", level = "", area = "", risk = "", tier = "", , data = "", req = ""] =
      cells;
    rows.push({
      id,
      pri,
      level,
      area,
      risk,
      tier,
      data,
      req: req
        .split(",")
        .map((r) => r.trim())
        .filter(Boolean),
    });
  }
  return rows;
}

/** Parses the small YAML subset of docs/qa/area-dependencies.yml (`key: [A, B]` under `risk:` and `depends:`). */
export function parseDependencies(text: string): Dependencies {
  const result: Dependencies = { risk: {}, depends: {} };
  let section: "risk" | "depends" | null = null;
  for (const raw of text.split("\n")) {
    const line = raw.replace(/#.*$/, "").trimEnd();
    if (line === "") continue;
    if (/^risk:/.test(line)) section = "risk";
    else if (/^depends:/.test(line)) section = "depends";
    else if (section !== null) {
      const m = /^\s+([A-Za-z0-9_]+):\s*\[(.*)\]\s*$/.exec(line);
      if (m?.[1] !== undefined)
        result[section][m[1]] = (m[2] ?? "")
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean);
    }
  }
  return result;
}

export function requirementIds(text: string): string[] {
  return [...new Set(text.match(REQUIREMENT_ID) ?? [])];
}

function fullSelection(reasons: string[]): Selection {
  return {
    full: true,
    reasons,
    packages: [],
    areas: [],
    golden: true,
    smoke: true,
    cases: [],
    namePattern: "",
  };
}

function affectedPackages(paths: string[], input: SelectionInput): string[] {
  const direct = new Set<string>();
  for (const path of paths) {
    for (const [prefix, name] of Object.entries(input.packagePaths ?? {})) {
      if (path === prefix || path.startsWith(`${prefix}/`)) direct.add(name);
    }
  }
  // Dependents of a changed package are affected too: a change in packages/domain also tests the apps.
  const graph = input.packageGraph ?? {};
  let grew = true;
  while (grew) {
    grew = false;
    for (const [name, deps] of Object.entries(graph)) {
      if (!direct.has(name) && deps.some((dep) => direct.has(dep))) {
        direct.add(name);
        grew = true;
      }
    }
  }
  return [...direct].sort();
}

export function computeSelection(input: SelectionInput): Selection {
  const { changedPaths, areaRules, dependencies, tags } = input;
  if (changedPaths === null || changedPaths.length === 0)
    return fullSelection(["empty or malformed diff"]);
  if (areaRules === null || areaRules.length === 0) return fullSelection(["missing area map"]);
  if (dependencies === null) return fullSelection(["missing area dependencies"]);
  if (tags === null || tags.length === 0) return fullSelection(["missing tag index"]);

  const reasons: string[] = [];
  const areas = new Set<string>();
  let full = false;
  let docsOnlyEverything = true;
  const compiled = areaRules.map((rule) => ({
    rule,
    regexes: rule.patterns.map((p) => globToRegExp(p, rule.hasPlaceholder)),
  }));

  for (const path of changedPaths) {
    const hit = compiled.find(({ regexes }) => regexes.some((re) => re.test(path)));
    if (hit === undefined) {
      full = true;
      reasons.push(`unmapped path: ${path}`);
      docsOnlyEverything = false;
      continue;
    }
    const { rule, regexes } = hit;
    if (rule.docsOnly) continue;
    docsOnlyEverything = false;
    if (rule.catchAll) {
      full = true;
      reasons.push(`unmapped path: ${path}`);
      continue;
    }
    if (rule.full) {
      full = true;
      reasons.push(`shared or foundational path: ${path}`);
      continue;
    }
    for (const re of regexes) {
      const folder = re.exec(path)?.groups?.["folder"];
      if (folder !== undefined) {
        const area = rule.folderAreas[folder];
        if (area === undefined) {
          full = true;
          reasons.push(`unmapped feature folder: ${path}`);
        } else areas.add(area);
      }
    }
    for (const area of rule.areas) areas.add(area);
  }

  const expanded = new Set(areas);
  for (const area of areas) for (const dep of dependencies.depends[area] ?? []) expanded.add(dep);

  let golden = false;
  for (const risk of KNOWN_RISKY) {
    if ((dependencies.risk[risk] ?? []).some((area) => expanded.has(area))) golden = true;
  }
  const changedFixtures = changedPaths.filter(
    (p) => /^docs\/qa\/fixtures\//.test(p) || /(^|\/)fixtures\//.test(p),
  );
  if (changedFixtures.length > 0) {
    golden = true;
    reasons.push("fixtures changed: golden set and the cases that use them (S5)");
  }

  const cases = new Set<string>();
  const smoke = tags.filter((t) => t.tier.includes("S")).map((t) => t.id);
  for (const id of smoke) cases.add(id);
  if (golden) for (const t of tags) if (t.tier.includes("G")) cases.add(t.id);
  for (const t of tags) {
    if (
      expanded.has(t.area) &&
      (t.tier.includes("C") || t.tier.includes("G") || t.tier.includes("S"))
    )
      cases.add(t.id);
  }
  for (const fixture of changedFixtures) {
    const stem = (fixture.split("/").pop() ?? "").replace(/\.[^.]+$/, "").toLowerCase();
    for (const t of tags) if (stem !== "" && t.data.toLowerCase().includes(stem)) cases.add(t.id);
  }
  const ids = requirementIds(input.prText ?? "");
  for (const id of ids) {
    for (const t of tags) {
      if (t.req.some((r) => r === id || r.startsWith(`${id}#`))) cases.add(t.id);
    }
  }
  if (ids.length > 0) reasons.push(`requirement ids in the description: ${ids.join(", ")}`);
  if (docsOnlyEverything) reasons.push("documentation only: smoke set");

  const result: Selection = {
    full,
    reasons,
    packages: affectedPackages(changedPaths, input),
    areas: [...expanded].sort(),
    golden: full || golden,
    smoke: true,
    cases: [...cases].sort(),
    namePattern: [...cases].sort().join("|"),
  };
  return full ? { ...result, golden: true } : result;
}

/** Cases that tests name but the index does not know, and indexed cases a required list wants but no test carries. */
export function checkTestTags(
  testNames: string[],
  indexIds: Set<string>,
  required: Set<string>,
): { unknown: string[]; missing: string[] } {
  const carried = new Set<string>();
  const unknown = new Set<string>();
  for (const name of testNames) {
    for (const id of name.match(/\bTC-[A-Z0-9]+-\d+\b/g) ?? []) {
      carried.add(id);
      if (!indexIds.has(id)) unknown.add(id);
    }
  }
  const missing = [...required].filter((id) => !carried.has(id));
  return { unknown: [...unknown].sort(), missing: missing.sort() };
}
