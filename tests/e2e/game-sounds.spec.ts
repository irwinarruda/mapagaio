import type { Page } from "playwright/test";
import { dropTiles, expect, guess, openHome, test } from "~/tests/support/e2e";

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
  await page.getByRole("button", { name: "Play solo" }).click();
  await page.getByLabel("Time per round").click();
  await page.getByRole("option", { name: "15 s" }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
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
