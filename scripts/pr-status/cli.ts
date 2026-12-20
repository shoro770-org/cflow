// `pnpm pr-status [--repo owner/name] [--json]`: read-only table of open pull requests and a suggested merge order.
// Exit codes: 0 ok, 1 needs a decision (dependency cycle or a conflicting pull request), 2 error.
import { execFileSync } from "node:child_process";
import { buildReport, formatTable, type PullInfo } from "./lib.js";

const args = process.argv.slice(2);
const json = args.includes("--json");

function repoName(): string {
  const index = args.indexOf("--repo");
  if (index >= 0 && args[index + 1] !== undefined) return args[index + 1] as string;
  const url = execFileSync("git", ["remote", "get-url", "origin"], { encoding: "utf8" }).trim();
  const match = /github\.com[:/]+([^/]+\/[^/]+?)(?:\.git)?$/.exec(url);
  if (match?.[1] === undefined) throw new Error(`cannot read owner/name from remote ${url}`);
  return match[1];
}

function api<T>(path: string): T {
  return JSON.parse(execFileSync("gh", ["api", path], { encoding: "utf8" })) as T;
}

interface ListedPull {
  number: number;
}
interface PullDetail {
  number: number;
  title: string;
  draft: boolean;
  body: string | null;
  mergeable_state: string;
  additions: number;
  deletions: number;
  user: { login: string };
  head: { ref: string; sha: string };
  base: { ref: string };
}

try {
  const repo = repoName();
  const listed = api<ListedPull[]>(`repos/${repo}/pulls?state=open&per_page=100`);
  const pulls: PullInfo[] = listed.map(({ number }) => {
    const d = api<PullDetail>(`repos/${repo}/pulls/${number}`);
    const cmp = api<{ behind_by: number }>(
      `repos/${repo}/compare/${encodeURIComponent(d.base.ref)}...${d.head.sha}`,
    );
    return {
      number: d.number,
      title: d.title,
      head: d.head.ref,
      base: d.base.ref,
      draft: d.draft,
      author: d.user.login,
      body: d.body ?? "",
      mergeableState: d.mergeable_state,
      behindBy: cmp.behind_by,
      size: d.additions + d.deletions,
    };
  });
  const report = buildReport(pulls);
  process.stdout.write(`${json ? JSON.stringify(report, null, 2) : formatTable(report)}\n`);
  const needsDecision = report.cycle.length > 0 || report.rows.some((r) => r.state === "conflict");
  process.exit(needsDecision ? 1 : 0);
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(2);
}
