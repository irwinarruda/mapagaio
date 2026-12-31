import { test as base, expect, type Page } from "playwright/test";

export { expect };

/** Fails when a page breaks, differs from what the server drew, asks a backend that is not there, or reports to PostHog. */
export const test = base.extend<{ faults: string[] }>({
  faults: [
    async ({ page }, use) => {
      const faults = await watchFaults(page, /^\/api\//);
      await use(faults);
      expect(faults).toEqual([]);
    },
    { auto: true },
  ],
});

export async function watchFaults(page: Page, forbidden?: RegExp) {
  const faults: string[] = [];
  page.on("pageerror", ({ message }) => faults.push(message));
  page.on("console", (message) => {
    const isError = message.type() === "error";
    if (isError && /hydrat/i.test(message.text())) faults.push(message.text());
  });
  page.on("request", (request) => {
    const { hostname, pathname } = new URL(request.url());
    const isOutside = /youtube|posthog/.test(hostname);
    if (isOutside || forbidden?.test(pathname)) {
      faults.push(`asked for ${request.url()}`);
    }
  });
  await page.route(/youtube/, (route) => route.abort());
  return faults;
}

/** Without its tiles the map draws in a moment. Only pictures need them. */
export function dropTiles(page: Page) {
  return page.route(/openfreemap/, (route) => route.abort());
}

export async function openScene(page: Page, path: string, text: string) {
  await page.goto(path);
  await expect(page.getByText(text).first()).toBeVisible();
}

/** The map is drawn only in the browser, so once it shows the page is alive. */
export async function openHome(page: Page) {
  await page.goto("/");
  await expect(page.locator("canvas")).toBeAttached();
}

export function findPin(page: Page) {
  return page.getByRole("img", { name: "Your pin", exact: true });
}

/** Opens the map and drops a pin near its middle, by mouse or by finger. */
export async function dropPin(page: Page) {
  await page.getByRole("button", { name: "Make a guess" }).click();
  const map = page.locator("[data-testid=match-map][data-mode=open] canvas");
  await expect(map).toBeVisible();
  await map.click({ position: { x: 180, y: 320 } });
  await expect(
    page.getByRole("button", { name: "Confirm guess" }),
  ).toBeVisible();
}

export async function guess(page: Page) {
  await dropPin(page);
  await page.getByRole("button", { name: "Confirm guess" }).click();
}

export function savePicture(page: Page, name: string) {
  const [device] = test.info().project.name.split("-");
  return page.screenshot({
    path: `docs/screenshots/mock/${name}-${device}.png`,
    animations: "disabled",
  });
}
