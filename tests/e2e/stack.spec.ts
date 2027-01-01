import { type Browser, test as base, expect, type Page } from "playwright/test";
import { installTestYouTube } from "~/client/mock/installTestYouTube";
import {
  dropPin,
  dropTiles,
  findPin,
  guess,
  openHome,
  watchFaults,
} from "~/tests/support/e2e";

const phone = {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
};

type Players = {
  visit: (options?: Parameters<Browser["newContext"]>[0]) => Promise<Page>;
};

/** Each one is a browser of its own, on the real backend and with no YouTube. */
const test = base.extend<Players>({
  async visit({ browser, baseURL }, use) {
    const visits: { faults: string[]; close: () => Promise<void> }[] = [];
    await use(async (options) => {
      const context = await browser.newContext({ baseURL, ...options });
      const page = await context.newPage();
      await page.addInitScript(installTestYouTube);
      const faults = await watchFaults(page);
      await dropTiles(page);
      visits.push({ faults, close: () => context.close() });
      return page;
    });
    await Promise.all(visits.map(({ close }) => close()));
    for (const { faults } of visits) expect(faults).toEqual([]);
  },
});

async function createRoom(page: Page) {
  await openHome(page);
  await page.getByLabel("Your name").fill("Ana");
  await page.getByRole("button", { name: "Create a room" }).click();
  await expect(page.getByText("1 online")).toBeVisible();
  return page.url();
}

async function join(page: Page, link: string) {
  await page.goto(link);
  await page.getByLabel("Your name").fill("Tom");
  await page.getByRole("button", { name: "Join the room" }).click();
  await expect(page.getByText("2 online")).toBeVisible();
}

function readPlace(page: Page) {
  return page.getByRole("heading", { level: 2 }).first().innerText();
}

test("two friends meet by a link, talk, and play to the same ranking", async ({
  visit,
}) => {
  const ana = await visit();
  const tom = await visit(phone);
  await join(tom, await createRoom(ana));
  await ana.getByPlaceholder("Say something").fill("Pronto?");
  await ana.keyboard.press("Enter");
  await expect(tom.getByText("Pronto?")).toBeVisible();
  await ana.getByLabel("Rounds").click();
  await ana.getByRole("option", { name: "2", exact: true }).click();
  await ana.getByRole("button", { name: "Start match" }).click();

  for (const next of ["Next round", "See the results"]) {
    await guess(ana);
    await expect(ana.getByText("Guess confirmed")).toBeVisible();
    await expect(ana.getByText("The real place")).toBeHidden();
    await guess(tom);
    await expect(ana.getByText("The real place")).toBeVisible();
    await expect(tom.getByText("The real place")).toBeVisible();
    expect(await readPlace(ana)).toBe(await readPlace(tom));
    await ana.getByRole("button", { name: next }).click();
  }

  const rankings = [];
  for (const page of [ana, tom]) {
    await expect(page.getByText("Final ranking")).toBeVisible();
    rankings.push(await page.getByRole("heading", { level: 1 }).innerText());
  }
  await expect(ana.getByRole("button", { name: "Play again" })).toBeVisible();
  await expect(tom.getByText("Ana can start another match")).toBeVisible();
  const winners = rankings.filter((title) => title.includes("You win"));
  const isTie = rankings.every((title) => title.includes("tie!"));
  expect(isTie || winners.length === 1).toBe(true);
});

test("a reload keeps the pin, and whoever leaves finds the way back", async ({
  visit,
}) => {
  const ana = await visit();
  const tom = await visit();
  await join(tom, await createRoom(ana));
  await ana.getByRole("button", { name: "Start match" }).click();
  await dropPin(tom);
  await tom.reload();
  await expect(findPin(tom)).toBeAttached();
  await tom.keyboard.press("m");
  await tom.getByRole("button", { name: "Confirm guess" }).click();
  await guess(ana);
  await expect(tom.getByText("The real place")).toBeVisible();

  await tom.getByRole("button", { name: "Leave the match" }).click();
  await tom.getByRole("button", { name: "Leave the match" }).last().click();
  await expect(tom.getByText("Your place is still there")).toBeVisible();
  await tom.getByRole("button", { name: "Go back" }).click();
  await expect(tom.getByRole("heading", { level: 1 })).toBeAttached();
  await expect(ana.getByRole("heading", { level: 1 })).toBeAttached();
  expect(new URL(tom.url()).pathname).toBe(new URL(ana.url()).pathname);
});

test("a solo match is given up from the first screen, and its room is gone", async ({
  visit,
}) => {
  const ana = await visit(phone);
  await openHome(ana);
  await ana.getByRole("button", { name: "Play solo" }).click();
  await ana.getByRole("button", { name: "Start", exact: true }).click();
  await dropPin(ana);
  const room = ana.url();
  await ana.goto("/");
  const title = ana.getByText("Your place is still there");
  await expect(title).toBeVisible();
  await ana.getByRole("button", { name: "Give up your place" }).tap();
  await expect(title).toBeHidden();
  await ana.reload();
  await expect(ana.locator("canvas")).toBeAttached();
  await expect(title).toBeHidden();
  await ana.goto(room);
  await expect(ana.getByText("This room is gone")).toBeVisible();
});

test("a stranger finds a public room and needs its password", async ({
  visit,
}) => {
  const ana = await visit();
  await createRoom(ana);
  await ana.getByRole("button", { name: "Public" }).click();
  await ana.getByLabel("Password").fill("mapa");
  await ana.keyboard.press("Enter");

  const tom = await visit(phone);
  await openHome(tom);
  await tom.getByLabel("Your name").fill("Tom");
  await tom.getByRole("button", { name: "Enter: Ana's room" }).click();
  await tom.getByLabel("Room password").fill("globo");
  await tom.getByRole("button", { name: "Join the room" }).click();
  await expect(tom.getByRole("alert")).toContainText("isn't the password");
  await tom.getByLabel("Room password").fill("mapa");
  await tom.getByRole("button", { name: "Join the room" }).click();
  await expect(tom.getByText("2 online")).toBeVisible();
  await expect(ana.getByText("Tom", { exact: true })).toBeVisible();
});
