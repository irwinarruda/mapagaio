import type { Page } from "playwright/test";
import { dropTiles, expect, openScene, test } from "~/tests/support/e2e";

test.beforeEach(({ page }) => dropTiles(page));

type Point = { x: number; y: number };

function findSound(page: Page) {
  return {
    button: page.getByRole("button", { name: /^(Mute|Unmute)$/ }),
    panel: page.getByTestId("volume"),
    effects: page.getByRole("switch", { name: "Sound effects" }),
    slider: page.getByRole("slider", { name: "Volume" }),
    video: page.frameLocator("iframe").locator("body"),
  };
}

async function openRound(page: Page, path = "/r/ALONE") {
  await openScene(page, path, "Make a guess");
  await expect(page.getByTestId("video-cover")).toHaveCSS("opacity", "0");
}

/** Playwright's own questions count as a person's tap, so the page is told only of real ones. */
function refuseSoundUntilTap(page: Page) {
  return page.addInitScript(() => {
    const userActivation = { hasBeenActive: false, isActive: false };
    Object.defineProperty(navigator, "userActivation", {
      value: userActivation,
    });
    for (const tap of ["click", "touchend", "keydown"]) {
      window.addEventListener(
        tap,
        () => {
          userActivation.hasBeenActive = true;
        },
        { capture: true },
      );
    }
  });
}

async function dragFinger(page: Page, from: Point, to: Point) {
  const browser = await page.context().newCDPSession(page);
  for (const [type, touchPoints] of [
    ["touchStart", [from]],
    ["touchMove", [to]],
    ["touchEnd", []],
  ] as const) {
    await browser.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: [...touchPoints],
    });
  }
}

test("a mouse finds the volume over the sound button, and gives the keys back", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "A phone has no mouse");
  await openRound(page);
  const { button, effects, panel, slider, video } = findSound(page);
  await expect(panel).toHaveCSS("opacity", "0");
  await button.hover();
  await expect(panel).toHaveCSS("opacity", "1");
  const box = await slider.boundingBox();
  if (!box) throw new Error("The slider is not there");
  await slider.click({ position: { x: box.width / 4, y: box.height / 2 } });
  await expect(video).toContainText(/volume (1\d|2\d|3\d)$/);
  await expect(panel).toHaveCSS("opacity", "1");
  await effects.click();
  await expect(effects).not.toBeChecked();
  await expect(video).toContainText(/volume (1\d|2\d|3\d)$/);
  await page.keyboard.press("m");
  await expect(
    page.locator("[data-testid=match-map][data-mode=open]"),
  ).toBeVisible();
  await page.mouse.move(400, 500);
  await expect(panel).toHaveCSS("opacity", "0");
  await button.click();
  await expect(video).toContainText("muted");
});

test("a finger opens the volume without muting, mutes with a second tap, and closes it elsewhere", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "A computer has no finger");
  await openRound(page);
  const { button, effects, panel, slider, video } = findSound(page);
  await expect(video).toContainText("volume 100");
  await expect(panel).toHaveCSS("opacity", "0");
  await button.tap();
  await expect(panel).toHaveCSS("opacity", "1");
  await expect(slider).toBeInViewport({ ratio: 1 });
  await expect(video).toContainText("volume 100");
  const box = await slider.boundingBox();
  if (!box) throw new Error("The slider is not there");
  expect(box.x).toBeGreaterThanOrEqual(12);
  await slider.tap({ position: { x: box.width / 4, y: box.height / 2 } });
  await expect(video).toContainText(/volume (1\d|2\d|3\d)$/);
  await expect(panel).toHaveCSS("opacity", "1");
  await effects.tap();
  await expect(effects).not.toBeChecked();
  await expect(panel).toHaveCSS("opacity", "1");
  await expect(video).toContainText(/volume (1\d|2\d|3\d)$/);
  await button.tap();
  await expect(video).toContainText("muted");
  await expect(panel).toHaveCSS("opacity", "1");
  await page.touchscreen.tap(195, 400);
  await expect(panel).toHaveCSS("opacity", "0");
  await button.tap();
  await expect(panel).toHaveCSS("opacity", "1");
  await expect(video).toContainText(/volume (1\d|2\d|3\d)$/);
});

