import { dropTiles, expect, openScene, test } from "~/tests/support/e2e";

test.beforeEach(({ page }) => dropTiles(page));

test("the logo does not move between themes", async ({ page }) => {
  for (const path of ["/", "/r/LOBBY", "/r/JOINS"]) {
    const places = [];
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      const logo = page
        .locator("header")
        .getByRole("img", { name: "Mapagaio" });
      await expect(logo).toBeVisible();
      places.push(await logo.boundingBox());
    }
    expect(places[0], path).toEqual(places[1]);
  }
});

test("the logo leaves room for the buttons on the smallest phones", async ({
  page,
}) => {
  for (const path of ["/r/LOBBY", "/r/FINAL", "/r/SCORE"]) {
    await page.goto(path);
    const header = page.locator("header").first();
    const logo = header.getByRole("img", { name: "Mapagaio" });
    const buttons = header.getByRole("button");
    await expect(logo).toBeVisible();
    for (const width of [320, 360, 384]) {
      await page.setViewportSize({ width, height: 740 });
      await expect(async () => {
        const mark = await logo.boundingBox();
        const first = await buttons.first().boundingBox();
        const last = await buttons.last().boundingBox();
        if (!(mark && first && last)) throw new Error("It is not whole");
        expect(mark.x + mark.width).toBeLessThan(first.x);
        expect(last.x + last.width).toBeLessThanOrEqual(width - 16);
      }, `${path} at ${width} px`).toPass({ timeout: 5_000 });
    }
  }
});

test("the controls of the video sit beside its sound", async ({ page }) => {
  await openScene(page, "/r/ROUND", "Make a guess");
  const sound = await page
    .getByRole("button", { name: /^(Mute|Unmute)$/ })
    .boundingBox();
  const speed = await page
    .getByRole("button", { name: "Speed: 1×" })
    .boundingBox();
  if (!(sound && speed)) throw new Error("The controls are not there");
  const apart = Math.hypot(sound.x - speed.x, sound.y - speed.y);
  expect(apart).toBeLessThan(180);
});

test("the volume opens from the sound button, and gives the keys back", async ({
  page,
  isMobile,
}) => {
  await openScene(page, "/r/ALONE", "Make a guess");
  await expect(page.getByTestId("video-cover")).toHaveCSS("opacity", "0");
  const button = page.getByRole("button", { name: /^(Mute|Unmute)$/ });
  const slider = page.getByRole("slider", { name: "Volume" });
  const panel = page.getByTestId("volume");
  const video = page.frameLocator("iframe").locator("body");
  await expect(panel).toHaveCSS("opacity", "0");
  if (isMobile) await button.tap();
  else await button.hover();
  await expect(panel).toHaveCSS("opacity", "1");
  const box = await slider.boundingBox();
  if (!box) throw new Error("The slider is not there");
  expect(box.x).toBeGreaterThanOrEqual(12);
  const place = { x: box.width / 4, y: box.height / 2 };
  if (isMobile) await slider.tap({ position: place });
  else await slider.click({ position: place });
  await expect(video).toContainText(/volume (1\d|2\d|3\d)$/);
  await expect(panel).toHaveCSS("opacity", "1");
  if (isMobile) return;
  await page.keyboard.press("m");
  await expect(
    page.locator("[data-testid=match-map][data-mode=open]"),
  ).toBeVisible();
  await page.mouse.move(400, 500);
  await expect(panel).toHaveCSS("opacity", "0");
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

test("the chat of a round stays clear of the edges", async ({ page }) => {
  await openScene(page, "/r/ROUND", "Make a guess");
  await page.getByRole("button", { name: "Chat", exact: true }).click();
  const chat = page.getByRole("region", { name: "Chat" });
  await expect(chat).toBeVisible();
  const box = await chat.boundingBox();
  const width = page.viewportSize()?.width ?? 0;
  if (!box) throw new Error("The chat is not there");
  expect(box.x).toBeGreaterThanOrEqual(12);
  expect(width - box.x - box.width).toBeGreaterThanOrEqual(12);
});

test("a host on a phone hears of the chat below the options", async ({ page }, {
  project,
}) => {
  test.skip(project.name !== "phone", "A computer shows the chat at once.");
  await openScene(page, "/r/LOBBY", "Start match");
  await page.getByRole("button", { name: "Chat: New messages" }).click();
  await expect(page.getByPlaceholder("Say something")).toBeInViewport();
});

test("the emoji of a pin sits in the middle of its circle", async ({
  page,
}) => {
  await openScene(page, "/r/FINAL", "Final ranking");
  const apart = await page.locator(".avatar").evaluateAll((avatars) =>
    avatars.map((avatar) => {
      const box = avatar.getBoundingClientRect();
      const drawn = avatar.firstElementChild?.getBoundingClientRect() ?? box;
      return Math.max(
        Math.abs(box.x + box.width / 2 - drawn.x - drawn.width / 2),
        Math.abs(box.y + box.height / 2 - drawn.y - drawn.height / 2),
      );
    }),
  );
  expect(apart.length).toBeGreaterThan(3);
  expect(Math.max(...apart)).toBeLessThan(0.5);
});

test("a video that loads shows a light over the logo, and no map yet", async ({
  page,
}) => {
  await openScene(page, "/r/OPENS", "Finding a street…");
  await expect(page.getByTestId("match-map")).toHaveCSS("opacity", "0");
  const running = await page
    .locator(".logo-shimmer")
    .evaluate((logo) => logo.getAnimations().map(({ playState }) => playState));
  expect(running).toEqual(["running"]);
});
