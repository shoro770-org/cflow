import { defineConfig, devices } from "@playwright/test";

// Chrome only (D-094). Screenshots are compared against approved baselines in e2e/tests/*-snapshots.
// Without E2E_BASE_URL the suite starts its own stack (mock identity provider, throwaway database, the built app);
// with it, the specs run against an already running application (the production image, which has no mock provider).
const external = process.env["E2E_BASE_URL"];
const APP_URL = "http://localhost:4180";
const media = process.env["E2E_MEDIA"] === "on" ? "on" : "off";

export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  reporter: [["list"]],
  fullyParallel: false,
  workers: 1,
  retries: process.env["CI"] ? 1 : 0,
  use: {
    baseURL: external ?? APP_URL,
    locale: "he-IL",
    trace: "off",
    // Screenshots and videos for the owner's preview (ADR 0014); on only in the production-like job.
    screenshot: media,
    video: media,
  },
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.02 } },
  ...(external
    ? {}
    : {
        webServer: {
          command: "pnpm --filter @cflow/web build && pnpm exec tsx e2e/support/launch.ts",
          cwd: "..",
          url: `${APP_URL}/health`,
          reuseExistingServer: !process.env["CI"],
          timeout: 180_000,
        },
      }),
  projects: [
    // Each project sends its own client address so the sign-in throttling counts them separately.
    {
      name: "desktop",
      use: { browserName: "chromium", extraHTTPHeaders: { "x-forwarded-for": "10.1.0.1" } },
    },
    {
      name: "mobile",
      testMatch: /sign-in\.spec\.ts/,
      use: { ...devices["Pixel 7"], extraHTTPHeaders: { "x-forwarded-for": "10.1.0.2" } },
    },
  ],
});
