import js from "@eslint/js";
import tseslint from "typescript-eslint";
import globals from "globals";

export default tseslint.config(
  { ignores: ["**/dist/**", "**/node_modules/**", "docs/**", "**/coverage/**"] },
  { languageOptions: { globals: globals.node } },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      // ADR 0012: logging only through the allow-list logger.
      "no-console": "error",
      // ADR 0012: no `any` without a comment explaining why.
      "@typescript-eslint/no-explicit-any": "error",
      // ADR 0012: no default exports for domain code.
      "no-restricted-exports": ["error", { restrictDefaultExports: { direct: true } }],
    },
  },
  {
    // ADR 0012 dependency direction: domain and contracts import nothing from apps; web never imports server.
    files: ["packages/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: ["@cflow/server", "@cflow/web", "**/apps/**"] },
      ],
    },
  },
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { patterns: ["@cflow/server", "**/apps/server/**"] }],
    },
  },
  {
    // ADR 0015: no rounding or floating-point on money (chart positioning is the only exception).
    files: ["**/*.{ts,tsx}"],
    ignores: ["apps/web/src/charts/**"],
    rules: {
      "no-restricted-properties": [
        "error",
        ...["round", "ceil", "floor", "trunc", "fround"].map((property) => ({
          object: "Math",
          property,
          message: "No rounding on money (ADR 0015).",
        })),
        { property: "toFixed", message: "No toFixed on money (ADR 0015)." },
      ],
      "no-restricted-globals": [
        "error",
        { name: "parseFloat", message: "No floats on money (ADR 0015)." },
      ],
    },
  },
  {
    // Config files may default-export by tool convention.
    files: ["*.config.{js,ts,mjs}", "**/*.config.{js,ts,mjs}"],
    rules: { "no-restricted-exports": "off" },
  },
);
