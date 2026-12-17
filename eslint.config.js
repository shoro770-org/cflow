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
    // Config files may default-export by tool convention.
    files: ["*.config.{js,ts,mjs}", "**/*.config.{js,ts,mjs}"],
    rules: { "no-restricted-exports": "off" },
  },
);
