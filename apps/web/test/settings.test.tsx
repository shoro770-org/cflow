import { describe, expect, it } from "vitest";
import { resolveDirection } from "../src/i18n/index.js";

// The pure rule behind the direction setting; the stored value and its persistence are TC-MGT-004 (server).
describe("direction setting", () => {
  it.each([
    ["he", "auto", "rtl"],
    ["he", "ltr", "ltr"],
    ["he", "rtl", "rtl"],
    ["en", "auto", "ltr"],
    ["en", "rtl", "rtl"],
  ] as const)(
    "TC-SET-003 FR-SET-02#1 language %s with direction %s is %s",
    (language, setting, expected) => {
      expect(resolveDirection(language, setting)).toBe(expected);
    },
  );
});
