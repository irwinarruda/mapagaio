import type { Page } from "playwright/test";
import {
  dropTiles,
  expect,
  guess,
  openHome,
  openScene,
  test,
} from "~/tests/support/e2e";

const CountdownTones = 9;

type Heard = { contexts: AudioContext[]; tones: number[] };
declare global {
  interface Window {
    heard: Heard;
  }
}

function listen(page: Page) {
  return page.addInitScript(() => {
    const heard: Heard = { contexts: [], tones: [] };
    window.heard = heard;
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        heard.contexts.push(this);
      }
    };
    const { start } = OscillatorNode.prototype;
    OscillatorNode.prototype.start = function play(when) {
      heard.tones.push(when ?? 0);
      start.call(this, when);
    };
  });
}

async function startSolo(page: Page, seconds: string) {
  await page.getByRole("button", { name: "Play solo" }).click();
  await page.getByLabel("Time per round").click();
  await page.getByRole("option", { name: seconds }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
}

function readHeard(page: Page) {
  return page.evaluate(() => ({
    states: window.heard.contexts.map(({ state }) => state),
    tones: window.heard.tones.length,
  }));
}

test("a match opens with a chime, and its last seconds tick until the pin is confirmed", async ({
  page,
}) => {
  await listen(page);
  await dropTiles(page);
  await openHome(page);
  expect(await readHeard(page)).toEqual({ states: [], tones: 0 });
  await startSolo(page, "15 s");
  await expect
    .poll(async () => (await readHeard(page)).tones)
    .toBeGreaterThan(50);
  const { states, tones: chime } = await readHeard(page);
  expect(states).toEqual(["running"]);
  await expect
    .poll(async () => (await readHeard(page)).tones)
    .toBeGreaterThan(chime + 8);
  await guess(page);
  const { tones: confirmed } = await readHeard(page);
  await page.waitForTimeout(1_500);
  expect((await readHeard(page)).tones).toBe(confirmed);
});

test("the second round counts down while the video is muted, and the effects switch silences the third", async ({
  page,
}) => {
  await listen(page);
  await dropTiles(page);
  await openHome(page);
  await startSolo(page, "2 min");
  const video = page.frameLocator("iframe").locator("body");
  const next = page.getByRole("button", { name: "Next round" });
  await guess(page);
  const { tones: chime } = await readHeard(page);
  await next.click();
  await expect(video).toContainText("muted");
  await expect
    .poll(async () => (await readHeard(page)).tones)
    .toBe(chime + CountdownTones);
  await expect(video).toContainText("volume 100");
  const effects = page.getByRole("switch", { name: "Sound effects" });
  await effects.focus();
  await page.keyboard.press("Space");
  await expect(effects).not.toBeChecked();
  await guess(page);
  await next.click();
  await expect(page.getByTestId("video-cover")).toHaveCSS("opacity", "0");
  await expect(video).toContainText("volume 100");
  expect((await readHeard(page)).tones).toBe(chime + CountdownTones);
  await openScene(page, "/r/ALONE", "Make a guess");
  await expect(effects).not.toBeChecked();
});
