// Usage: tsx scripts/cost/cli.ts --task <T-id|PR#> --role <role> [--prices file.json] <transcript.jsonl|dir>...
// Prints ledger CSV lines to stdout; append them to docs/operations/usage-ledger.csv.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { LEDGER_HEADER, summarizeTranscripts, toLedgerLine, type PriceTable } from "./lib.js";

const args = process.argv.slice(2);
const opt = (name: string): string | undefined => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const task = opt("--task");
const role = opt("--role");
const pricesPath = opt("--prices");
const header = args.includes("--header");
if (header) args.splice(args.indexOf("--header"), 1);
if (!task || !role || args.length === 0) {
  process.stderr.write(
    "usage: --task <id> --role <role> [--prices file] [--header] <jsonl|dir>...\n",
  );
  process.exit(2);
}

const files: string[] = [];
const walk = (p: string): void => {
  if (statSync(p).isDirectory()) for (const e of readdirSync(p)) walk(join(p, e));
  else if (p.endsWith(".jsonl")) files.push(p);
};
args.forEach(walk);

const prices: PriceTable = pricesPath
  ? (JSON.parse(readFileSync(pricesPath, "utf8")) as { models: PriceTable }).models
  : {};
const rows = summarizeTranscripts(files.map((f) => readFileSync(f, "utf8")));
if (header) process.stdout.write(`${LEDGER_HEADER}\n`);
for (const r of rows) process.stdout.write(`${toLedgerLine(r, { task, role }, prices)}\n`);
