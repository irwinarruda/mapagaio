import { chromium } from "playwright/test";
import { type Scene, Scenes } from "~/client/mock/scenes";
import {
  expect,
  openHome,
  openScene,
  savePicture,
  test,
} from "~/tests/support/e2e";

for (const [name, scene] of Object.entries<Scene>(Scenes)) {
  test(name, async ({ page }) => {
    await openScene(page, scene.path, scene.waitFor);
    if (scene.hasVideo) {
      const cover = page.getByTestId("video-cover");
      await expect(cover).toHaveCSS("opacity", "0");
    }
    await page.evaluate(() => document.fonts.ready);
    if (scene.hasMap) await expect(page.locator("canvas")).toBeAttached();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1_500);
    await savePicture(page, name);
  });
}

test("lobby-hardcore", async ({ page }) => {
  await openScene(page, "/r/LOBBY", "Start match");
  const controls = page.getByRole("group", { name: "Video controls" });
  await controls.getByRole("button", { name: "Back and ahead 5 s" }).click();
  await controls.getByRole("button", { name: "Speed" }).click();
  await savePicture(page, "lobby-hardcore");
});

test("lobby-solo and home-back", async ({ page }) => {
  await openHome(page);
  await page.getByRole("button", { name: "Play solo" }).click();
  await expect(page.getByText("Solo match")).toBeVisible();
  await savePicture(page, "lobby-solo");
  await page.locator("header").getByText("Home").click();
  await expect(page.getByText("Your place is still there")).toBeVisible();
  await savePicture(page, "home-back");
});

test("round-volume", async ({ page, isMobile }) => {
  await openScene(page, "/r/ROUND", "Make a guess");
  await expect(page.getByTestId("video-cover")).toHaveCSS("opacity", "0");
  const sound = page.getByRole("button", { name: /^(Mute|Unmute)$/ });
  if (isMobile) await sound.tap();
  else await sound.hover();
  const slider = page.getByRole("slider", { name: "Volume" });
  await slider.fill("40");
  await savePicture(page, "round-volume");
});

test("no-webgl", async ({ baseURL }, { project }) => {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--disable-3d-apis"],
  });
  try {
    const { viewport, colorScheme } = project.use;
    const page = await browser.newPage({ baseURL, viewport, colorScheme });
    await openScene(page, "/", "It needs WebGL");
    await savePicture(page, "home-no-webgl");
    await page.goto("/r/ALONE");
    await page.getByRole("button", { name: "Make a guess" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await savePicture(page, "round-no-webgl");
  } finally {
    await browser.close();
  }
});
