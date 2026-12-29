import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.e2e.mjs",
  workers: 2,
  timeout: 45000,
  reporter: [["list"], ["json", { outputFile: "test-results/browser.json" }]],
  use: {
    baseURL: "http://127.0.0.1:3160",
    screenshot: "only-on-failure",
    viewport: { width: 1366, height: 768 },
  },
  projects: [
    {
      name: "Chrome",
      use: {
        browserName: "chromium",
        channel: "chrome",
        launchOptions: {
          args: [
            "--enable-unsafe-swiftshader",
            "--use-fake-device-for-media-stream",
            "--use-fake-ui-for-media-stream",
          ],
        },
      },
    },
    {
      name: "Firefox",
      testIgnore: /live\.e2e|cabinet\.e2e/,
      use: { browserName: "firefox" },
    },
    {
      name: "WebKit",
      testIgnore: /live\.e2e|cabinet\.e2e/,
      use: { browserName: "webkit" },
    },
  ],
  webServer: {
    command: "node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3160",
    url: "http://127.0.0.1:3160",
    env: { RADIO_DB: ":memory:", SARVAM_API_KEY: "" },
    reuseExistingServer: false,
  },
});
