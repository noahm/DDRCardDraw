import { defineConfig, devices } from "@playwright/test";

const APP_PORT = 8090;
/** has to match the PARTY_HOST that `yarn build:e2e` bakes into the app */
const PARTY_PORT = 1999;

export default defineConfig({
  testDir: ".",
  outputDir: "../test-results",
  fullyParallel: true,
  timeout: 20_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  reporter: process.env.CI
    ? [
        ["github"],
        ["html", { open: "never", outputFolder: "../playwright-report" }],
      ]
    : "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: `http://localhost:${APP_PORT}`,
    locale: "en-US",
    trace: "on-first-retry",
  },
  webServer: [
    {
      command: "node e2e/serve.mjs",
      cwd: "..",
      env: { PORT: String(APP_PORT) },
      url: `http://localhost:${APP_PORT}`,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `yarn wrangler dev --port ${PARTY_PORT}`,
      cwd: "..",
      env: { WRANGLER_SEND_METRICS: "false" },
      url: `http://localhost:${PARTY_PORT}/parties/main/health-check`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
