// Pure logic of `pnpm pr-status` (docs/guidelines/github-workflow-recommendations.md section 5):
// classify open pull requests and suggest a merge order. No network, no git.

export interface PullInfo {
  number: number;
  title: string;
  head: string;
  base: string;
  draft: boolean;
  author: string;
  body: string;
  /** GitHub `mergeable_state`: clean, behind, dirty, blocked, unstable, draft, unknown, has_hooks. */
  mergeableState: string;
  /** Commits the base branch has that the head lacks (compare API `behind_by`). */
  behindBy: number;
  /** Additions plus deletions. */
  size: number;
}

export type PullState =
  "ready" | "behind" | "conflict" | "blocked" | "draft" | "waiting" | "unknown";

export interface PullRow {
  number: number;
  title: string;
  state: PullState;
  behindBy: number;
  size: number;
  /** PR numbers this one waits for (stacked base branch or "Depends on #N"). */
  dependsOn: number[];
}

export interface Report {
  rows: PullRow[];
  /** Merge order, first to merge first. Pull requests inside a cycle are left out. */
  order: number[];
  /** Numbers of pull requests that form a dependency cycle (empty when none). */
  cycle: number[];
}

const DEPENDS = /\bdepends on\s+((?:#\d+(?:\s*(?:,|and)\s*)?)+)/gi;

export function declaredDependencies(body: string): number[] {
  const found = new Set<number>();
  for (const match of body.matchAll(DEPENDS)) {
    for (const n of (match[1] ?? "").matchAll(/#(\d+)/g)) found.add(Number(n[1]));
  }
  return [...found];
}

export function classify(pull: PullInfo): PullState {
  if (pull.draft) return "draft";
  switch (pull.mergeableState) {
    case "dirty":
      return "conflict";
    case "behind":
      return "behind";
    case "blocked":
    case "unstable":
      return "blocked";
    case "clean":
    case "has_hooks":
      return pull.behindBy > 0 ? "behind" : "ready";
    default:
      return "unknown";
  }
}

export function buildReport(pulls: PullInfo[]): Report {
  const open = new Set(pulls.map((p) => p.number));
  const byHead = new Map(pulls.map((p) => [p.head, p.number]));
  const rows: PullRow[] = pulls.map((pull) => {
    const deps = new Set(declaredDependencies(pull.body));
    const stacked = byHead.get(pull.base);
    if (stacked !== undefined) deps.add(stacked);
    deps.delete(pull.number);
    const dependsOn = [...deps].filter((n) => open.has(n)).sort((a, b) => a - b);
    const state = classify(pull);
    return {
      number: pull.number,
      title: pull.title,
      state: dependsOn.length > 0 && state === "ready" ? "waiting" : state,
      behindBy: pull.behindBy,
      size: pull.size,
      dependsOn,
    };
  });
  rows.sort((a, b) => a.number - b.number);

  // Kahn's algorithm; among the pull requests that can go next, the smallest merges first.
  const remaining = new Map(rows.map((r) => [r.number, new Set(r.dependsOn)]));
  const size = new Map(rows.map((r) => [r.number, r.size]));
  const order: number[] = [];
  while (remaining.size > 0) {
    const free = [...remaining.entries()]
      .filter(([, deps]) => deps.size === 0)
      .map(([n]) => n)
      .sort((a, b) => (size.get(a) ?? 0) - (size.get(b) ?? 0) || a - b);
    const next = free[0];
    if (next === undefined) break;
    order.push(next);
    remaining.delete(next);
    for (const deps of remaining.values()) deps.delete(next);
  }
  return { rows, order, cycle: [...remaining.keys()].sort((a, b) => a - b) };
}

export function formatTable(report: Report): string {
  const position = new Map(report.order.map((n, i) => [n, i + 1]));
  const lines = ["order | PR | state | behind | size | waits for | title"];
  for (const row of [...report.rows].sort(
    (a, b) => (position.get(a.number) ?? 1e9) - (position.get(b.number) ?? 1e9),
  )) {
    lines.push(
      [
        position.get(row.number) ?? "-",
        `#${row.number}`,
        row.state,
        row.behindBy,
        row.size,
        row.dependsOn.map((n) => `#${n}`).join(",") || "-",
        row.title.slice(0, 60),
      ].join(" | "),
    );
  }
  if (report.cycle.length > 0) {
    lines.push(
      `DECISION NEEDED: dependency cycle between ${report.cycle.map((n) => `#${n}`).join(", ")}`,
    );
  }
  return lines.join("\n");
}
