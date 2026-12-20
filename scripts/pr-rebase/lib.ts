// Pure planning for `pnpm pr-rebase` (docs/guidelines/github-workflow-recommendations.md section 5).

export interface RebaseCandidate {
  number: number;
  head: string;
  /** Branch the pull request targets. */
  base: string;
  author: string;
  draft: boolean;
  /** Commits the base has that the head lacks. */
  behindBy: number;
  /** Whether the head branch lives in this repository (fork branches can never be pushed). */
  sameRepo: boolean;
}

export type PlanAction = "rebase" | "skip";

export interface PlanRow {
  number: number;
  head: string;
  base: string;
  action: PlanAction;
  reason: string;
}

/** Branches that a rebase may never rewrite. */
const PROTECTED = new Set(["main", "master"]);

export function planRebase(pulls: RebaseCandidate[], me: string): PlanRow[] {
  return pulls
    .map((p): PlanRow => {
      const row = { number: p.number, head: p.head, base: p.base };
      if (PROTECTED.has(p.head))
        return { ...row, action: "skip", reason: "head is a protected branch" };
      if (!p.sameRepo) return { ...row, action: "skip", reason: "fork branch" };
      if (p.author !== me) return { ...row, action: "skip", reason: `authored by ${p.author}` };
      if (p.behindBy === 0) return { ...row, action: "skip", reason: "up to date" };
      return { ...row, action: "rebase", reason: `${p.behindBy} behind ${p.base}` };
    })
    .sort((a, b) => a.number - b.number);
}

/** Files whose conflicts are resolved by regeneration, never by an LLM. */
export const LOCKFILES = ["pnpm-lock.yaml"];

export function onlyLockfileConflicts(conflicted: string[]): boolean {
  return conflicted.length > 0 && conflicted.every((f) => LOCKFILES.includes(f));
}

export function formatPlan(rows: PlanRow[]): string {
  return ["PR | action | branch | reason"]
    .concat(rows.map((r) => `#${r.number} | ${r.action} | ${r.head} -> ${r.base} | ${r.reason}`))
    .join("\n");
}
