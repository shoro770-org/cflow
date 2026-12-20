// `pnpm pr-rebase [--repo owner/name] [--apply] [--pulls-file file.json]`
// Rebases the open pull requests that you authored and that are behind their base.
// Dry run by default: prints the plan only. `--apply` rebases in a temporary worktree and pushes with
// `--force-with-lease`. A real conflict stops that pull request and is reported; a conflict only in
// pnpm-lock.yaml is resolved by taking the base version and regenerating the lockfile.
// Never touches main, forks or another author's branch. Exit codes: 0 done, 1 needs a decision, 2 error.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { formatPlan, onlyLockfileConflicts, planRebase, type RebaseCandidate } from "./lib.js";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const option = (name: string) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};

const run = (cmd: string, argv: string[], cwd?: string) =>
  execFileSync(cmd, argv, { encoding: "utf8", cwd, stdio: ["ignore", "pipe", "pipe"] }).trim();
const out = (text: string) => process.stdout.write(`${text}\n`);

function repoName(): string {
  const given = option("--repo");
  if (given !== undefined) return given;
  const url = run("git", ["remote", "get-url", "origin"]);
  const match = /github\.com[:/]+([^/]+\/[^/]+?)(?:\.git)?$/.exec(url);
  if (match?.[1] === undefined) throw new Error(`cannot read owner/name from remote ${url}`);
  return match[1];
}

const api = <T>(path: string): T => JSON.parse(run("gh", ["api", path])) as T;

function loadCandidates(): { me: string; pulls: RebaseCandidate[] } {
  const file = option("--pulls-file");
  if (file !== undefined) {
    return JSON.parse(readFileSync(file, "utf8")) as { me: string; pulls: RebaseCandidate[] };
  }
  const repo = repoName();
  const me = api<{ login: string }>("user").login;
  const listed = api<{ number: number }[]>(`repos/${repo}/pulls?state=open&per_page=100`);
  const pulls = listed.map(({ number }) => {
    const d = api<{
      number: number;
      draft: boolean;
      user: { login: string };
      head: { ref: string; sha: string; repo: { full_name: string } | null };
      base: { ref: string };
    }>(`repos/${repo}/pulls/${number}`);
    const cmp = api<{ behind_by: number }>(
      `repos/${repo}/compare/${encodeURIComponent(d.base.ref)}...${d.head.sha}`,
    );
    return {
      number: d.number,
      head: d.head.ref,
      base: d.base.ref,
      author: d.user.login,
      draft: d.draft,
      behindBy: cmp.behind_by,
      sameRepo: d.head.repo?.full_name === repo,
    };
  });
  return { me, pulls };
}

/** Returns null on success, or the single case that needs a decision. */
function rebaseOne(head: string, base: string): string | null {
  const dir = mkdtempSync(join(tmpdir(), "pr-rebase-"));
  const tree = join(dir, "wt");
  try {
    run("git", ["fetch", "origin", base, head]);
    const sha = run("git", ["rev-parse", `origin/${head}`]);
    run("git", ["worktree", "add", "--detach", tree, `origin/${head}`]);
    try {
      run("git", ["rebase", `origin/${base}`], tree);
    } catch {
      for (let guard = 0; guard < 50; guard += 1) {
        const conflicted = run("git", ["diff", "--name-only", "--diff-filter=U"], tree)
          .split("\n")
          .filter(Boolean);
        if (!onlyLockfileConflicts(conflicted)) {
          run("git", ["rebase", "--abort"], tree);
          return `real conflict in ${conflicted.join(", ") || "unknown files"}`;
        }
        run("git", ["checkout", "--ours", "--", ...conflicted], tree);
        run("pnpm", ["install", "--lockfile-only"], tree);
        run("git", ["add", ...conflicted], tree);
        try {
          execFileSync("git", ["rebase", "--continue"], {
            cwd: tree,
            stdio: "ignore",
            env: { ...process.env, GIT_EDITOR: "true" },
          });
          break;
        } catch {
          // The next commit of the series conflicted: loop and look at it.
        }
      }
    }
    run(
      "git",
      ["push", `--force-with-lease=${head}:${sha}`, "origin", `HEAD:refs/heads/${head}`],
      tree,
    );
    return null;
  } finally {
    try {
      run("git", ["worktree", "remove", "--force", tree]);
    } catch {
      // The worktree may not have been created.
    }
    rmSync(dir, { recursive: true, force: true });
  }
}

try {
  const { me, pulls } = loadCandidates();
  const plan = planRebase(pulls, me);
  out(formatPlan(plan));
  if (!apply) {
    out("dry run: nothing changed (use --apply to rebase)");
    process.exit(0);
  }
  let decision = false;
  for (const row of plan.filter((r) => r.action === "rebase")) {
    const problem = rebaseOne(row.head, row.base);
    out(
      problem === null
        ? `#${row.number}: rebased and pushed`
        : `#${row.number}: DECISION NEEDED: ${problem}`,
    );
    decision ||= problem !== null;
  }
  process.exit(decision ? 1 : 0);
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(2);
}
