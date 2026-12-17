import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  decimalStringToMinor,
  formatMinor,
  minorToDecimalString,
  parseAmountText,
  sumMinor,
  toMinor,
  type Minor,
} from "../src/index.js";

// Independent oracle: schoolbook addition on decimal strings, no BigInt, no Number arithmetic on money.
function oracleSum(values: readonly string[]): string {
  const split = (text: string) => {
    const negative = text.startsWith("-");
    const [whole = "0", fraction = "00"] = text.replace("-", "").split(".");
    return { negative, digits: whole + fraction };
  };
  const add = (a: string, b: string) => {
    let carry = 0;
    let out = "";
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const sum = Number(a[a.length - 1 - i] ?? 0) + Number(b[b.length - 1 - i] ?? 0) + carry;
      out = String(sum % 10) + out;
      carry = sum >= 10 ? 1 : 0;
    }
    return carry ? `1${out}` : out;
  };
  const sub = (a: string, b: string) => {
    let borrow = 0;
    let out = "";
    for (let i = 0; i < a.length; i++) {
      let diff = Number(a[a.length - 1 - i]) - Number(b[b.length - 1 - i] ?? 0) - borrow;
      borrow = diff < 0 ? 1 : 0;
      if (diff < 0) diff += 10;
      out = String(diff) + out;
    }
    return out;
  };
  const compare = (a: string, b: string) => {
    const x = a.replace(/^0+/, "").padStart(Math.max(a.length, b.length), "0");
    const y = b.replace(/^0+/, "").padStart(Math.max(a.length, b.length), "0");
    return x === y ? 0 : x > y ? 1 : -1;
  };
  let pos = "0";
  let neg = "0";
  for (const value of values) {
    const { negative, digits } = split(value);
    if (negative) neg = add(neg, digits);
    else pos = add(pos, digits);
  }
  const negativeResult = compare(neg, pos) > 0;
  const big = negativeResult ? neg : pos;
  const small = negativeResult ? pos : neg;
  const digits = sub(big.padStart(Math.max(big.length, small.length), "0"), small)
    .replace(/^0+/, "")
    .padStart(3, "0");
  const text = `${digits.slice(0, -2)}.${digits.slice(-2)}`;
  return negativeResult && text !== "0.00" ? `-${text}` : text;
}

function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state;
  };
}

describe("exact money", () => {
  it("TC-MONEY-001 NFR-MONEY-01#1 exact decimal arithmetic, no floating point", () => {
    // (1) property: random 2-decimal amounts, any summation order, digit-for-digit equal to the oracle.
    const next = seededRandom(20261217);
    const amounts: Minor[] = [];
    for (let i = 0; i < 5000; i++) {
      const cents = (next() % 2_000_000_00) - 1_000_000_00;
      amounts.push(toMinor(BigInt(cents)));
    }
    const oracle = oracleSum(amounts.map(minorToDecimalString));
    expect(minorToDecimalString(sumMinor(amounts))).toBe(oracle);
    expect(minorToDecimalString(sumMinor([...amounts].reverse()))).toBe(oracle);
    const shuffled = [...amounts];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = next() % (i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j] as Minor, shuffled[i] as Minor];
    }
    expect(minorToDecimalString(sumMinor(shuffled))).toBe(oracle);
    // The classic binary floating-point trap stays exact.
    expect(minorToDecimalString(sumMinor([toMinor(10n), toMinor(20n)]))).toBe("0.30");

    // (3) money travels as decimal strings and reads back exactly (the API contract builds on this codec).
    for (const text of ["0.00", "1234.50", "-0.05", "9007199254740993.01"]) {
      expect(minorToDecimalString(decimalStringToMinor(text))).toBe(text);
    }
    expect(() => decimalStringToMinor("12.5")).toThrow();
    expect(formatMinor(toMinor(160000n))).toBe("1,600.00");

    // (2) static check: the guard passes on the real sources and fails on rounding and float casts.
    execFileSync("node", ["scripts/check-money-guard.mjs"], { stdio: "pipe" });
    const dir = mkdtempSync(join(tmpdir(), "money-guard-"));
    writeFileSync(join(dir, "bad.sql"), "select round(amount) from t;\n");
    writeFileSync(join(dir, "bad.ts"), "export const x = (1.5).toFixed(1);\n");
    const bad = spawnSync("node", ["scripts/check-money-guard.mjs", dir], { encoding: "utf8" });
    expect(bad.status).toBe(1);
    expect(bad.stderr).toContain("bad.sql:1");
    expect(bad.stderr).toContain("bad.ts:1");
  });

  it("TC-MONEY-002 NFR-MONEY-01#2 amounts from provider files are taken exactly as written", () => {
    // Rows from the case and the imp-precision fixture: text -> exact stored value.
    const accepted: [string, string][] = [
      ["1,234.50", "1234.50"],
      ["12.350", "12.35"],
      ["420.5", "420.50"],
      ["12.30", "12.30"],
      ["1,234.5", "1234.50"],
    ];
    for (const [text, expected] of accepted) {
      const result = parseAmountText(text);
      expect(result.ok).toBe(true);
      if (result.ok) expect(minorToDecimalString(result.value)).toBe(expected);
    }
    // A third significant decimal is rejected as amount_precision, never rounded (TC-IMP-030).
    expect(parseAmountText("12.345")).toEqual({ ok: false, reason: "amount_precision" });
    expect(parseAmountText("abc")).toEqual({ ok: false, reason: "amount_not_a_number" });
  });
});
