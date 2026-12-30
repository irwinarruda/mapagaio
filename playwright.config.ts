import { defineConfig } from "playwright/test";

const mock = "http://localhost:3310";
const stack = "http://localhost:3311";
const isCi = Boolean(process.env.CI);

const desktop = {
  viewport: { width: 1440, height: 900 },
  colorScheme: "light",
} as const;
const phone = {
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  colorScheme: "dark",
} as const;

const onTheMock = /(solo-match|map|layout)\.spec\.ts/;
const pictures = /pictures\.spec\.ts/;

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
    baseURL: mock,
    // Already on the machines that run this, so there is no browser to download.
    channel: "chrome",
    launchOptions: {
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", testMatch: onTheMock, use: desktop },
    { name: "phone", testMatch: onTheMock, use: phone },
    {
      name: "stack",
      testMatch: /stack\.spec\.ts/,
      use: { ...desktop, baseURL: stack },
    },
    // Only `bun run screens` asks for these: they save pictures and check little.
    { name: "desktop-pictures", testMatch: pictures, use: desktop },
    { name: "phone-pictures", testMatch: pictures, use: phone },
  ],
  // Their own ports, so a test never talks to the server of someone at work.
  webServer: [
    { command: "bun run dev:mock:test", url: mock, timeout: 120_000 },
    {
      command: "bun run dev --port 3311 --strictPort",
      url: stack,
      timeout: 120_000,
    },
  ],
});
