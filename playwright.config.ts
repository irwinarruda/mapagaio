import { defineConfig } from "playwright/test";

const MockUrl = "http://localhost:3310";
const StackUrl = "http://localhost:3311";
const isCi = Boolean(process.env.CI);

const Desktop = {
  viewport: { width: 1440, height: 900 },
  colorScheme: "light",
} as const;
const Phone = {
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  colorScheme: "dark",
} as const;

const OnTheMock = /(solo-match|game-sounds|sound|map|layout)\.spec\.ts/;
const Pictures = /pictures\.spec\.ts/;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  workers: isCi ? 2 : 6,
  timeout: 60_000,
  // The mock keeps the game's own waits, and a friend takes seconds to guess.
  expect: { timeout: 15_000 },
  reporter: "list",
  use: {
    baseURL: MockUrl,
    // Already on the machines that run this, so there is no browser to download.
    channel: "chrome",
    launchOptions: {
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", testMatch: OnTheMock, use: Desktop },
    { name: "phone", testMatch: OnTheMock, use: Phone },
    {
      name: "stack",
      testMatch: /stack\.spec\.ts/,
      use: { ...Desktop, baseURL: StackUrl },
    },
    // Only `bun run screens` asks for these: they save pictures and check little.
    { name: "desktop-pictures", testMatch: Pictures, use: Desktop },
    { name: "phone-pictures", testMatch: Pictures, use: Phone },
  ],
  // Their own ports, so a test never talks to the server of someone at work.
  webServer: [
    { command: "bun run dev:mock:test", url: MockUrl, timeout: 120_000 },
    {
      command: "bun run dev --port 3311 --strictPort",
      url: StackUrl,
      // Whoever runs this may have the real token in their environment.
      env: { POSTHOG_TOKEN: "" },
      timeout: 120_000,
    },
  ],
});
