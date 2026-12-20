// Usage: tsx scripts/cost/report.ts [--by task|role|model] [ledger.csv]
// Sums the usage ledger. Cost is shown in USD from integer nano-USD by string splitting (no float money).
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const byIdx = args.indexOf("--by");
const by = byIdx >= 0 ? (args.splice(byIdx, 2)[1] ?? "task") : "task";
const path = args[0] ?? "docs/operations/usage-ledger.csv";
const [header = "", ...lines] = readFileSync(path, "utf8").trim().split("\n");
const cols = header.split(",");
const idx = (name: string): number => cols.indexOf(name);
const keyCol = idx(by);
if (keyCol < 0) {
  process.stderr.write(`unknown column: ${by}\n`);
  process.exit(2);
}

const sums = new Map<string, { tokens: bigint; nano: bigint; unpriced: number }>();
for (const line of lines) {
  const c = line.split(",");
  const key = c[keyCol] ?? "";
  const s = sums.get(key) ?? { tokens: 0n, nano: 0n, unpriced: 0 };
  for (const name of ["input", "output", "cache_read", "cache_write"]) {
    s.tokens += BigInt(c[idx(name)] || "0");
  }
  const nano = c[idx("est_nano_usd")] ?? "";
  if (nano === "") s.unpriced += 1;
  else s.nano += BigInt(nano);
  sums.set(key, s);
}

const usd = (nano: bigint): string => {
  const cents = nano / 10_000_000n;
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
};
process.stdout.write(`${by}\ttokens\test_usd\tunpriced_lines\n`);
for (const [key, s] of sums) {
  process.stdout.write(`${key}\t${s.tokens}\t${usd(s.nano)}\t${s.unpriced}\n`);
}
