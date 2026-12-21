import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.CONSUMER_PORT);

export default defineConfig({
  testDir: ".",
  // One browser, one worker: the harness runs beside a dev machine's other work.
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  outputDir: `${process.env.CONSUMER_RESULTS}/playwright-${process.env.CONSUMER_HOST}`,
  use: {
    baseURL: `http://localhost:${port}`,
    viewport: { width: 1440, height: 1000 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 } } }],
  webServer: {
    command: process.env.CONSUMER_SERVE!,
    cwd: process.env.CONSUMER_DIR,
    port,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
