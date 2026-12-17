import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  checkTestTags,
  computeSelection,
  parseAreaMap,
  parseDependencies,
  parseTagIndex,
  type SelectionInput,
} from "../select-tests/lib.js";

const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
const dependencies = parseDependencies(fixture("area-dependencies.yml"));
const known = new Set(
  Object.keys(dependencies.depends).concat(Object.values(dependencies.risk).flat(), [
    "DATE",
    "IMP",
    "PLAT",
  ]),
);
const base: SelectionInput = {
  changedPaths: [],
  areaRules: parseAreaMap(fixture("area-map.md"), known),
  dependencies,
  tags: parseTagIndex(fixture("tag-index.md")),
  packagePaths: { "packages/domain": "@cflow/domain", "apps/server": "@cflow/server" },
  packageGraph: { "@cflow/server": ["@cflow/domain"], "@cflow/domain": [] },
};
const select = (changedPaths: string[], extra: Partial<SelectionInput> = {}) =>
  computeSelection({ ...base, changedPaths, ...extra });

describe("test selection", () => {
  it("TC-PLAT-005 D-097 test selection never runs less than it must", () => {
    // Row a: a charity file selects the golden set, its area and dependents, and smoke.
    const charity = select(["packages/domain/src/charity/base.ts"]);
    expect(charity.full).toBe(false);
    expect(charity.golden).toBe(true);
    expect(charity.areas).toEqual(expect.arrayContaining(["CHR", "DASH", "DATE"]));
    expect(charity.cases).toEqual(
      expect.arrayContaining(["TC-CHR-001", "TC-DASH-001", "TC-MONEY-001"]),
    );
    expect(charity.smoke).toBe(true);
    expect(charity.packages).toEqual(["@cflow/domain", "@cflow/server"]);
    // A file of the money module is foundational: FULL with the golden set.
    const money = select(["packages/domain/src/money/index.ts"]);
    expect(money.full).toBe(true);
    expect(money.golden).toBe(true);

    // Row b: a path that matches no pattern runs everything.
    const unmapped = select(["tools/unknown/script.ts"]);
    expect(unmapped.full).toBe(true);
    expect(unmapped.reasons.join(" ")).toContain("unmapped path");

    // Row c: a shared module selects the golden set and expands its dependents.
    const shared = select(["apps/server/src/query/filter.ts"]);
    expect(shared.full).toBe(false);
    expect(shared.areas).toEqual(expect.arrayContaining(["XC", "PERF", "DASH", "IMP"]));
    expect(shared.golden).toBe(true);
    expect(select(["apps/server/src/db/schema/ledger.ts"]).full).toBe(true);

    // Row d: documentation only runs smoke and no golden set.
    const docs = select(["docs/architecture/overview.md"]);
    expect(docs).toMatchObject({ full: false, golden: false, smoke: true, areas: [] });
    expect(docs.cases).toEqual(["TC-CHR-001", "TC-DASH-001"]);

    // Row e: a requirement id in the description adds every case that cites it.
    const cited = select(["docs/architecture/overview.md"], {
      prText: "Changes the wording of FR-CHR-02.",
    });
    expect(cited.cases).toContain("TC-CHR-002");
    expect(cited.cases).not.toContain("TC-IMP-001");

    // Row f: a test naming an unknown case, or a required case no test carries, is reported by id.
    const index = new Set(base.tags?.map((t) => t.id));
    const checked = checkTestTags(
      ["TC-CHR-001 a test", "TC-NOPE-009 another"],
      index,
      new Set(["TC-CHR-001", "TC-DASH-001"]),
    );
    expect(checked).toEqual({ unknown: ["TC-NOPE-009"], missing: ["TC-DASH-001"] });

    // Row g: an empty diff, a malformed diff and a missing map or index all give FULL, never an empty selection.
    for (const input of [
      select([]),
      computeSelection({ ...base, changedPaths: null }),
      computeSelection({ ...base, areaRules: null, changedPaths: ["docs/a.md"] }),
      computeSelection({ ...base, tags: null, changedPaths: ["docs/a.md"] }),
      computeSelection({ ...base, dependencies: null, changedPaths: ["docs/a.md"] }),
    ]) {
      expect(input.full).toBe(true);
      expect(input.golden).toBe(true);
    }
  });
});
