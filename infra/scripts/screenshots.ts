import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { type Browser, chromium, type Page } from "playwright";

const origin = process.env.PINO_URL ?? "http://127.0.0.1:3000";
const output = process.env.SCREENSHOTS ?? "docs/screenshots";
const colorScheme = process.env.THEME === "dark" ? "dark" : "light";
const debugPort = 9334;
const chromeFlags = [
  "--no-first-run",
  "--no-default-browser-check",
  "--autoplay-policy=no-user-gesture-required",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--disable-background-timer-throttling",
  "--disable-renderer-backgrounding",
  "--disable-backgrounding-occluded-windows",
  "--window-size=1440,960",
];

function save(page: Page, name: string, isFullPage = false) {
  return page.screenshot({
    path: path.join(output, `${name}.png`),
    fullPage: isFullPage,
  });
}

async function isVideoShowing(page: Page) {
  const cover = page.getByTestId("video-cover");
  return cover.evaluate((element) => getComputedStyle(element).opacity === "0");
}

async function connect() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      return await chromium.connectOverCDP(`http://127.0.0.1:${debugPort}`);
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  throw new Error("Chrome did not open.");
}

async function shoot(browser: Browser) {
  const desktop = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "pt-BR",
    colorScheme,
  });
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale: "en-US",
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    colorScheme,
  });
  for (const context of [desktop, phone]) context.setDefaultTimeout(12_000);
  const host = await desktop.newPage();
  const guest = await phone.newPage();
  for (const page of [host, guest]) {
    page.on("pageerror", ({ message }) => console.log("page error:", message));
  }

  await Promise.all([host.goto(origin), guest.goto(origin)]);
  await host.waitForTimeout(3_000);
  await save(host, "home-desktop");
  await save(guest, "home-mobile");

  await host.getByLabel("Seu nome").fill("Irene");
  await host.getByRole("button", { name: "Criar uma sala" }).click();
  await host.waitForURL(/\/r\//);
  const code = new URL(host.url()).pathname.split("/").at(-1) ?? "";
  await guest.goto(`${origin}/r/${code}`);
  await guest.getByLabel("Your name").fill("Tom");
  await save(guest, "join-mobile");
  await guest.getByRole("button", { name: "Join the room" }).click();
  await guest.getByPlaceholder("Say something").fill("Hi! Ready when you are");
  await guest.keyboard.press("Enter");
  await host.getByPlaceholder("Diga alguma coisa").fill("Bora! 2 rodadas");
  await host.keyboard.press("Enter");
  await host.getByLabel("Rodadas").click();
  await host.getByRole("option", { name: "2", exact: true }).click();
  await host.waitForTimeout(600);
  await save(host, "lobby-desktop");
  await save(guest, "lobby-mobile", true);

  await host.getByRole("button", { name: "Começar partida" }).click();
  await host.waitForTimeout(800);
  await save(host, "loading-desktop");
  await host.getByRole("button", { name: "Dar um palpite" }).waitFor();
  await host.waitForTimeout(2_000);
  await save(host, "round-desktop");
  await save(guest, "round-mobile");
  console.log(
    `video on screen: desktop ${await isVideoShowing(host)}, phone ${await isVideoShowing(guest)}`,
  );

  await host.getByRole("button", { name: "Dar um palpite" }).click();
  await host.waitForTimeout(500);
  await host.mouse.click(520, 500);
  await host.waitForTimeout(500);
  await save(host, "map-open-desktop");
  await guest.getByRole("button", { name: "Make a guess" }).click();
  await guest.waitForTimeout(500);
  await guest.touchscreen.tap(180, 470);
  await guest.waitForTimeout(500);
  await save(guest, "map-open-mobile");
  await host.getByRole("button", { name: "Confirmar palpite" }).click();
  await host.waitForTimeout(700);
  await save(host, "confirmed-desktop");
  await guest.getByRole("button", { name: "Confirm guess" }).click();
  await host.waitForTimeout(3_000);
  await save(host, "reveal-desktop");
  await save(guest, "reveal-mobile");

  await host.getByRole("button", { name: "Próxima rodada" }).click();
  await host.getByRole("button", { name: "Dar um palpite" }).click();
  await host.waitForTimeout(500);
  await host.mouse.click(420, 520);
  await host.getByRole("button", { name: "Confirmar palpite" }).click();
  await guest.getByRole("button", { name: "Make a guess" }).click();
  await guest.waitForTimeout(500);
  await guest.touchscreen.tap(250, 500);
  await guest.getByRole("button", { name: "Confirm guess" }).click();
  await host.getByRole("button", { name: "Ver o resultado" }).click();
  await host.waitForTimeout(2_000);
  await save(host, "final-desktop");
  await save(guest, "final-mobile", true);
}

mkdirSync(output, { recursive: true });
const profile = mkdtempSync(path.join(tmpdir(), "pino-chrome-"));
const chrome = spawn(
  "google-chrome",
  [
    ...chromeFlags,
    `--user-data-dir=${profile}`,
    `--remote-debugging-port=${debugPort}`,
    "about:blank",
  ],
  { stdio: "ignore" },
);
try {
  await shoot(await connect());
} finally {
  chrome.kill();
  await new Promise((resolve) => setTimeout(resolve, 500));
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
process.exit();
