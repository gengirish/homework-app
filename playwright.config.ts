import { defineConfig, devices } from "@playwright/test";

// Not 3000: another local project may already be serving there. E2E_PORT picks another free port.
const port = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // In CI: notes on the pull request at each failing line, progress in the log, and a report to download.
  reporter: process.env.CI ? [["github"], ["list"], ["html", { open: "never" }]] : "list",
  // Signing in hashes a password, which is slow when this machine is short of memory.
  timeout: 90_000,
  // Four workers at once left pages stuck loading on this shared machine (B.9 full check); two pass.
  workers: process.env.CI ? undefined : 2,
  expect: { timeout: 15_000 },
  use: { baseURL, timezoneId: "Asia/Kolkata", locale: "en-IN", trace: "on-first-retry", screenshot: "only-on-failure" },
  projects: [
    { name: "phone", use: { ...devices["Pixel 5"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: `pnpm start --port ${port}`,
    url: `${baseURL}/favicon.ico`,
    reuseExistingServer: false,
  },
});
