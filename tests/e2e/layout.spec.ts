import {
  dropTiles,
  expect,
  openHome,
  openScene,
  test,
} from "~/tests/support/e2e";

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

test("a new theme grows from its button until it covers the page", async ({
  page,
}) => {
  await openHome(page);
  await page
    .getByRole("button", { name: "Language and appearance" })
    .first()
    .click();
  const html = page.locator("html");
  for (const theme of ["Dark", "Light"]) {
    const button = page.getByRole("button", { name: theme, exact: true });
    await button.click();
    const reveal = await page.waitForFunction(() => {
      const found = document
        .getAnimations()
        .find(
          (each) => "animationName" in each && each.animationName === "reveal",
        );
      if (!(found?.effect instanceof KeyframeEffect)) return false;
      return found.effect.getKeyframes().map(({ clipPath }) => `${clipPath}`);
    });
    const circle = (await reveal.jsonValue()) || [];
    await expect(html).toHaveAttribute("data-theme", theme.toLowerCase());
    const box = await button.boundingBox();
    const view = page.viewportSize();
    if (!(box && view)) throw new Error("The button is not there");
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    const [closed, open] = circle.map((path) =>
      (path.match(/[\d.]+/g) ?? []).map(Number),
    );
    expect(closed?.[0]).toBe(0);
    expect(closed?.[1]).toBeCloseTo(x, 0);
    expect(closed?.[2]).toBeCloseTo(y, 0);
    const farthest = Math.hypot(
      Math.max(x, view.width - x),
      Math.max(y, view.height - y),
    );
    expect(open?.[0]).toBeCloseTo(farthest, 0);
    await expect
      .poll(() =>
        html.evaluate((root) => root.matches(":active-view-transition")),
      )
      .toBe(false);
  }
});

test("who asked for less motion gets the new theme at once", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openHome(page);
  await page.evaluate(() => {
    document.startViewTransition = () => {
      throw new Error("It moved");
    };
  });
  await page
    .getByRole("button", { name: "Language and appearance" })
    .first()
    .click();
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("a tap anywhere on the way back never gives the place up", async ({
  page,
}) => {
  await openHome(page);
  await page.getByRole("button", { name: "Play solo" }).click();
  await expect(page.getByText("Solo match")).toBeVisible();
  await page.goBack();
  const giveUp = page.getByRole("button", { name: "Give up your place" });
  await expect(giveUp).toBeVisible();
  await giveUp.scrollIntoViewIfNeeded();
  const back = await page
    .getByRole("button", { name: "Go back" })
    .boundingBox();
  if (!back) throw new Error("The way back is not there");
  const reached = await giveUp.evaluate((button, { x, y, width, height }) => {
    const hits = (left: number, top: number) =>
      document.elementFromPoint(left, top) === button;
    const taken = [];
    for (let left = 0; left < width; left += 1) {
      for (let top = 0; top < height; top += 1) {
        if (hits(x + left, y + top)) taken.push([left, top]);
      }
    }
    const area = getComputedStyle(button, "::after");
    return {
      taken,
      size: [area.width, area.height].map(Number.parseFloat),
    };
  }, back);
  expect(reached.taken).toEqual([]);
  expect(Math.min(...reached.size)).toBeGreaterThanOrEqual(40);
});
