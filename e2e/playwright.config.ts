import { defineConfig } from "@playwright/test";

// Chrome only (D-094). Screenshots are compared against approved baselines in e2e/tests/*-snapshots.
export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  reporter: [["list"]],
  fullyParallel: true,
  retries: process.env["CI"] ? 1 : 0,
  use: { baseURL: "http://localhost:4173", locale: "he-IL", trace: "off" },
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.02 } },
  webServer: {
    command: "pnpm --filter @cflow/web exec vite --port 4173 --strictPort",
    url: "http://localhost:4173/login",
    reuseExistingServer: !process.env["CI"],
    timeout: 60_000,
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
