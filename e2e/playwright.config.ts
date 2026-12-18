import { defineConfig } from "@playwright/test";

// Chrome only (D-094). Screenshots are compared against approved baselines in e2e/tests/*-snapshots.
export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  reporter: [["list"]],
  fullyParallel: true,
  retries: process.env["CI"] ? 1 : 0,
  use: {
    baseURL: process.env["E2E_BASE_URL"] ?? "http://localhost:4173",
    locale: "he-IL",
    trace: "off",
    // Screenshots and videos for the owner's preview (ADR 0014); on only in the production-like job.
    screenshot: process.env["E2E_MEDIA"] === "on" ? "on" : "off",
    video: process.env["E2E_MEDIA"] === "on" ? "on" : "off",
  },
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.02 } },
  // Against the production image (E2E_BASE_URL) no dev server is started.
  webServer: process.env["E2E_BASE_URL"]
    ? undefined
    : {
        command: "pnpm --filter @cflow/web exec vite --port 4173 --strictPort",
        url: "http://localhost:4173/login",
        reuseExistingServer: !process.env["CI"],
        timeout: 60_000,
      },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
