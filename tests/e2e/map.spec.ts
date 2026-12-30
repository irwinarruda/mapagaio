import { chromium } from "playwright/test";
import {
  dropPin,
  dropTiles,
  expect,
  findPin,
  openScene,
  test,
  watchFaults,
} from "~/tests/support/e2e";

test.beforeEach(({ page }) => dropTiles(page));

test("a pin lands where the map is touched, and moves", async ({ page }) => {
  await openScene(page, "/r/ALONE", "Make a guess");
  await expect(page.getByTestId("match-map")).toHaveCSS("opacity", "1");
  await dropPin(page);
  const pin = findPin(page);
  const first = await pin.boundingBox();
  await page.locator("canvas").click({ position: { x: 90, y: 420 } });
  await expect.poll(() => pin.boundingBox()).not.toEqual(first);
});

test("tapping where the map is about to be does not close it", async ({
  page,
}) => {
  await openScene(page, "/r/ALONE", "Make a guess");
  await page.getByRole("button", { name: "Make a guess" }).click();
  await page.mouse.click(180, 300);
  await page.waitForTimeout(500);
  await expect(page.getByTestId("match-map")).toHaveAttribute(
    "data-mode",
    "open",
  );
});

test("a browser that cannot draw maps says so, and the match goes on", async ({
  baseURL,
}, { project }) => {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--disable-3d-apis"],
  });
  try {
    const { viewport, colorScheme } = project.use;
    const page = await browser.newPage({ viewport, colorScheme });
    const faults = await watchFaults(page);
    await page.goto(baseURL ?? "");
    await expect(page.getByRole("alert")).toContainText("It needs WebGL");
    await page.goto(`${baseURL}/r/ALONE`);
    await page.getByRole("button", { name: "Make a guess" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    expect(faults).toEqual([]);
  } finally {
    await browser.close();
  }
});
