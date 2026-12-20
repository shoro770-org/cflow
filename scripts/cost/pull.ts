// Usage: tsx scripts/cost/pull.ts [--role coordinator] [--quiet-minutes 30] [--dry-run]
// Env: GRAFANA_PROM_URL (e.g. https://prometheus-...grafana.net/api/prom), GRAFANA_PROM_USER, GRAFANA_READ_TOKEN.
// Pulls cumulative token counters per cloud session, labels each session with the task found in its commits'
// Claude-Session trailer, and appends new lines to docs/operations/usage-ledger.csv. No LLM involved.
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import {
  DEFAULT_CONFIG,
  buildQueries,
  ledgerSessions,
  samplesToRows,
  taskBySession,
  toLedgerLines,
  type Sample,
} from "./pull-lib.js";
import type { PriceTable } from "./lib.js";

const args = process.argv.slice(2);
const opt = (name: string, dflt: string): string => {
  const i = args.indexOf(name);
  return i >= 0 ? (args[i + 1] ?? dflt) : dflt;
};
const dryRun = args.includes("--dry-run");
const role = opt("--role", "other");
const quietSeconds = Number(opt("--quiet-minutes", "30")) * 60;

const base = process.env["GRAFANA_PROM_URL"];
const user = process.env["GRAFANA_PROM_USER"];
const token = process.env["GRAFANA_READ_TOKEN"];
if (!base || !user || !token) {
  process.stderr.write("Set GRAFANA_PROM_URL, GRAFANA_PROM_USER and GRAFANA_READ_TOKEN.\n");
  process.exit(2);
}
const auth = `Basic ${Buffer.from(`${user}:${token}`).toString("base64")}`;

const query = async (q: string): Promise<Sample[]> => {
  const res = await fetch(`${base}/api/v1/query?query=${encodeURIComponent(q)}`, {
    headers: { Authorization: auth },
  });
  if (!res.ok) throw new Error(`query failed: HTTP ${res.status}`);
  const body = (await res.json()) as { status: string; data: { result: Sample[] } };
  if (body.status !== "success") throw new Error("query failed: " + body.status);
  return body.data.result;
};

const ledgerPath = "docs/operations/usage-ledger.csv";
const queries = buildQueries(DEFAULT_CONFIG);
const [values, seen] = await Promise.all([query(queries.value), query(queries.seen)]);
const gitLog = execFileSync("git", ["log", "--all", "--format=%s%n%n%b%x1e"], {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});
const prices = (
  JSON.parse(readFileSync("scripts/cost/prices.json", "utf8")) as { models: PriceTable }
).models;
const lines = toLedgerLines(samplesToRows(values, seen, DEFAULT_CONFIG), {
  nowEpoch: Date.now() / 1000,
  quietSeconds,
  prices,
  known: ledgerSessions(readFileSync(ledgerPath, "utf8")),
  tasks: taskBySession(gitLog),
  role,
});
if (!dryRun && lines.length > 0) appendFileSync(ledgerPath, `${lines.join("\n")}\n`);
process.stdout.write(
  `${lines.length} new line(s)${dryRun ? " (dry run)" : ""}\n${lines.join("\n")}\n`,
);