test("the volume is within reach of the keyboard", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "A phone has no keyboard");
  await openScene(page, "/r/ALONE", "Make a guess");
  await expect(page.getByTestId("video-cover")).toHaveCSS("opacity", "0");
  const slider = page.getByRole("slider", { name: "Volume" });
  await expect(async () => {
    await page.keyboard.press("Tab");
    await expect(slider).toBeFocused({ timeout: 300 });
  }).toPass();
  await expect(page.getByTestId("volume")).toHaveCSS("opacity", "1");
  await page.keyboard.press("ArrowLeft");
  await expect(slider).toHaveValue("99");
  await expect(page.frameLocator("iframe").locator("body")).toContainText(
    "volume 99",
  );
});

test("the volume and the mute are kept for the next games", async ({
  page,
}) => {
  await openRound(page);
  await findSound(page).slider.fill("40");
  await expect(findSound(page).video).toContainText("volume 40");
  await openRound(page, "/r/ROUND");
  await expect(findSound(page).video).toContainText("volume 40");
  await page.getByRole("button", { name: "Mute" }).click();
  await openRound(page);
  await expect(findSound(page).video).toContainText("muted");
  await expect(page.getByRole("button", { name: "Unmute" })).toBeVisible();
  await page.getByRole("button", { name: "Unmute" }).click();
  await expect(findSound(page).video).toContainText("volume 40");
});

test("a browser that refuses the sound plays on, and the first tap turns it on", async ({
  page,
  isMobile,
}) => {
  await refuseSoundUntilTap(page);
  await openRound(page);
  const { video } = findSound(page);
  await expect(page.getByRole("button", { name: "Unmute" })).toBeVisible();
  await expect(video).toContainText("muted");
  if (isMobile) await page.touchscreen.tap(195, 400);
  else await page.mouse.click(700, 400);
  await expect(video).toContainText("volume 100");
  await expect(page.getByRole("button", { name: "Mute" })).toBeVisible();
  await expect(page.getByTestId("video-cover")).toHaveCSS("opacity", "0");
});

test("a finger on the button of a refused sound turns it on and opens the volume", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "A computer has no finger");
  await refuseSoundUntilTap(page);
  await openRound(page);
  const { button, panel, video } = findSound(page);
  await expect(page.getByRole("button", { name: "Unmute" })).toBeVisible();
  await button.tap();
  await expect(panel).toHaveCSS("opacity", "1");
  await expect(video).toContainText("volume 100");
});

test("a finger that drags neither asks for the sound nor presses the button it left", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "A computer has no finger");
  await refuseSoundUntilTap(page);
  await openRound(page);
  const { button, panel, video } = findSound(page);
  await expect(page.getByRole("button", { name: "Unmute" })).toBeVisible();
  await dragFinger(page, { x: 195, y: 400 }, { x: 95, y: 400 });
  const box = await button.boundingBox();
  if (!box) throw new Error("The button is not there");
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await dragFinger(page, middle, { x: 195, y: 400 });
  await page.waitForTimeout(500);
  await expect(video).toContainText("muted");
  await expect(panel).toHaveCSS("opacity", "0");
  await page.touchscreen.tap(195, 400);
  await expect(video).toContainText("volume 100");
});

test("keys with no power leave a refused sound, and a click on the slider brings it back", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "A phone has no keyboard");
  await refuseSoundUntilTap(page);
  await openRound(page);
  const { button, slider, video } = findSound(page);
  await expect(page.getByRole("button", { name: "Unmute" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Shift");
  await page.waitForTimeout(500);
  await expect(video).toContainText("muted");
  await button.hover();
  const box = await slider.boundingBox();
  if (!box) throw new Error("The slider is not there");
  await slider.click({ position: { x: box.width - 6, y: box.height / 2 } });
  await expect(video).toContainText("volume 100");
});

test("the volume covers the controls of the video on a phone held sideways", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "A computer has room for both");
  await page.setViewportSize({ width: 667, height: 375 });
  await openRound(page);
  const { button, panel } = findSound(page);
  await button.tap();
  await expect(panel).toHaveCSS("opacity", "1");
  const over = await panel.boundingBox();
  const under = await page
    .getByRole("button", { name: "Back 5 seconds" })
    .boundingBox();
  if (!(over && under)) throw new Error("The controls are not there");
  const x = under.x + under.width / 2;
  const y = (under.y + over.y + over.height) / 2;
  expect(x).toBeGreaterThan(over.x);
  expect(y).toBeLessThan(over.y + over.height);
  const isOnTop = await panel.evaluate(
    (element, at) => element.contains(document.elementFromPoint(at.x, at.y)),
    { x, y },
  );
  expect(isOnTop).toBe(true);
});
