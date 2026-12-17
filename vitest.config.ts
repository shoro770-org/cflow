import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "apps/web/test/**/*.test.tsx",
      "packages/*/test/**/*.test.ts",
      "apps/*/test/**/*.test.ts",
      "scripts/test/**/*.test.ts",
    ],
    passWithNoTests: true,
  },
});
